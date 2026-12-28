export type Language = 'uz' | 'en';

export type MessageRole = 'user' | 'model';

export type ApiErrorCode =
  | 'API_KEY_MISSING'
  | 'API_KEY_INVALID'
  | 'PERMISSION_DENIED'
  | 'RATE_LIMITED'
  | 'QUOTA_EXCEEDED'
  | 'INVALID_REQUEST'
  | 'PAYLOAD_TOO_LARGE'
  | 'TIMEOUT'
  | 'EMPTY_RESPONSE'
  | 'NETWORK_ERROR'
  | 'UPSTREAM_ERROR';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  language: Language;
  createdAtMs: number;
  errorCode?: ApiErrorCode;
  errorMessage?: string;
  failedPrompt?: string;
  isStreaming?: boolean;
}

export interface ConversationSummary {
  id: string;
  ownerId: string;
  title: string;
  language: Language;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  preferredLanguage: Language;
  createdAtMs: number;
  updatedAtMs: number;
}
