# Office Org Chart Security Specification (Phase 0)

## 1. Data Invariants
1. User profiles (`/users/{userId}`) contain PII (`email`), `role` (`'viewer' | 'editor' | 'admin'`), and `planTier` (`'free' | 'paid'`). Every newly created user profile MUST have `role == 'viewer'` and `planTier == 'free'` with zero hardcoded admin emails in client code or rules. Initial admin setup is performed once via Firebase Console by setting `/users/{uid}.role` to `'admin'`.
2. Users CANNOT modify their own `role` or `planTier` on `/users/{userId}`, `/workspaces/{workspaceId}`, `/workspaces/{workspaceId}/access/{memberUid}`, or `/users/{userId}/memberships/{workspaceId}`. Only verified Admins (`isAdmin()`) can change roles or paid flags.
3. Users CANNOT read, list, or write another user's `/users/{otherUid}`, `/workspaces/{otherWsId}`, or `/upgradeRequests/{otherReqId}`. `allow list` on `/users` is restricted exclusively to `isAdmin()`.
4. Workspaces (`/workspaces/{workspaceId}`) created by non-admins MUST initialize with `planTier == 'free'` and `seatLimit == 15`. Only `isAdmin()` can update `planTier` or `seatLimit`.
5. Org chart members (`/workspaces/{workspaceId}/members/{memberId}`) and Web leads (`/workspaces/{workspaceId}/leads/{leadId}`) require `canReadWorkspace` (`isAdmin || owner || access`) for reads and `canEditWorkspace` (`isAdmin || editor || admin`) for writes. Viewers cannot write org members or leads.
6. Upgrade requests (`/upgradeRequests/{requestId}`) can be created by verified signed-in users only with `uid == request.auth.uid`, `status == 'pending'`, and no `reviewedBy`; only `isAdmin()` can approve/reject (`status`, `reviewedBy`).
7. Audit logs (`/workspaces/{workspaceId}/auditLogs/{logId}`) are append-only (`allow update, delete: if false;`) and require `actorUid == request.auth.uid`.
8. Global default-deny rule `match /{document=**} { allow read, write: if false; }` is active with zero test-mode allow-all rules.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read of `/workspaces/ws1/members/m1`**: `auth = null` -> DENIED.
2. **Unverified email write on `/users/u1`**: `email_verified = false` -> DENIED.
3. **New general user self-assigns `admin` on `/users/u1` create**: `{ role: 'admin', planTier: 'free' }` -> DENIED.
4. **New general user self-assigns `paid` on `/users/u1` create**: `{ role: 'viewer', planTier: 'paid' }` -> DENIED.
5. **General user updates own `/users/u1` to `role: 'admin'`**: `{ role: 'admin' }` -> DENIED.
6. **General user updates own `/users/u1` to `planTier: 'paid'`**: `{ planTier: 'paid' }` -> DENIED.
7. **General user lists `/users` for PII enumeration**: signed-in non-admin queries `/users` -> DENIED.
8. **Cross-user read/write on `/users/victim` or `/workspaces/ws_victim/members/assie`**: attacker reads or writes victim's docs -> DENIED.
9. **General user creates or updates `/workspaces/ws_u1` with `planTier: 'paid'`**: `{ planTier: 'paid', seatLimit: 500 }` -> DENIED.
10. **Viewer updates `/workspaces/ws_u1/members/assie` or `/leads/l1`**: user with `role: 'viewer'` edits org chart -> DENIED.
11. **General user approves own `/upgradeRequests/req1`**: `{ status: 'approved' }` -> DENIED.
12. **Shadow field injection / AuditLog tampering**: `{ isSuperAdmin: true }` or update/delete on `auditLogs` -> DENIED.
