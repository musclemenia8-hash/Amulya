# Amulya Clothing Security Specification

## 1. Data Invariants
1. Only authenticated, email-verified administrators (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified owner email `musclemenia8@gmail.com`) may mutate products, categories, media library entries, site settings, discount codes, or moderate reviews and inquiries.
2. Customer profiles (`/users/{userId}`) contain PII (`email`, `phone`, `savedAddresses`) and are strictly readable and writable only by the matching authenticated `userId` or an admin.
3. Wishlists (`/users/{userId}/wishlist/{productId}`) are strictly private to the owning `userId` or admin.
4. Customer orders (`/orders/{orderId}`) must always be prepaid-only (`paymentMethod == 'PREPAID'`). Clients creating orders must set `paymentStatus == 'pending_verification'` and `orderStatus == 'awaiting_payment'` — clients can never self-mark an order as `'paid'` or `'confirmed'`.
5. Orders are listable only by the owning user (`resource.data.userId == request.auth.uid`) or an admin.
6. Product reviews created by customers must enter moderation with `status == 'pending'`. Public listing only returns reviews where `status == 'approved'`.
7. Contact inquiries contain PII and are strictly read/managed only by admins.
8. Return requests must reference an existing order owned by `request.auth.uid` and start with `status == 'requested'`.
9. Every string and array field is bounded in size, and every document ID path parameter matches `^[a-zA-Z0-9_\-]+$`.
10. No shadow fields are accepted on create or update (`hasAll`/`hasOnly` and `affectedKeys().hasOnly()`).
11. Temporal integrity: `createdAt` on create and `updatedAt` on update must match `request.time`.
12. Terminal order states (`returned`, `cancelled`) cannot be modified by non-admins.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unverified Admin Spoof**: Authenticated user with `email: "musclemenia8@gmail.com"` and `email_verified: false` attempts to write `/products/kurt-01` -> DENIED.
2. **Client Self-Paid Order**: Customer creates `/orders/ord1` with `paymentStatus: "paid"` and `orderStatus: "confirmed"` -> DENIED.
3. **COD Injection**: Customer creates `/orders/ord2` with `paymentMethod: "COD"` -> DENIED.
4. **Cross-User Order Snooping**: Customer A tries `get`/`list` on Customer B's order -> DENIED.
5. **Cross-User Profile PII Read**: Customer A tries `get` on `/users/userB` -> DENIED.
6. **Shadow Field Injection on User**: Customer creates `/users/userA` with extra field `isAdmin: true` -> DENIED.
7. **Pre-Approved Fake Review**: Customer creates `/reviews/rev1` with `status: "approved"` -> DENIED.
8. **Invalid Rating Out of Bounds**: Customer creates `/reviews/rev2` with `rating: 10` -> DENIED.
9. **ID Poisoning Attack**: Attacker attempts `create` on `/products/bad$id!!<1500 chars>` -> DENIED.
10. **Non-Owner Return Request**: Customer A tries to create a return request referencing Customer B's `orderId` -> DENIED.
11. **Public Read of Inquiries PII**: Signed-in non-admin attempts `list` on `/inquiries` -> DENIED.
12. **Terminal State Tampering**: Customer attempts to update an order whose `orderStatus` is `"cancelled"` -> DENIED.
