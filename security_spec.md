# Security Specification — TudoLouco Marketplace

## 1. Data Invariants
1. **PII Isolation**: User email addresses and server-hashed store passwords exist solely inside `/users_private/{uid}`, readable and writable only by the owner (`request.auth.uid == uid`) or verified Admin (`chrislot2026@gmail.com`). Public profile search (`/profiles_public/{uid}`) contains zero PII.
2. **Identity Integrity**: Every document created by a user enforces `sellerUid == request.auth.uid`, `senderUid == request.auth.uid`, or `buyerUid == request.auth.uid`. Users cannot spoof another user's UID or assign themselves `isVerifiedSeller`, `isSuspended`, or `hasPaidUploadModule` arbitrarily.
3. **Upload Size & Paid Entitlement**: Downloadable file attachments are capped at `104,857,600` bytes (100 MB) in both Firestore rules and the Express upload endpoint (`/api/files/upload`), and require an active paid module order (`/module_orders/{uid}`) or Admin grant.
4. **Verified Users & Server Timestamps**: Write operations require `request.auth.token.email_verified == true` and enforce `createdAt == request.time` / `updatedAt == request.time`.
5. **Admin Governance**: Marketplace search tab mode (`one_tab` vs `two_tabs`) in `/settings/marketplace` and account suspension/verification controls are restricted exclusively to verified Admins.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on Profile**: Creating `/profiles_public/{uid}` with an extra ghost key `{"isAdmin": true}` -> Rejected by `keys().hasOnly(...)`.
2. **Self-Privilege Escalation on Profile Create**: Creating `/profiles_public/{uid}` with `hasPaidUploadModule: true` -> Rejected by `incoming().hasPaidUploadModule == false`.
3. **Self-Unsuspension on Profile Update**: Suspended seller updating `isSuspended: false` -> Rejected by `incoming().isSuspended == existing().isSuspended`.
4. **Email Spoofing Without Verification**: Auth token with admin email but `email_verified: false` -> Rejected by `isVerifiedUser()`.
5. **PII Scraping**: Signed-in non-owner reading `/users_private/{otherUid}` -> Rejected by `isOwner(uid) || isAdmin()`.
6. **1.5KB Document ID Poisoning**: Creating `/products/aaa...1500chars` -> Rejected by `isValidId(productId)` (`size() <= 128` + regex).
7. **Orphaned Product Creation**: Creating a product without an existing `/profiles_public/{uid}` -> Rejected by `exists(...)`.
8. **Product Seller Spoofing**: Creating a product with `sellerUid: "victim_uid"` -> Rejected by `incoming().sellerUid == request.auth.uid`.
9. **Oversized File Metadata**: Creating a product with `downloadFileSizeBytes: 200000000` (> 100 MB) -> Rejected by `<= 104857600`.
10. **Forged Private Message**: Sending `/messages/{id}` with `senderUid` set to another user -> Rejected by `incoming().senderUid == request.auth.uid`.
11. **Non-Admin Settings Tampering**: Regular user updating `/settings/marketplace` to change `searchTabMode` -> Rejected by `isAdmin()`.
12. **Blanket Message Listing**: Attacker running `list` on `/messages` without scoping to own UID -> Rejected by `resource.data.senderUid == request.auth.uid || resource.data.recipientUid == request.auth.uid`.
