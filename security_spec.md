# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Single-Claim Admin Setup**: `/public_meta/admin_status` can only be created once by the verified administrator (`request.auth.token.email_verified == true && request.auth.token.email == 'farhanworkonly282@gmail.com'`), and `setupComplete` must always remain `true` once claimed. Public visitors may `get` `admin_status` (contains no PII or secrets) to determine whether to show Login vs Initial Setup, and cannot `list`, `create`, `update`, or `delete`.
2. **Private Admin Vault**: `/admin_vault/credentials` stores only scrypt salts/hashes and `tokenVersion`, never plaintext passcodes. Only the verified administrator (`isVerifiedAdminEmail()`) can `get`, `create` (matching `request.auth.token.email`), or `update` (only `passcodeSalt`, `passcodeHash`, `tokenVersion`, `updatedAt`, with `tokenVersion >= existing().tokenVersion`). Unauthenticated or non-admin callers are denied all operations, and `delete` is denied for everyone.
3. **Public Site Config Integrity**: `/site_config/main` contains zero secrets or PII hashes. Public callers may `get` `site_config/main` only; `list` is disabled; only `isVerifiedAdminEmail()` may write validated theme, copy, media URLs, custom links, video slots, and feature toggles.
4. **PII Isolation for Inquiries**: `/inquiries/{inquiryId}` accepts validated `create` payloads (`read == false`, `createdAt == request.time`), while `get`, `list`, `update` (`read` flag only), and `delete` are restricted strictly to `isVerifiedAdminEmail()` without `get()`/`exists()` inside `allow list`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/admin_vault/credentials`.
2. Non-admin authenticated user (`other@gmail.com`) read/write of `/admin_vault/credentials`.
3. Spoofed email user (`email == 'farhanworkonly282@gmail.com'`, `email_verified == false`) attempting to read or write `/admin_vault/credentials` or `/site_config/main`.
4. Authenticated non-admin attempting to reset `/public_meta/admin_status` with `{ setupComplete: false }`.
5. Admin attempting to update `/admin_vault/credentials` with a lower `tokenVersion` (`tokenVersion: 0`) or shadow field (`isSuperAdmin: true`).
6. Public visitor attempting `list` on `/inquiries` (PII scrape attempt).
7. Public visitor attempting `get` on `/inquiries/inq-1`.
8. Public visitor creating an inquiry with pre-marked `read: true` or forged `createdAt`.
9. Public visitor creating an inquiry with oversized `message` (>3000 chars) or invalid ID (`../evil`).
10. Non-admin updating `/site_config/main` with a shadow field (`extraHack: true`).
11. Admin updating `/site_config/main` with invalid `themeId` (`neon-pink`) or >24 `videoSlots`.
12. Unauthenticated `delete` on `/public_meta/admin_status` or `/admin_vault/credentials`.
