import type { ApiErrorCode, Language } from '../types';

export interface OutgoingMessage {
  role: 'user' | 'model';
  text: string;
}

export class ChatApiError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status: number;

  constructor(code: ApiErrorCode, message: string, status = 0) {
    super(message);
    this.name = 'ChatApiError';
    this.code = code;
    this.status = status;
  }
}

export interface ServerHealth {
  status: string;
  aiConfigured: boolean;
}

const KNOWN_ERROR_CODES = new Set<ApiErrorCode>([
  'API_KEY_MISSING',
  'API_KEY_INVALID',
  'PERMISSION_DENIED',
  'RATE_LIMITED',
  'QUOTA_EXCEEDED',
  'INVALID_REQUEST',
  'PAYLOAD_TOO_LARGE',
  'TIMEOUT',
  'EMPTY_RESPONSE',
  'NETWORK_ERROR',
  'UPSTREAM_ERROR',
]);

function toErrorCode(raw: unknown): ApiErrorCode {
  if (typeof raw === 'string' && KNOWN_ERROR_CODES.has(raw as ApiErrorCode)) {
    return raw as ApiErrorCode;
  }
  return 'UPSTREAM_ERROR';
}

export async function checkServerHealth(): Promise<ServerHealth> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { status: 'error', aiConfigured: false };
    }
    const data = (await res.json()) as Partial<ServerHealth>;
    return {
      status: typeof data.status === 'string' ? data.status : 'ok',
      aiConfigured: Boolean(data.aiConfigured),
    };
  } catch {
    return { status: 'error', aiConfigured: true };
  } finally {
    clearTimeout(timeout);
  }
}

interface StreamChatOptions {
  messages: OutgoingMessage[];
  language: Language;
  signal: AbortSignal;
  onDelta: (chunk: string) => void;
}

export async function sendChatStream({
  messages,
  language,
  signal,
  onDelta,
}: StreamChatOptions): Promise<string> {
  let response: Response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        messages,
        language,
        stream: true,
      }),
      signal,
    });
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') {
      throw error;
    }
    throw new ChatApiError('NETWORK_ERROR', 'Network error contacting MAXORA AI.');
  }

  if (!response.ok) {
    let code: ApiErrorCode = response.status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_ERROR';
    let message = 'Request failed.';
    try {
      const payload = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      if (payload?.error) {
        code = toErrorCode(payload.error.code);
        if (payload.error.message) {
          message = payload.error.message;
        }
      }
    } catch {
      // Non-JSON error response
    }
    throw new ChatApiError(code, message, response.status);
  }

  const contentType = response.headers.get('content-type') || '';

  // Graceful fallback if upstream/proxy buffered JSON instead of SSE
  if (!contentType.includes('text/event-stream')) {
    const data = (await response.json()) as { text?: string; error?: { code?: string; message?: string } };
    if (data?.error) {
      throw new ChatApiError(toErrorCode(data.error.code), data.error.message || 'Request failed.');
    }
    const text = typeof data?.text === 'string' ? data.text : '';
    if (!text.trim()) {
      throw new ChatApiError('EMPTY_RESPONSE', 'Empty response from AI.');
    }
    onDelta(text);
    return text;
  }

  if (!response.body) {
    throw new ChatApiError('EMPTY_RESPONSE', 'Missing response stream.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let receivedDone = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split('\n\n');
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        const lines = frame.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const rawJson = trimmed.slice(5).trim();
          if (!rawJson) continue;

          let evt: {
            type?: string;
            text?: string;
            error?: { code?: string; message?: string };
          };
          try {
            evt = JSON.parse(rawJson);
          } catch {
            continue;
          }

          if (evt.type === 'delta' && typeof evt.text === 'string' && evt.text.length > 0) {
            fullText += evt.text;
            onDelta(evt.text);
          } else if (evt.type === 'error') {
            throw new ChatApiError(
              toErrorCode(evt.error?.code),
              evt.error?.message || 'AI stream error.',
            );
          } else if (evt.type === 'done') {
            receivedDone = true;
          }
        }
      }
    }
  } catch (error) {
    if (error instanceof ChatApiError) {
      throw error;
    }
    if ((error as { name?: string })?.name === 'AbortError') {
      throw error;
    }
    throw new ChatApiError('NETWORK_ERROR', 'Stream interrupted.');
  } finally {
    reader.releaseLock();
  }

  if (!fullText.trim()) {
    throw new ChatApiError(
      receivedDone ? 'EMPTY_RESPONSE' : 'UPSTREAM_ERROR',
      'No response text received.',
    );
  }

  return fullText;
}
