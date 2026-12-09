# G Hub Security Specification

## Data Invariants
1. User public profiles (`/users/{userId}`) never contain PII (`email`, `phone`); private PII resides strictly in `/users/{userId}/private/{docId}` readable and writable only by `userId`.
2. `/phoneLookup/{phoneId}` disables `list` completely to prevent phone number enumeration and allows `get` only for authenticated verified users; writes are restricted to `ownerId == request.auth.uid`.
3. Every `/threads/{threadId}` and `/calls/{callId}` restricts `get`, `list`, `create`, and `update` to verified authenticated users listed in `participants` (bounded to size 1..2).
4. Messages (`/threads/{threadId}/messages/{messageId}`) and ICE candidates (`/calls/{callId}/candidates/{candidateId}`) enforce parent thread/call membership via `get()` Master Gate and lock `senderId == request.auth.uid`.
5. Call sessions enforce terminal locking once `status == 'ended'`.
6. Studio creations (`/creations/{creationId}`) are strictly private to `ownerId == request.auth.uid`.
7. All `createdAt` and `updatedAt` timestamps must match `request.time`.

## Dirty Dozen Attack Payloads
1. Unauthenticated read/write to `/users/u1/private/info`.
2. Unverified email user writing to `/creations/c1`.
3. Spoofed `ownerId` in `/creations/c1` (`ownerId: "victim"`).
4. Shadow field injection (`isAdmin: true`) in `/users/u1`.
5. Oversized ID poisoning (200-char docId) in `/threads/{threadId}`.
6. Phone directory scraping (`list` on `/phoneLookup`).
7. Non-participant reading or listing `/threads/{threadId}`.
8. Non-participant posting message into `/threads/{threadId}/messages/{messageId}`.
9. Client-forged `createdAt` timestamp backdated to 2020.
10. Mutating an ended call session (`status: 'ended'` -> `'active'`).
11. Mutating immutable `ownerId` on `/creations/{creationId}` update.
12. Unbounded `participants` array (> 2 elements) on `/threads/{threadId}`.
