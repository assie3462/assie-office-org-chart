export type DriveCategoryFilter =
  | 'all'
  | 'folder'
  | 'document'
  | 'spreadsheet'
  | 'other';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
  trashed?: boolean;
}

export interface DriveConfirmSpec {
  actionType: 'rename' | 'update' | 'trash' | 'delete';
  title: string;
  message: string;
  confirmLabel: string;
  isDestructive: boolean;
  targetFile: DriveFileItem;
  nextName?: string;
  nextContent?: string;
}

export const MIME_FOLDER = 'application/vnd.google-apps.folder';
export const MIME_GOOGLE_DOC = 'application/vnd.google-apps.document';
export const MIME_GOOGLE_SHEET = 'application/vnd.google-apps.spreadsheet';
export const MIME_GOOGLE_SLIDE = 'application/vnd.google-apps.presentation';

export function buildDriveSearchQuery(
  searchText: string,
  category: DriveCategoryFilter
): string {
  const clauses: string[] = ['trashed = false'];
  const trimmed = searchText.trim();
  if (trimmed) {
    const escaped = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  switch (category) {
    case 'folder':
      clauses.push(`mimeType = '${MIME_FOLDER}'`);
      break;
    case 'document':
      clauses.push(
        `(mimeType = '${MIME_GOOGLE_DOC}' or mimeType = 'text/plain' or mimeType = 'text/markdown' or mimeType = 'application/pdf')`
      );
      break;
    case 'spreadsheet':
      clauses.push(
        `(mimeType = '${MIME_GOOGLE_SHEET}' or mimeType = 'text/csv')`
      );
      break;
    case 'other':
      clauses.push(
        `mimeType != '${MIME_FOLDER}' and mimeType != '${MIME_GOOGLE_DOC}' and mimeType != '${MIME_GOOGLE_SHEET}'`
      );
      break;
    case 'all':
    default:
      break;
  }

  return clauses.join(' and ');
}

export function classifyMimeType(mimeType: string): {
  label: string;
  badgeClass: string;
  isPreviewableText: boolean;
  exportMimeType: string | null;
} {
  if (mimeType === MIME_FOLDER) {
    return {
      label: 'フォルダ',
      badgeClass: 'bg-amber-100 text-amber-800',
      isPreviewableText: false,
      exportMimeType: null,
    };
  }
  if (mimeType === MIME_GOOGLE_DOC) {
    return {
      label: 'Google ドキュメント',
      badgeClass: 'bg-indigo-100 text-indigo-800',
      isPreviewableText: true,
      exportMimeType: 'text/plain',
    };
  }
  if (mimeType === MIME_GOOGLE_SHEET) {
    return {
      label: 'Google スプレッドシート',
      badgeClass: 'bg-emerald-100 text-emerald-800',
      isPreviewableText: true,
      exportMimeType: 'text/csv',
    };
  }
  if (mimeType === MIME_GOOGLE_SLIDE) {
    return {
      label: 'Google スライド',
      badgeClass: 'bg-orange-100 text-orange-800',
      isPreviewableText: true,
      exportMimeType: 'text/plain',
    };
  }
  if (mimeType === 'application/pdf') {
    return {
      label: 'PDF',
      badgeClass: 'bg-rose-100 text-rose-800',
      isPreviewableText: false,
      exportMimeType: null,
    };
  }
  if (
    mimeType.startsWith('text/') ||
    mimeType === 'application/json'
  ) {
    return {
      label: 'テキスト / Markdown',
      badgeClass: 'bg-sky-100 text-sky-800',
      isPreviewableText: true,
      exportMimeType: null,
    };
  }
  return {
    label: 'ファイル',
    badgeClass: 'bg-slate-200 text-slate-900',
    isPreviewableText: false,
    exportMimeType: null,
  };
}

export function formatDriveFileSize(sizeStr?: string): string {
  if (!sizeStr) return '—';
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDriveDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildConfirmationSpec(
  actionType: DriveConfirmSpec['actionType'],
  file: DriveFileItem,
  options?: { nextName?: string; nextContent?: string }
): DriveConfirmSpec {
  switch (actionType) {
    case 'rename':
      return {
        actionType: 'rename',
        title: 'ファイル名の変更を確認',
        message: `Google Drive 上の「${file.name}」を「${options?.nextName ?? ''}」へリネームしますか？`,
        confirmLabel: '名前を変更する',
        isDestructive: false,
        targetFile: file,
        nextName: options?.nextName,
      };
    case 'update':
      return {
        actionType: 'update',
        title: 'ファイル内容の上書き更新を確認',
        message: `Google Drive 上の「${file.name}」の内容を新しいテキストで上書き保存しますか？元の内容は上書きされます。`,
        confirmLabel: '上書き保存する',
        isDestructive: true,
        targetFile: file,
        nextContent: options?.nextContent,
      };
    case 'trash':
      return {
        actionType: 'trash',
        title: 'ゴミ箱への移動を確認',
        message: `Google Drive から「${file.name}」をゴミ箱へ移動しますか？`,
        confirmLabel: 'ゴミ箱へ移動する',
        isDestructive: true,
        targetFile: file,
      };
    case 'delete':
      return {
        actionType: 'delete',
        title: '完全削除の確認',
        message: `「${file.name}」を Google Drive から完全に削除しますか？この操作は取り消せません。`,
        confirmLabel: '完全に削除する',
        isDestructive: true,
        targetFile: file,
      };
  }
}

export function isPlainEditableFile(mimeType: string): boolean {
  return (
    mimeType === 'text/plain' ||
    mimeType === 'text/markdown' ||
    mimeType === 'application/json'
  );
}
