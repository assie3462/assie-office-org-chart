import {
  buildDriveSearchQuery,
  classifyMimeType,
  MIME_FOLDER,
  type DriveCategoryFilter,
  type DriveFileItem,
} from './driveHelpers';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const DRIVE_ACTIVITY_API = 'https://driveactivity.googleapis.com/v2/activity:query';

export interface DriveActivityEntry {
  timestamp: string;
  actionSummary: string;
  targetName: string;
}

async function parseDriveError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data?.error?.message) return data.error.message;
  } catch {
    // ignore JSON parse error
  }
  return `Google Drive API エラー (HTTP ${res.status})`;
}

export async function listDriveFiles(
  accessToken: string,
  searchText: string,
  category: DriveCategoryFilter
): Promise<DriveFileItem[]> {
  const q = buildDriveSearchQuery(searchText, category);
  const params = new URLSearchParams({
    q,
    pageSize: '40',
    orderBy: 'folder,modifiedTime desc',
    fields:
      'files(id,name,mimeType,modifiedTime,size,webViewLink,iconLink,parents,trashed)',
  });

  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }

  const data = await res.json();
  return (data.files ?? []) as DriveFileItem[];
}

export async function readDriveFileContent(
  accessToken: string,
  file: DriveFileItem
): Promise<string> {
  const info = classifyMimeType(file.mimeType);
  if (!info.isPreviewableText) {
    throw new Error('このファイル形式はテキストプレビューに対応していません。');
  }

  const url = info.exportMimeType
    ? `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(info.exportMimeType)}`
    : `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}?alt=media`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }

  return await res.text();
}

export async function createDriveFolder(
  accessToken: string,
  folderName: string
): Promise<DriveFileItem> {
  const res = await fetch(`${DRIVE_API_BASE}/files`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName.trim(),
      mimeType: MIME_FOLDER,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }

  return (await res.json()) as DriveFileItem;
}

export async function createDriveTextFile(
  accessToken: string,
  fileName: string,
  content: string,
  mimeType: string = 'text/markdown'
): Promise<DriveFileItem> {
  const boundary = `assie_boundary_${Date.now()}`;
  const metadata = JSON.stringify({
    name: fileName.trim(),
    mimeType,
  });

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }

  return (await res.json()) as DriveFileItem;
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,modifiedTime,size,webViewLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }

  return (await res.json()) as DriveFileItem;
}

export async function updateDriveFileContent(
  accessToken: string,
  fileId: string,
  content: string,
  mimeType: string = 'text/markdown'
): Promise<DriveFileItem> {
  const res = await fetch(
    `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,mimeType,modifiedTime,size,webViewLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `${mimeType}; charset=UTF-8`,
      },
      body: content,
    }
  );

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }

  return (await res.json()) as DriveFileItem;
}

export async function trashDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    }
  );

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }
}

export async function queryDriveActivity(
  accessToken: string
): Promise<DriveActivityEntry[]> {
  const res = await fetch(DRIVE_ACTIVITY_API, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pageSize: 15,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }

  const data = await res.json();
  const activities = Array.isArray(data.activities) ? data.activities : [];

  return activities.map((act: any) => {
    const actionDetail = act?.primaryActionDetail ?? {};
    const actionKey = Object.keys(actionDetail)[0] ?? 'activity';
    const actionLabelMap: Record<string, string> = {
      create: '新規作成',
      edit: '編集・更新',
      move: '移動',
      rename: '名前変更',
      delete: '削除',
      restore: '復元',
      permissionChange: '共有権限の変更',
      comment: 'コメント',
    };

    const firstTarget = act?.targets?.[0];
    const targetName =
      firstTarget?.driveItem?.title ||
      firstTarget?.drive?.title ||
      'Google Drive アイテム';

    return {
      timestamp: act?.timestamp || act?.timeRange?.endTime || '',
      actionSummary: actionLabelMap[actionKey] || actionKey,
      targetName,
    };
  });
}
