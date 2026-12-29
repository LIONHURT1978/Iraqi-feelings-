# EMO-6 Platform Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document in `corpus`, `analyses`, `experiments`, `reports`, and `energy_feedback` MUST set `ownerId == request.auth.uid` on create and keep `ownerId` immutable on update.
2. **Temporal Integrity**: All `createdAt` fields equal `request.time` on create and remain immutable on update; all `updatedAt` fields equal `request.time` on create and update.
3. **PII Isolation**: User email addresses exist exclusively under `/users/{userId}/private/info` and are readable only by the owner or verified admin. Public role metadata under `/users/{userId}` contains no email, phone, or address.
4. **Role Escalation Prevention**: Users registering their profile under `/users/{userId}` cannot self-assign `admin`. Only verified admins (via `/admins/{uid}` or verified runtime email `iipswisam@gmail.com`) may modify another user's role or grant `/admins/{uid}` markers.
5. **Corpus Validation**: Phrase `text` is strictly bounded (`2..1000` chars), `primaryEmotion` and `secondaryEmotion` belong to the EMO-6 enum, `batchId` matches `^[a-zA-Z0-9_\-]+$`.
6. **Analysis Score Map Integrity**: Saved emotion analyses store a `scores` map with exactly the 6 EMO-6 keys and numeric bounds `0..1`.
7. **Experiment Metric Bounds**: Logged experiments bound `accuracy`, `macroF1`, `weightedF1`, `precision`, `recall` in `0..1`, `cohenKappa` in `-1..1`, `humanReviewedPct` in `0..100`.
8. **Secure List Queries**: No `allow list` rule permits blanket `isSignedIn()` enumeration; queries must scope to `ownerId == request.auth.uid` or verified institutional/admin/researcher role.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing (corpus create)**: `{"ownerId": "other_uid", "text": "تعبت من المادة", ...}` -> denied (`ownerId != request.auth.uid`).
2. **Shadow Field Injection (users create)**: `{"displayName": "Ali", "role": "researcher", "isAdmin": true, ...}` -> denied (`hasOnly` rejects `isAdmin`).
3. **Self-Assigned Admin (users create)**: `{"displayName": "Ali", "role": "admin", "organization": "UOB", "department": "CS", ...}` -> denied (non-admin cannot create `role == 'admin'`).
4. **Email Spoofing (admins write)**: Unverified token (`email: "iipswisam@gmail.com", email_verified: false`) -> denied (`email_verified == true` required).
5. **Cross-User PII Read**: Non-owner authenticated user reading `/users/victimUid/private/info` -> denied.
6. **ID Poisoning**: Creating `/corpus/` with document ID containing spaces/symbols or > 128 chars -> denied (`isValidId`).
7. **Oversized Text / Denial of Wallet**: Creating corpus phrase with `text` of 5,000 characters -> denied (`text.size() <= 1000`).
8. **Immutable Field Tampering**: Updating `corpus/{id}` to modify `ownerId` or `createdAt` -> denied (`affectedKeys().hasOnly(...)` + equality check).
9. **Client Timestamp Forgery**: Creating experiment with `createdAt: "2020-01-01T00:00:00Z"` -> denied (`createdAt == request.time`).
10. **Value Poisoning on Update**: Updating `corpus/{id}` status to `"approved_fake"` -> denied (enum check in `isValidCorpusPhrase`).
11. **Metric Out-of-Range**: Creating experiment with `accuracy: 1.8` or `cohenKappa: 5` -> denied.
12. **Blanket List Scraping**: Non-admin user listing `/corpus` without filtering `where('ownerId', '==', uid)` -> denied by `allow list`.
