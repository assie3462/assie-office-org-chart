import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces production default-deny and zero test-mode allow-all rules', () => {
  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.doesNotMatch(rules, /allow read, write:\s*if true/);
  assert.doesNotMatch(rules, /allow read:\s*if true/);
  assert.doesNotMatch(rules, /allow write:\s*if true/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
});

test('all new users are locked to viewer role with zero hardcoded admin emails and no paid-plan gating', () => {
  assert.doesNotMatch(rules, /asi\.tomoa@gmail\.com/);
  assert.doesNotMatch(rules, /isBootstrapAdmin/);
  assert.match(rules, /function isValidUserProfile\(data\)/);
  assert.match(
    rules,
    /match \/users\/\{userId\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.role == 'viewer'\s*&& incoming\(\)\.planTier in \['internal', 'free'\]/
  );
  assert.match(
    rules,
    /match \/workspaces\/\{workspaceId\}[\s\S]*?allow create:[\s\S]*?isAdmin\(\) \|\|\s*\(incoming\(\)\.planTier in \['internal', 'free'\] && incoming\(\)\.seatLimit <= 500\)/
  );
  assert.match(
    rules,
    /match \/access\/\{memberUid\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.role == 'viewer'/
  );
  assert.doesNotMatch(rules, /seatLimit == 15/);
});

test('general users cannot self-elevate role on user profile, workspace, or access records', () => {
  assert.match(
    rules,
    /match \/users\/\{userId\}[\s\S]*?allow update:[\s\S]*?isAdmin\(\) &&[\s\S]*?'role', 'planTier'[\s\S]*?isOwner\(userId\) &&[\s\S]*?'role' in existing\(\)[\s\S]*?incoming\(\)\.role == existing\(\)\.role/
  );
  assert.match(
    rules,
    /match \/workspaces\/\{workspaceId\}[\s\S]*?allow update:[\s\S]*?isAdmin\(\) &&[\s\S]*?'planTier', 'seatLimit'[\s\S]*?canAdminWorkspace\(workspaceId\) &&[\s\S]*?incoming\(\)\.planTier == existing\(\)\.planTier/
  );
  assert.match(
    rules,
    /match \/access\/\{memberUid\}[\s\S]*?allow update:[\s\S]*?isAdmin\(\) &&[\s\S]*?incoming\(\)\.role == existing\(\)\.role/
  );
});

test('legacy upgradeRequests are archived read-only while users PII stays isolated', () => {
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow list: if isAdmin\(\);/);
  assert.match(
    rules,
    /match \/upgradeRequests\/\{requestId\}[\s\S]*?allow create, update, delete: if false;/
  );
  assert.match(rules, /match \/auditLogs\/\{logId\}[\s\S]*?allow update, delete: if false;/);
});

test('supportTickets collection enforces uid isolation, internal-only categories on create, admin-only replies, and immutable history', () => {
  assert.match(rules, /function isValidSupportTicket\(data\)/);
  assert.match(
    rules,
    /match \/supportTickets\/\{ticketId\}[\s\S]*?allow get: if isValidId\(ticketId\) && \(\s*isAdmin\(\) \|\|\s*\(isSignedIn\(\) && resource\.data\.uid == request\.auth\.uid\)\s*\);/
  );
  assert.match(
    rules,
    /match \/supportTickets\/\{ticketId\}[\s\S]*?allow list: if isAdmin\(\) \|\| \(isSignedIn\(\) && resource\.data\.uid == request\.auth\.uid\);/
  );
  assert.match(
    rules,
    /match \/supportTickets\/\{ticketId\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.uid == request\.auth\.uid[\s\S]*?incoming\(\)\.category in \['inquiry', 'cancellation', 'privacy_request', 'bug_other'\][\s\S]*?incoming\(\)\.status == 'received'[\s\S]*?!\('reviewedBy' in incoming\(\)\)[\s\S]*?!\('replyMessage' in incoming\(\)\)[\s\S]*?!\('repliedAt' in incoming\(\)\)/
  );
  assert.match(
    rules,
    /match \/supportTickets\/\{ticketId\}[\s\S]*?allow update: if isValidId\(ticketId\)\s*&& isAdmin\(\)[\s\S]*?'replyMessage', 'repliedAt', 'reviewedBy', 'updatedAt'/
  );
  assert.match(rules, /match \/supportTickets\/\{ticketId\}[\s\S]*?allow delete: if false;/);
});

test('expenses collection blocks WS admin self-approval, requires rejectionReason, locks paid/cancelled, and forbids delete', () => {
  assert.match(rules, /function isValidExpenseDoc\(data\)/);
  assert.match(rules, /match \/expenses\/\{expenseId\}/);
  assert.match(
    rules,
    /match \/expenses\/\{expenseId\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.applicantUid == request\.auth\.uid[\s\S]*?incoming\(\)\.status in \['draft', 'submitted'\][\s\S]*?!\('approvedBy' in incoming\(\)\)[\s\S]*?!\('rejectionReason' in incoming\(\)\)[\s\S]*?!\('paidAt' in incoming\(\)\)/
  );
  assert.match(
    rules,
    /match \/expenses\/\{expenseId\}[\s\S]*?\(isAdmin\(\) \|\| \(canAdminWorkspace\(workspaceId\) && existing\(\)\.applicantUid != request\.auth\.uid\)\)[\s\S]*?incoming\(\)\.status == 'approved'/
  );
  assert.match(
    rules,
    /match \/expenses\/\{expenseId\}[\s\S]*?incoming\(\)\.status == 'rejected'[\s\S]*?incoming\(\)\.rejectionReason\.size\(\) >= 1/
  );
  assert.match(
    rules,
    /match \/expenses\/\{expenseId\}[\s\S]*?existing\(\)\.status == 'approved'[\s\S]*?incoming\(\)\.status == 'paid'[\s\S]*?incoming\(\)\.paymentStatus == 'paid'/
  );
  assert.match(rules, /match \/expenses\/\{expenseId\}[\s\S]*?allow delete: if false;/);
  assert.doesNotMatch(rules, /'imageDataUrl'|'base64Image'|'receiptBase64'/);
});

test('expenseReports collection enforces workspace read/edit isolation and admin-only delete', () => {
  assert.match(rules, /function isValidExpenseReport\(data\)/);
  assert.match(
    rules,
    /match \/expenseReports\/{reportId}[\s\S]*?resource\.data\.createdBy == request\.auth\.uid/
  );
  assert.match(
    rules,
    /match \/expenseReports\/\{reportId\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.createdBy == request\.auth\.uid[\s\S]*?canEditWorkspace\(workspaceId\)/
  );
  assert.match(
    rules,
    /match \/expenseReports\/\{reportId\}[\s\S]*?allow update:[\s\S]*?affectedKeys\(\)\.hasOnly\(\['title', 'autoSummary', 'manualNotes', 'updatedAt'\]\)/
  );
  assert.match(
    rules,
    /match \/expenseReports\/\{reportId\}[\s\S]*?allow delete: if isValidId\(workspaceId\) && isValidId\(reportId\) && canAdminWorkspace\(workspaceId\);/
  );
});

test('approvalDocuments and imageChunks enforce self-approval ban, mandatory reason, and Spark chunk caps', () => {
  assert.match(rules, /function isValidApprovalDoc\(data\)/);
  assert.match(rules, /function isValidDocumentImageChunk\(data\)[\s\S]*?data\.data\.size\(\) <= 210000/);
  assert.match(
    rules,
    /match \/approvalDocuments\/\{docId\}[\s\S]*?existing\(\)\.applicantUid != request\.auth\.uid[\s\S]*?incoming\(\)\.decisionReason\.size\(\) >= 1/
  );
  assert.match(
    rules,
    /match \/imageChunks\/\{chunkId\}[\s\S]*?incoming\(\)\.data\.size\(\) <= 210000[\s\S]*?existsAfter\([\s\S]*?approvalDocuments/
  );
  assert.match(rules, /match \/approvalDocuments\/\{docId\}[\s\S]*?allow delete: if false;/);
});

test('attendanceRecords forbid proxy punching and any cloud storage of face images or biometric templates', () => {
  assert.match(rules, /function isValidAttendanceRecord\(data\)/);
  assert.match(rules, /!\('faceImage' in data\)[\s\S]*?!\('faceTemplate' in data\)/);
  assert.match(rules, /data\.userUid == request\.auth\.uid/);
  assert.match(rules, /match \/attendanceRecords\/\{recordId\}[\s\S]*?allow update, delete: if false;/);
  assert.match(
    rules,
    /match \/attendanceCorrections\/\{requestId\}[\s\S]*?existing\(\)\.userUid != request\.auth\.uid[\s\S]*?incoming\(\)\.decisionReason\.size\(\) >= 1/
  );
});

test('custom ledgers, kintone metadata, and user tab preferences maintain strict security boundaries', () => {
  assert.match(rules, /function isValidUserProfile\(data\)[\s\S]*?'tabOrder', 'tabPinned'/);
  assert.match(rules, /function isValidKintoneSyncConfig\(data\)[\s\S]*?data\.hasApiToken == false/);
  assert.match(rules, /match \/settings\/\{settingId\}[\s\S]*?settingId == 'kintoneSync'/);
  assert.match(rules, /match \/journalEntries\/\{entryId\}/);
  assert.match(rules, /match \/factoringRecords\/\{recordId\}[\s\S]*?allow delete: if false;/);
  assert.match(rules, /match \/ledgerApps\/\{appId\}/);
  assert.match(rules, /match \/ledgerRecords\/\{recordId\}/);
});


test('P0: expenses/audit/financial reads are role-separated and location needs consent', () => {
  assert.match(rules, /match \/expenses\/\{expenseId\}[\s\S]*?resource\.data\.applicantUid == request\.auth\.uid/);
  assert.match(rules, /match \/auditLogs\/\{logId\}[\s\S]*?allow list: if isValidId\(workspaceId\) && canEditWorkspace\(workspaceId\);/);
  assert.match(rules, /match \/journalEntries\/\{entryId\}[\s\S]*?canEditWorkspace\(workspaceId\)/);
  assert.match(rules, /data\.locationConsent == true \|\| \(!\('latitude' in data\)/);
});
