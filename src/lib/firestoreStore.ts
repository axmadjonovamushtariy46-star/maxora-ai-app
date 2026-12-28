import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { ChatMessage, ConversationSummary, Language, UserProfileRecord } from '../types';

const MAX_TITLE_LENGTH = 120;
const MAX_DISPLAY_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 160;
const MAX_PHOTO_URL_LENGTH = 500;
const MAX_MESSAGE_TEXT_LENGTH = 32000;
const MAX_MESSAGE_COUNT = 500;
const BATCH_DELETE_CHUNK = 400;

function sanitizeTitle(raw: string, fallback: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > MAX_TITLE_LENGTH ? `${cleaned.slice(0, MAX_TITLE_LENGTH - 1)}…` : cleaned;
}

function sanitizeDisplayName(raw: string | null | undefined, email: string): string {
  const base = (raw || email.split('@')[0] || 'User').replace(/\s+/g, ' ').trim();
  const safe = base || 'User';
  return safe.slice(0, MAX_DISPLAY_NAME_LENGTH);
}

function sanitizeHttpsPhotoUrl(raw: string | null | undefined): string {
  const value = (raw || '').trim();
  if (!value || !value.startsWith('https://')) return '';
  return value.length <= MAX_PHOTO_URL_LENGTH ? value : '';
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  return Date.now();
}

export function generateRecordId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${uuid}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function deriveConversationTitle(firstUserMessage: string, language: Language): string {
  const fallback = language === 'uz' ? 'Yangi suhbat' : 'New chat';
  const collapsed = firstUserMessage.replace(/\s+/g, ' ').trim();
  if (!collapsed) return fallback;
  return collapsed.length > 56 ? `${collapsed.slice(0, 55)}…` : collapsed;
}

