import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConfirmationSpec,
  buildDriveSearchQuery,
  classifyMimeType,
  formatDriveFileSize,
  isPlainEditableFile,
  MIME_FOLDER,
  MIME_GOOGLE_DOC,
  MIME_GOOGLE_SHEET,
} from './driveHelpers';

test('buildDriveSearchQuery escapes quotes and combines category clauses', () => {
  assert.equal(buildDriveSearchQuery('', 'all'), 'trashed = false');
  assert.equal(
    buildDriveSearchQuery("assie's report", 'folder'),
    `trashed = false and name contains 'assie\\'s report' and mimeType = '${MIME_FOLDER}'`
  );
  assert.ok(
    buildDriveSearchQuery('議事録', 'document').includes(MIME_GOOGLE_DOC)
  );
  assert.ok(
    buildDriveSearchQuery('', 'spreadsheet').includes(MIME_GOOGLE_SHEET)
  );
});

test('classifyMimeType maps Google Workspace and plain text types properly', () => {
  const doc = classifyMimeType(MIME_GOOGLE_DOC);
  assert.equal(doc.label, 'Google ドキュメント');
  assert.equal(doc.isPreviewableText, true);
  assert.equal(doc.exportMimeType, 'text/plain');

  const sheet = classifyMimeType(MIME_GOOGLE_SHEET);
  assert.equal(sheet.exportMimeType, 'text/csv');

  const folder = classifyMimeType(MIME_FOLDER);
  assert.equal(folder.isPreviewableText, false);
  assert.equal(folder.exportMimeType, null);

  const md = classifyMimeType('text/markdown');
  assert.equal(md.isPreviewableText, true);
  assert.equal(md.exportMimeType, null);
});

test('formatDriveFileSize handles empty, bytes, KB, and MB cleanly', () => {
  assert.equal(formatDriveFileSize(undefined), '—');
  assert.equal(formatDriveFileSize('512'), '512 B');
  assert.equal(formatDriveFileSize('2048'), '2.0 KB');
  assert.equal(formatDriveFileSize(String(3 * 1024 * 1024)), '3.0 MB');
});

test('buildConfirmationSpec constructs explicit confirmation messages for mutations', () => {
  const sampleFile = {
    id: 'file-123',
    name: '2026-12_監査ログ.md',
    mimeType: 'text/markdown',
  };

  const renameSpec = buildConfirmationSpec('rename', sampleFile, {
    nextName: '2026-12_監査完了.md',
  });
  assert.equal(renameSpec.isDestructive, false);
  assert.ok(renameSpec.message.includes('2026-12_監査ログ.md'));
  assert.ok(renameSpec.message.includes('2026-12_監査完了.md'));

  const deleteSpec = buildConfirmationSpec('delete', sampleFile);
  assert.equal(deleteSpec.isDestructive, true);
  assert.ok(deleteSpec.message.includes('完全に削除'));

  const trashSpec = buildConfirmationSpec('trash', sampleFile);
  assert.equal(trashSpec.isDestructive, true);
  assert.ok(trashSpec.message.includes('ゴミ箱'));
});

test('isPlainEditableFile restricts direct overwrite to plain text/markdown/json', () => {
  assert.equal(isPlainEditableFile('text/markdown'), true);
  assert.equal(isPlainEditableFile('text/plain'), true);
  assert.equal(isPlainEditableFile('application/json'), true);
  assert.equal(isPlainEditableFile(MIME_GOOGLE_DOC), false);
  assert.equal(isPlainEditableFile('application/pdf'), false);
});
