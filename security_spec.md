# Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Identity & Ownership**: Every personal user record (`users/{userId}` and subcollections `profile`, `chats`, `resume_analyses`, `generated_resumes`, `roadmaps`, `interviews`, `skillgaps`) MUST belong strictly to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Master Gate Parent Existence**: Subcollection writes (`profile`, `chats`, `resume_analyses`, `generated_resumes`, `roadmaps`, `interviews`, `skillgaps`) MUST confirm the parent `users/{userId}` document exists.
3. **Immutable Ownership & Temporal Integrity**: `userId` and `createdAt` cannot be modified after creation. Server timestamps (`createdAt`, `updatedAt`) MUST equal `request.time`.
4. **No Self-Assigned Privileges**: Users cannot write `role`, `isAdmin`, or arbitrary shadow fields on `users/{userId}`, and cannot write to `admins/{adminId}`.
5. **Strict PII Isolation**: Collections containing PII (`activities`, `contacts`) MUST NEVER allow blanket `isSignedIn()` reads or list queries. Only verified admins (`admins/{uid}` or verified admin email `rajthakare0826@gmail.com`) may read `activities` or read/update/delete `contacts`.
6. **Integration Secrets Isolation**: `microsoft_integration` and `google_integration` documents containing OAuth secrets/tokens MUST NEVER be readable or writable by non-admin clients.
7. **Query Enforcement**: Every `allow list` rule on user-owned subcollections MUST require `resource.data.userId == request.auth.uid` without `get()`/`exists()` calls inside `allow list`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Chat Injection**: Authenticated user `uidA` attempts to create `users/uidB/chats/c1` with `userId: "uidA"`. -> `PERMISSION_DENIED`.
2. **Owner UID Spoofing**: Authenticated user `uidA` attempts to create `users/uidA/chats/c1` with `userId: "uidB"`. -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `users/uidA/chats/c1`. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on User Profile**: Authenticated user attempts `users/uidA` create with extra field `isAdmin: true`. -> `PERMISSION_DENIED`.
5. **Poisoned Document ID**: User attempts to create `users/uidA/chats/<150-char or slash/dollar string>` violating `isValidId`. -> `PERMISSION_DENIED`.
6. **Oversized String Exhaustion**: User attempts to create `users/uidA/chats/c1` with `content` > 32,000 characters. -> `PERMISSION_DENIED`.
7. **Unbounded Array Injection**: User attempts to create `users/uidA/resume_analyses/r1` with `strengths` array of length 100 (> 50). -> `PERMISSION_DENIED`.
8. **PII Blanket Read on Contacts**: Non-admin authenticated user attempts `get` or `list` on `contacts`. -> `PERMISSION_DENIED`.
9. **Spoofed Admin Email Without Verification**: Attacker with `email: "rajthakare0826@gmail.com"` and `email_verified: false` attempts to read `activities` or `contacts`. -> `PERMISSION_DENIED`.
10. **Contact Status Forgery on Create**: Public submitter attempts to create `contacts/c1` with `status: "Resolved"` or client-forged `createdAt`. -> `PERMISSION_DENIED`.
11. **OAuth Secret Exfiltration**: Non-admin authenticated user attempts to read `microsoft_integration/config` or `google_integration/config`. -> `PERMISSION_DENIED`.
12. **Terminal Contact Status Update by Non-Admin**: Non-admin user attempts to update `contacts/c1` status or mutate `message`. -> `PERMISSION_DENIED`.
