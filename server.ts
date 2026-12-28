import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 45_000;
const MAX_MESSAGES_PER_REQUEST = 30;
const MAX_MESSAGE_CHARS = 8_000;
const MAX_TOTAL_CHARS = 32_000;

// --- Validation Schema ---
const chatMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  text: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length >= 1, { message: 'Message cannot be empty.' })
    .refine((v) => v.length <= MAX_MESSAGE_CHARS, {
      message: `Message exceeds ${MAX_MESSAGE_CHARS} characters.`,
    }),
});

const chatRequestSchema = z
  .object({
    language: z.enum(['uz', 'en']).default('uz'),
    stream: z.boolean().optional().default(true),
    messages: z
      .array(chatMessageSchema)
      .min(1, 'At least one message is required.')
      .max(MAX_MESSAGES_PER_REQUEST, `Maximum ${MAX_MESSAGES_PER_REQUEST} messages allowed.`),
  })
  .superRefine((data, ctx) => {
    const last = data.messages[data.messages.length - 1];
    if (!last || last.role !== 'user') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The latest message must come from the user.',
        path: ['messages'],
      });
    }
    const totalChars = data.messages.reduce((sum, m) => sum + m.text.length, 0);
    if (totalChars > MAX_TOTAL_CHARS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Conversation context exceeds ${MAX_TOTAL_CHARS} characters.`,
        path: ['messages'],
      });
    }
  });

// --- Server-Side Gemini Client (never exposed to browser) ---
let cachedKey = '';
let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    return null;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

// --- Sliding-Window In-Memory Rate Limiter ---
interface RateBucket {
  minuteHits: number[];
  hourHits: number[];
}

const MINUTE_WINDOW_MS = 60_000;
const HOUR_WINDOW_MS = 3_600_000;
const MAX_REQUESTS_PER_MINUTE = 20;
const MAX_REQUESTS_PER_HOUR = 200;
const MAX_TRACKED_IPS = 10_000;

const rateBuckets = new Map<string, RateBucket>();

function pruneRateBuckets(now: number): void {
  for (const [ip, bucket] of rateBuckets.entries()) {
    bucket.minuteHits = bucket.minuteHits.filter((t) => now - t < MINUTE_WINDOW_MS);
    bucket.hourHits = bucket.hourHits.filter((t) => now - t < HOUR_WINDOW_MS);
    if (bucket.hourHits.length === 0) {
      rateBuckets.delete(ip);
    }
  }
}

const cleanupTimer = setInterval(() => {
  pruneRateBuckets(Date.now());
}, 5 * 60_000);
cleanupTimer.unref();

function checkRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
  remainingMinute: number;
} {
  const now = Date.now();
  if (rateBuckets.size > MAX_TRACKED_IPS) {
    pruneRateBuckets(now);
  }
  let bucket = rateBuckets.get(clientKey);
  if (!bucket) {
    bucket = { minuteHits: [], hourHits: [] };
    rateBuckets.set(clientKey, bucket);
  }

  bucket.minuteHits = bucket.minuteHits.filter((t) => now - t < MINUTE_WINDOW_MS);
  bucket.hourHits = bucket.hourHits.filter((t) => now - t < HOUR_WINDOW_MS);

  if (bucket.minuteHits.length >= MAX_REQUESTS_PER_MINUTE) {
    const oldest = bucket.minuteHits[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((MINUTE_WINDOW_MS - (now - oldest)) / 1000)),
      remainingMinute: 0,
    };
  }

  if (bucket.hourHits.length >= MAX_REQUESTS_PER_HOUR) {
    const oldest = bucket.hourHits[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((HOUR_WINDOW_MS - (now - oldest)) / 1000)),
      remainingMinute: 0,
    };
  }

  bucket.minuteHits.push(now);
  bucket.hourHits.push(now);

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remainingMinute: Math.max(0, MAX_REQUESTS_PER_MINUTE - bucket.minuteHits.length),
  };
}

// --- Helpers ---
function buildSystemInstruction(language: 'uz' | 'en'): string {
  if (language === 'uz') {
    return [
      "Siz MAXORA AI — foydali, aniq va zamonaviy sun'iy intellekt yordamchisisiz.",
      "Standart javob tili: O'zbek tili (lotin alifbosida, tabiiy va ravon uslubda).",
      "Agar foydalanuvchi boshqa tilda (masalan, ingliz yoki rus tilida) yozsa yoki tarjima so'rasa, o'sha tilga mos holda javob bering.",
      "Javoblaringizni tushunarli Markdown formatida tuzing; kod namunalarini aniq til belgisi bilan kod blokida bering.",
      "Bilmagan ma'lumotingizni to'qib chiqarmang, noaniq hollarda buni ochiq ayting.",
    ].join(' ');
  }

  return [
    'You are MAXORA AI, a helpful, accurate, and thoughtful public AI assistant.',
    'Default response language: English.',
    'If the user explicitly writes in another language (such as Uzbek) or asks for a translation, respond naturally in that language.',
    'Format responses clearly with clean Markdown, using fenced code blocks with language identifiers for code.',
    'Be honest about uncertainty and never fabricate facts.',
  ].join(' ');
}

interface NormalizedError {
  status: number;
  code: string;
  message: string;
}

function classifyUpstreamError(error: unknown, timedOut: boolean): NormalizedError {
  if (timedOut) {
    return {
      status: 504,
      code: 'TIMEOUT',
      message: 'The AI service took too long to respond.',
    };
  }

  const rawStatus =
    typeof (error as { status?: unknown })?.status === 'number'
      ? (error as { status: number }).status
      : typeof (error as { statusCode?: unknown })?.statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 0;

  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const upper = rawMessage.toUpperCase();

  if (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('INVALID API KEY') ||
    (rawStatus === 400 && upper.includes('API KEY'))
  ) {
    return {
      status: 502,
      code: 'API_KEY_INVALID',
      message: 'Server AI credentials are invalid or misconfigured.',
    };
  }

  if (rawStatus === 403 || upper.includes('PERMISSION_DENIED')) {
    return {
      status: 502,
      code: 'PERMISSION_DENIED',
      message: 'Access to the AI model was denied by the upstream provider.',
    };
  }

  if (rawStatus === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'AI service rate limit or quota has been reached.',
    };
  }

  if (rawStatus === 400 || upper.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: 'The request could not be processed by the AI service.',
    };
  }

  if (upper.includes('ABORT') || upper.includes('TIMEOUT')) {
    return {
      status: 504,
      code: 'TIMEOUT',
      message: 'The AI service took too long to respond.',
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Unable to reach the AI service right now.',
  };
}

type InteractionStep =
  | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
  | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> };

function buildInteractionInput(
  messages: Array<{ role: 'user' | 'model'; text: string }>,
): string | InteractionStep[] {
  // Drop any leading model message so conversation begins with user turn
  let startIdx = 0;
  while (startIdx < messages.length && messages[startIdx].role === 'model') {
    startIdx += 1;
  }
  const trimmed = messages.slice(startIdx);
  if (trimmed.length === 1) {
    return trimmed[0].text;
  }

  // Merge consecutive messages of the same role to preserve clean turn structure
  const merged: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const msg of trimmed) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === msg.role) {
      prev.text = `${prev.text}\n\n${msg.text}`;
    } else {
      merged.push({ role: msg.role, text: msg.text });
    }
  }

  return merged.map((msg) => ({
    type: msg.role === 'user' ? 'user_input' : 'model_output',
    content: [{ type: 'text', text: msg.text }],
  }));
}

async function createApp(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with iframe previews
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Strict JSON body size limit
  app.use(express.json({ limit: '64kb' }));

  // Handle body parse / payload size errors as clean JSON
  app.use((err: Error & { type?: string; status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request body is too large.',
        },
      });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'Malformed JSON request body.',
        },
      });
      return;
    }
    next(err);
  });

  // Health endpoint (never reveals secret values)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Real Gemini chat endpoint (stateless, streaming SSE or JSON)
  app.post('/api/chat', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rate = checkRateLimit(clientIp);
    res.setHeader('X-RateLimit-Limit', String(MAX_REQUESTS_PER_MINUTE));
    res.setHeader('X-RateLimit-Remaining', String(rate.remainingMinute));

    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait before trying again.',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
      });
      return;
    }

    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: parsed.error.issues[0]?.message || 'Invalid chat request payload.',
        },
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: {
          code: 'API_KEY_MISSING',
          message: 'GEMINI_API_KEY is not configured on the server.',
        },
      });
      return;
    }

    const { messages, language, stream: wantsStream } = parsed.data;
    const systemInstruction = buildSystemInstruction(language);
    const input = buildInteractionInput(messages);

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        controller.abort();
      }
    });

    try {
      if (wantsStream) {
        const eventStream = await ai.interactions.create(
          {
            model: MODEL_NAME,
            input: input as Parameters<typeof ai.interactions.create>[0]['input'],
            system_instruction: systemInstruction,
            stream: true,
            store: false,
          },
          { signal: controller.signal },
        );

        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();

        let emittedChars = 0;

        for await (const event of eventStream) {
          if (clientClosed) break;
          if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
            emittedChars += event.delta.text.length;
            res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
          }
        }

        if (clientClosed) {
          return;
        }

        if (emittedChars === 0) {
          res.write(
            `data: ${JSON.stringify({
              type: 'error',
              error: {
                code: 'EMPTY_RESPONSE',
                message: 'The AI returned an empty response.',
              },
            })}\n\n`,
          );
          res.end();
          return;
        }

        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      } else {
        const interaction = await ai.interactions.create(
          {
            model: MODEL_NAME,
            input: input as Parameters<typeof ai.interactions.create>[0]['input'],
            system_instruction: systemInstruction,
            store: false,
          },
          { signal: controller.signal },
        );

        const text = interaction.output_text?.trim() || '';
        if (!text) {
          res.status(502).json({
            error: {
              code: 'EMPTY_RESPONSE',
              message: 'The AI returned an empty response.',
            },
          });
          return;
        }

        res.json({ text });
      }
    } catch (error) {
      if (clientClosed && !timedOut) {
        return;
      }

      const normalized = classifyUpstreamError(error, timedOut);
      // Log safe error classification without exposing secrets or full user prompts
      console.error('[MAXORA AI] /api/chat error:', {
        code: normalized.code,
        status: normalized.status,
      });

      if (res.headersSent) {
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            error: {
              code: normalized.code,
              message: normalized.message,
            },
          })}\n\n`,
        );
        res.end();
      } else {
        res.status(normalized.status).json({
          error: {
            code: normalized.code,
            message: normalized.message,
          },
        });
      }
    } finally {
      clearTimeout(timeoutId);
    }
  });

  // Unknown API routes return JSON 404 (never fall through to HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found.',
      },
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('*', (_req, res) => {
      res.status(503).send('Production build not found. Run npm run build first.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MAXORA AI server running on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start MAXORA AI server:', err);
  process.exit(1);
});
