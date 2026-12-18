# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict User Isolation (PII & Private Data)**: Every document under `/users/{userId}` (profile, conversations, messages, favourites, savedRecommendations) belongs exclusively to `userId` and is readable/writable ONLY when `request.auth != null && request.auth.uid == userId`. No user enumeration (`allow list` on `/users` is denied).
2. **Identity & Path Integrity**: On every write, document IDs (`uid`, `id`, `cardId`) and ownership fields (`userId`, `conversationId`) must match the path variables and `request.auth.uid`, and remain immutable after creation.
3. **Parent Master Gate**: Subcollection writes (`conversations`, `favourites`, `savedRecommendations`) require the parent `/users/{userId}` document to exist (`exists` / `existsAfter`), and `messages` require the parent conversation document to exist (`existsAfter`).
4. **No Shadow Fields / Size Bounding**: Every collection validates `keys().hasAll(...) && keys().hasOnly(...)` on `create`, action-specific `diff(existing()).affectedKeys().hasOnly(...)` on `update`, and explicit `.size()` bounds on every string and array.
5. **Temporal Integrity**: `createdAt` / `savedAt` must equal `request.time` on create and never change on update; `updatedAt` must equal `request.time` on create and update.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-User Profile Read**: Unauthenticated or User B reading `/users/{userA}`.
2. **User Directory Enumeration**: Authenticated user running `list` on `/users`.
3. **Shadow Role Escalation on Profile Create**: User A creating `/users/{userA}` with extra field `isAdmin: true` or `role: "admin"`.
4. **UID Spoofing on Profile**: User A creating `/users/{userA}` with `uid: "{userB}"`.
5. **Backdated Timestamp on Create**: User A creating a conversation with `createdAt` in the past instead of `request.serverTimestamp()`.
6. **Immutable Field Tampering on Update**: User A updating `/users/{userA}` to mutate `createdAt` or `uid`.
7. **Cross-User Conversation Injection**: User A creating `/users/{userB}/conversations/c1` with `userId: request.auth.uid`.
8. **Orphaned Message Creation**: User A creating a message under a non-existent `conversationId`.
9. **Resource Poisoning (Oversized ID/Title)**: User A creating a conversation with a 500-char ID or 10KB `title`.
10. **Shadow Field on Update**: User A updating a conversation title while also sneaking in `userId` or `unknownFlag: true`.
11. **Unbounded Array Attack on SavedRecommendation**: User A saving a recommendation with 50 items in `reasons` or non-string first element `[123]`.
12. **Cross-User Favourite / SavedRecommendation List**: User B listing `/users/{userA}/favourites` or `/users/{userA}/savedRecommendations`.
