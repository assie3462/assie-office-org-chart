# Office Org Chart Security Specification (Internal-Only Mode)

## 1. Data Invariants
1. User profiles (`/users/{userId}`) contain PII (`email`), `role` (`'viewer' | 'editor' | 'admin'`), and legacy `planTier` (`'internal' | 'free' | 'paid'`). Every newly created user profile MUST have `role == 'viewer'` and `planTier in ['internal', 'free']` with zero hardcoded admin emails in client code or rules. Legacy `planTier` values confer ZERO privileges or restrictions. Initial global admin setup is performed once via Firebase Console by setting `/users/{uid}.role` to `'admin'`.
2. Users CANNOT modify their own `role` or `planTier` on `/users/{userId}`, `/workspaces/{workspaceId}`, `/workspaces/{workspaceId}/access/{memberUid}`, or `/users/{userId}/memberships/{workspaceId}`. Only verified global Admins (`isAdmin()`) can change global roles.
3. Users CANNOT read, list, or write another user's `/users/{otherUid}`, `/workspaces/{otherWsId}`, `/upgradeRequests/{otherReqId}`, or `/supportTickets/{otherTicketId}`. `allow list` on `/users` is restricted exclusively to `isAdmin()`.
4. Workspaces (`/workspaces/{workspaceId}`) created by non-admins initialize with `planTier in ['internal', 'free']` and `seatLimit <= 500` (no paid tier gating). Workspace access and joining rely strictly on email-bound invites (`/workspaces/{workspaceId}/invites/{inviteCode}`) or admin assignment.
5. Org chart members (`/workspaces/{workspaceId}/members/{memberId}`) and Web leads (`/workspaces/{workspaceId}/leads/{leadId}`) require `canReadWorkspace` (`isAdmin || owner || access`) for reads and `canEditWorkspace` (`isAdmin || editor || admin`) for writes. Viewers cannot write org members or leads.
6. Legacy `/upgradeRequests/{requestId}` is archived **read-only** (`allow create, update, delete: if false;`) — Paid plan applications are permanently closed while preserving historical records for owner/admin inspection.
7. Internal inquiries & requests (`/supportTickets/{ticketId}`) can be created by verified signed-in users only with `uid == request.auth.uid`, internal categories (`inquiry | cancellation | privacy_request | bug_other`), `status == 'received'`, and no `reviewedBy`/`replyMessage`/`repliedAt`. Legacy categories (`paid_consultation | tokusho_disclosure`) remain readable only for historical records. Users can read/list only their own tickets; only `isAdmin()` can update `status`/`effectiveDateNote`/`replyMessage`/`repliedAt`/`reviewedBy`; `delete` is forbidden (`false`).
8. Audit logs (`/workspaces/{workspaceId}/auditLogs/{logId}`) are append-only (`allow update, delete: if false;`) and require `actorUid == request.auth.uid`.
9. Expense records (`/workspaces/{workspaceId}/expenses/{expenseId}`) store structured settlement fields and SHA-256 `imageHash` ONLY (no base64 blobs). Workspace members (`canReadWorkspace`) can create own expenses locked to `applicantUid == request.auth.uid` and `status in ['draft', 'submitted']`. Creators can edit/submit/cancel only while `draft` or `rejected`, or cancel while `submitted`. Approval/rejection (`rejectionReason` mandatory) and mark-paid (`approved -> paid`) require `isAdmin() || (canAdminWorkspace(workspaceId) && existing().applicantUid != request.auth.uid)` so WS admins CANNOT self-approve. Amounts/tax/vendor are immutable during approval/payment; `paid` and `cancelled` are terminal; `delete` is forbidden (`false`).
10. Expense reports (`/workspaces/{workspaceId}/expenseReports/{reportId}`) are readable by `canReadWorkspace`, creatable/editable (only `title`, `autoSummary`, `manualNotes`, `updatedAt`) by `canEditWorkspace`, and deletable only by `canAdminWorkspace`.
11. Approval documents (`/workspaces/{workspaceId}/approvalDocuments/{docId}`) & `imageChunks/{chunkId}` enforce self-approval ban (`applicantUid != request.auth.uid`), mandatory `decisionReason` on `returned`/`rejected`, strict Spark-free chunk size cap (`<= 210000` chars) & attachment count cap (`<= 5`), and Master Gate `exists` / `existsAfter` on `imageChunks`.
12. Accounting journals (`/journalEntries`) and factoring records (`/factoringRecords`) require `canEditWorkspace` for writes, strict non-negative numeric bounds, and `delete` restricted to `canAdminWorkspace` (or `false` for factoring audit continuity).
13. Custom no-code ledgers (`/ledgerApps`, `/ledgerRecords`, `/ledgerComments`, `/ledgerHistory`) enforce workspace isolation; `/settings/{settingId}` forbids storing any API tokens, passwords, or secrets (`hasApiToken == false`).
14. Attendance records (`/attendanceRecords`) enforce strict **self-only punching** (`userUid == request.auth.uid` on create, `allow update, delete: if false`) and **zero cloud face/biometric template storage** (explicit rule blocks `faceImage`, `faceTemplate`, `photoUrl`, `imageDataUrl`). Attendance correction requests (`/attendanceCorrections`) forbid self-approval and require non-empty `decisionReason`.
15. Global default-deny rule `match /{document=**} { allow read, write: if false; }` is active with zero test-mode allow-all rules.

