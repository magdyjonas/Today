# Security Specification — AramKar (آرام‌کار)

## 1. Data Invariants
1. **Strict Ownership Isolation (PII & Private Tasks)**: Every document under `/users/{userId}`, `/users/{userId}/tasks/{taskId}`, and `/users/{userId}/widgets/{widgetId}` is strictly owned by `userId`. Only the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may read, list, create, update, or delete their documents.
2. **Parent Existence (Master Gate)**: Creating a task or widget under `/users/{userId}/...` requires the parent `/users/{userId}` document to already exist.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never be altered after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Schema & Bounds**: Every string field enforces `.size()` limits matching `firebase-blueprint.json`. Regex guards validate `jalaliDate`, `gregorianDate`, and document IDs (`^[a-zA-Z0-9_\-]+$`). Shadow/ghost fields are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-User Read**: User B attempts `get` on `/users/userA/tasks/task1`.
2. **Cross-User List**: User B attempts `list` on `/users/userA/tasks`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a task.
4. **Identity Spoofing on Create**: User A attempts to create `/users/userA/tasks/task1` with `ownerId: "userB"`.
5. **Shadow / Ghost Field Injection on Create**: User A attempts to create a task including `"isAdmin": true`.
6. **Shadow Field Injection on Update**: User A attempts to update a task including `"isVerified": true`.
7. **Immutable Field Tampering**: User A attempts to change `createdAt` or `ownerId` during a task update.
8. **Client Timestamp Forgery**: User A attempts to create a task with a backdated client timestamp instead of `request.time`.
9. **ID Poisoning**: User A attempts to create `/users/userA/tasks/invalid$id!with*badchars`.
10. **Payload Size Exhaustion (Denial of Wallet)**: User A attempts to write a 5,000-character `title` (> 200 max) or 2,000-character `notes` (> 600 max).
11. **Invalid Date Format / Enum Injection**: User A attempts to create a task with `jalaliDate: "9999-99-99"` or `priority: "SUPER_URGENT"`.
12. **Orphaned Subcollection Write**: User A attempts to create `/users/userA/tasks/task1` before parent `/users/userA` exists.
