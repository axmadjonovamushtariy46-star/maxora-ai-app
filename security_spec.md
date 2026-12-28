# MAXORA AI Security Specification (Phase 0)

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every user profile, conversation, and message lives exclusively under `/users/{userId}/...`. No authenticated user can read, list, create, update, or delete records under another user's `{userId}` path.
2. **Verified Identity**: All reads and writes to user data require `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `id`, `conversationId`, and `createdAt` can never be modified after creation. `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Master Gate Relational Sync**: Every message created under `/users/{userId}/conversations/{conversationId}/messages/{messageId}` must reference an existing parent conversation owned by `request.auth.uid` (or created in the same atomic batch using `existsAfter`/`getAfter`).
5. **Strict Schema & Bounds**: Unknown shadow fields are rejected on create (`hasAll` + `hasOnly`) and update (`affectedKeys().hasOnly`). All strings have strict `.size()` bounds. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Cross-user profile read**: User A calls `get /users/{userB_uid}` -> DENIED (`!isOwner(userId)`).
2. **Cross-user conversation list**: User A calls `list /users/{userB_uid}/conversations` -> DENIED (`!isOwner(userId)`).
3. **Identity spoofing on profile create**: User A creates `/users/{userA_uid}` with `{ uid: userB_uid, ... }` -> DENIED (`data.uid == request.auth.uid`).
4. **Unverified email spoofing**: User with `email_verified: false` attempts to read or write `/users/{uid}` -> DENIED (`email_verified == true`).
5. **Shadow field injection on profile create**: User A creates profile with extra `{ isAdmin: true, role: "admin" }` -> DENIED (`hasOnly` check).
6. **Shadow update on conversation rename**: User A updates conversation with `{ title: "New", ownerId: userB_uid, extraField: 1 }` -> DENIED (`affectedKeys().hasOnly(['title', 'updatedAt'])`).
7. **ID poisoning attack**: User A writes conversation with 300-char ID or slashes/special chars -> DENIED (`isValidId(conversationId)`).
8. **Value poisoning on message text**: User A creates message with `text` > 32,000 characters or non-string -> DENIED (`data.text is string && data.text.size() <= 32000`).
9. **Role spoofing on message**: User A creates message with `{ role: "system" }` -> DENIED (`data.role in ['user', 'model']`).
10. **Client-forged timestamp**: User A creates conversation with `createdAt` set to a past date instead of `serverTimestamp()` -> DENIED (`incoming().createdAt == request.time`).
11. **Orphaned message write**: User A creates message pointing to a non-existent `conversationId` -> DENIED (`existsAfter(...)` / `getAfter(...).data.ownerId == request.auth.uid`).
12. **Message tampering after creation**: User A attempts to `update` an existing message's `text` or `role` -> DENIED (`allow update: if false;` on messages).