## 2. Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read of `/workspaces/ws1/members/m1`**: `auth = null` -> DENIED.
2. **Unverified email write on `/users/u1`**: `email_verified = false` -> DENIED.
3. **New user self-assigns `admin` on `/users/u1` create**: `{ role: 'admin' }` -> DENIED.
4. **General user updates own `/users/u1` to `role: 'admin'`**: `{ role: 'admin' }` -> DENIED (users may only update `displayName`, `defaultWorkspaceId`, `tabOrder`, `tabPinned`, `updatedAt`).
5. **General user lists `/users` for PII enumeration**: signed-in non-admin queries `/users` -> DENIED.
6. **Cross-user read/write on `/users/victim`, `/workspaces/ws_victim/members/assie`, `/workspaces/ws_victim/expenses/e1`, `/workspaces/ws_u1/attendanceRecords` of other user as viewer, or `/supportTickets/other_ticket`**: DENIED.
7. **Viewer updates `/workspaces/ws_u1/members/assie`, `/leads/l1`, `/journalEntries/j1`, or `/ledgerApps/a1`**: DENIED.
8. **Any user creates/updates/deletes `/upgradeRequests/req1`**: retired paid flow -> DENIED.
9. **User submits `/supportTickets/t1` with retired category `'paid_consultation'` or `'tokusho_disclosure'`**: DENIED.
10. **WS admin self-approves own `/expenses/e1`, `/approvalDocuments/d1`, or `/attendanceCorrections/c1`, or omits reason on reject/return**: DENIED.
11. **Proxy punch on `/attendanceRecords/a1` (`userUid != auth.uid`) or uploading `faceImage` / `faceTemplate`, or saving an `apiToken` in `/settings/kintoneSync`**: DENIED.
12. **General user modifies `/supportTickets/t1` status or injects shadow fields / tampers with `/auditLogs` or `/ledgerHistory`**: DENIED.


## 3. P0運用（2026-12-20）
- 権限分離: 社長=全体admin＋ワークスペース所有者、管理者=WS admin、編集者=editor、一般社員=viewer。一般社員は本人の経費・勤怠のみ閲覧でき、監査ログ・仕訳・資金化・他者経費は編集者/管理者のみ（Firestore Rules）。
- バックアップ: 管理者が月1回「クラウド・権限」タブからJSONバックアップ＋監査CSV、各タブの経費/勤務表/仕訳CSVを保管する。Spark無料枠のため自動バックアップは使わない。
- 復旧: 自動上書きしない。管理者がJSON/CSVを確認し、組織図は再登録、経費・勤怠はCSVから手入力または修正申請で戻す。復旧前に現状もバックアップする。
- 勤怠: 打刻は本人限定・改変不可、サーバー受信時刻（createdAt）を保存。通信エラー時は端末内に保留し同一IDで再送（冪等）。位置情報は同意時のみ約100m単位で保存し、メール・顔画像・生体テンプレートは保存しない。
- 注意: firestore.rules の変更はコードpushだけでは反映されない。Firebaseコンソール等でのRulesデプロイ後に実機で権限確認すること。
