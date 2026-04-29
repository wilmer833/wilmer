# Security Specification - HELADERIA POST 360

## Data Invariants
1. A **User** must have a valid role ('Admin', 'Vendedor', 'Caja').
2. **Insumos** stock cannot be modified by non-staff.
3. **Sales** must have a `usuario_id` matching the creator and a non-empty `detalle` list.
4. **Production** must deduct stock from `insumos` and add to `products`.
5. **Waste** must deduct stock and be logged with a reason.

## The Dirty Dozen (Attacker Payloads)

1. **Identity Spoofing**: Attempt to create a user with `rol: 'Admin'` using another user's UID.
2. **Role Escalation**: A 'Vendedor' tries to update their own `rol` to 'Admin'.
3. **Ghost Field Injection**: Adding `isVerified: true` to a Sale document.
4. **ID Poisoning**: Creating a product with a 2KB junk character string as ID.
5. **Negative Sale**: A sale with `total: -500`.
6. **Orphaned Sale**: A sale with a `producto_id` that doesn't exist.
7. **Timestamp Fraud**: Providing a `fecha` from 2030 instead of `request.time`.
8. **Inventory Drain**: A 'Vendedor' trying to set `cantidad_stock: 0` on all insumos via a single update.
9. **Waste Without Reason**: Creating a Waste record with an empty `motivo`.
10. **Shadow Production**: Incrementing product stock without a Production record (or vice versa).
11. **PII Leakage**: A guest user trying to `list` all users and their emails.
12. **Query Scraping**: Listing all `sales` without filtering by `usuario_id` (if restricted).

## Test Cases (Expected Denial)
- `create /users/attacker { rol: 'Admin' }` -> DENIED
- `update /users/vendedor { rol: 'Admin' }` -> DENIED
- `create /sales/1 { total: -1, ... }` -> DENIED
- `list /users` if not signed in -> DENIED
