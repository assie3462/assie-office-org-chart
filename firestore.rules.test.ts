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

test('all new users are locked to viewer and free on creation with zero hardcoded admin emails', () => {
  assert.doesNotMatch(rules, /asi\.tomoa@gmail\.com/);
  assert.doesNotMatch(rules, /isBootstrapAdmin/);
  assert.match(rules, /function isValidUserProfile\(data\)/);
  assert.match(
    rules,
    /match \/users\/\{userId\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.role == 'viewer'\s*&& incoming\(\)\.planTier == 'free'/
  );
  assert.match(
    rules,
    /match \/workspaces\/\{workspaceId\}[\s\S]*?allow create:[\s\S]*?isAdmin\(\) \|\|\s*\(incoming\(\)\.planTier == 'free' && incoming\(\)\.seatLimit == 15\)/
  );
  assert.match(
    rules,
    /match \/access\/\{memberUid\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.role == 'viewer'/
  );
});

test('general users cannot self-elevate role or paid flag on user profile or workspace', () => {
  assert.match(
    rules,
    /match \/users\/\{userId\}[\s\S]*?allow update:[\s\S]*?isAdmin\(\) &&[\s\S]*?'role', 'planTier'[\s\S]*?isOwner\(userId\) &&[\s\S]*?incoming\(\)\.role == existing\(\)\.role &&[\s\S]*?incoming\(\)\.planTier == existing\(\)\.planTier/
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

test('general users cannot read or write other users data or approve upgrade requests', () => {
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow list: if isAdmin\(\);/);
  assert.match(rules, /match \/upgradeRequests\/\{requestId\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.status == 'pending'[\s\S]*?!\('reviewedBy' in incoming\(\)\)/);
  assert.match(rules, /match \/upgradeRequests\/\{requestId\}[\s\S]*?allow update: if isValidId\(requestId\)\s*&& isAdmin\(\)/);
  assert.match(rules, /match \/auditLogs\/\{logId\}[\s\S]*?allow update, delete: if false;/);
});