export async function ensureUserProfile(
  user: User,
  fallbackLanguage: Language,
): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data();
    const lang: Language = data.preferredLanguage === 'en' ? 'en' : 'uz';
    return {
      uid: String(data.uid || user.uid),
      displayName: String(data.displayName || sanitizeDisplayName(user.displayName, user.email || '')),
      email: String(data.email || user.email || ''),
      photoURL: String(data.photoURL || sanitizeHttpsPhotoUrl(user.photoURL)),
      preferredLanguage: lang,
      createdAtMs: timestampToMs(data.createdAt),
      updatedAtMs: timestampToMs(data.updatedAt),
    };
  }

  const email = (user.email || '').trim().slice(0, MAX_EMAIL_LENGTH);
  const displayName = sanitizeDisplayName(user.displayName, email);
  const photoURL = sanitizeHttpsPhotoUrl(user.photoURL);

  try {
    await setDoc(ref, {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      preferredLanguage: fallbackLanguage,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const now = Date.now();
  return {
    uid: user.uid,
    displayName,
    email,
    photoURL,
    preferredLanguage: fallbackLanguage,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName?: string; preferredLanguage?: Language },
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (typeof updates.displayName === 'string') {
    const trimmed = updates.displayName.replace(/\s+/g, ' ').trim();
    if (!trimmed) {
      throw new Error('Display name cannot be empty.');
    }
    payload.displayName = trimmed.slice(0, MAX_DISPLAY_NAME_LENGTH);
  }

  if (updates.preferredLanguage === 'uz' || updates.preferredLanguage === 'en') {
    payload.preferredLanguage = updates.preferredLanguage;
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listConversations(uid: string): Promise<ConversationSummary[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snapshot = await getDocs(q);
    const items: ConversationSummary[] = snapshot.docs.map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'MAXORA AI'),
        language: data.language === 'en' ? 'en' : 'uz',
        messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadConversationMessages(
  uid: string,
  conversationId: string,
): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(300),
    );
    const snapshot = await getDocs(q);
    const messages: ChatMessage[] = snapshot.docs.map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        role: data.role === 'model' ? 'model' : 'user',
        text: String(data.text || ''),
        language: data.language === 'en' ? 'en' : 'uz',
        createdAtMs: timestampToMs(data.createdAt),
      };
    });
    // Sort chronologically with deterministic tie-breaker
    return messages.sort((a, b) => {
      if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
      if (a.role !== b.role) return a.role === 'user' ? -1 : 1;
      return a.id.localeCompare(b.id);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversationWithTurn(params: {
  uid: string;
  conversationId: string;
  title: string;
  language: Language;
  userMessage: ChatMessage;
  modelMessage: ChatMessage;
}): Promise<void> {
  const { uid, conversationId, title, language, userMessage, modelMessage } = params;
  const path = `users/${uid}/conversations/${conversationId}`;
  const batch = writeBatch(db);

  const convRef = doc(db, 'users', uid, 'conversations', conversationId);
  batch.set(convRef, {
    id: conversationId,
    ownerId: uid,
    title: sanitizeTitle(title, language === 'uz' ? 'Yangi suhbat' : 'New chat'),
    language,
    messageCount: 2,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const userMsgRef = doc(db, 'users', uid, 'conversations', conversationId, 'messages', userMessage.id);
  batch.set(userMsgRef, {
    id: userMessage.id,
    ownerId: uid,
    conversationId,
    role: 'user',
    text: userMessage.text.slice(0, MAX_MESSAGE_TEXT_LENGTH),
    language: userMessage.language,
    createdAt: serverTimestamp(),
  });

  const modelMsgRef = doc(db, 'users', uid, 'conversations', conversationId, 'messages', modelMessage.id);
  batch.set(modelMsgRef, {
    id: modelMessage.id,
    ownerId: uid,
    conversationId,
    role: 'model',
    text: modelMessage.text.slice(0, MAX_MESSAGE_TEXT_LENGTH),
    language: modelMessage.language,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function appendTurnToConversation(params: {
  uid: string;
  conversationId: string;
  currentMessageCount: number;
  userMessage: ChatMessage;
  modelMessage: ChatMessage;
}): Promise<void> {
  const { uid, conversationId, currentMessageCount, userMessage, modelMessage } = params;
  const path = `users/${uid}/conversations/${conversationId}`;
  const batch = writeBatch(db);

  const convRef = doc(db, 'users', uid, 'conversations', conversationId);
  const nextCount = Math.min(MAX_MESSAGE_COUNT, currentMessageCount + 2);
  batch.update(convRef, {
    messageCount: nextCount,
    updatedAt: serverTimestamp(),
  });

  const userMsgRef = doc(db, 'users', uid, 'conversations', conversationId, 'messages', userMessage.id);
  batch.set(userMsgRef, {
    id: userMessage.id,
    ownerId: uid,
    conversationId,
    role: 'user',
    text: userMessage.text.slice(0, MAX_MESSAGE_TEXT_LENGTH),
    language: userMessage.language,
    createdAt: serverTimestamp(),
  });

  const modelMsgRef = doc(db, 'users', uid, 'conversations', conversationId, 'messages', modelMessage.id);
  batch.set(modelMsgRef, {
    id: modelMessage.id,
    ownerId: uid,
    conversationId,
    role: 'model',
    text: modelMessage.text.slice(0, MAX_MESSAGE_TEXT_LENGTH),
    language: modelMessage.language,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function renameConversation(
  uid: string,
  conversationId: string,
  newTitle: string,
): Promise<string> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const safeTitle = sanitizeTitle(newTitle, 'MAXORA AI');
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      title: safeTitle,
      updatedAt: serverTimestamp(),
    });
    return safeTitle;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversation(uid: string, conversationId: string): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgsQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(500),
    );
    const msgsSnap = await getDocs(msgsQuery);
    const docs = msgsSnap.docs;

    for (let i = 0; i < docs.length; i += BATCH_DELETE_CHUNK) {
      const batch = writeBatch(db);
      const chunk = docs.slice(i, i + BATCH_DELETE_CHUNK);
      for (const msgDoc of chunk) {
        batch.delete(msgDoc.ref);
      }
      await batch.commit();
    }

    const convBatch = writeBatch(db);
    convBatch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await convBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
