import React, { useEffect, useState, useCallback } from 'react';
import type { User } from 'firebase/auth';
import {
  HardDrive,
  Search,
  FolderPlus,
  FilePlus2,
  RefreshCw,
  ExternalLink,
  Trash2,
  Pencil,
  Save,
  Eye,
  Clock,
  LogOut,
  Loader2,
  FileText,
  Folder,
  AlertCircle,
  CheckCircle2,
  Activity,
} from 'lucide-react';
import {
  googleSignIn,
  disconnectDrive,
  clearAccessToken,
  subscribeAuthState,
} from '../lib/googleAuth';
import {
  buildConfirmationSpec,
  classifyMimeType,
  formatDriveDate,
  formatDriveFileSize,
  isPlainEditableFile,
  MIME_FOLDER,
  type DriveCategoryFilter,
  type DriveConfirmSpec,
  type DriveFileItem,
} from '../lib/driveHelpers';
import {
  createDriveFolder,
  createDriveTextFile,
  deleteDriveFile,
  listDriveFiles,
  queryDriveActivity,
  readDriveFileContent,
  renameDriveFile,
  trashDriveFile,
  updateDriveFileContent,
  type DriveActivityEntry,
} from '../lib/driveClient';
import { GoogleSignInButton } from './GoogleSignInButton';
import { DriveConfirmModal } from './DriveConfirmModal';

const OFFICE_TEMPLATES = [
  {
    label: 'Jenny 7項目調査メモ',
    fileName: `Jenny_7項目調査_${new Date().toISOString().slice(0, 10)}.md`,
    content: `# Jenny 調査レポート（7項目フォーマット）\n\n1. 調査テーマ：\n2. 背景・目的：\n3. 主要ファクト：\n4. 比較・競合動向：\n5. リスク・注意点：\n6. fukuoka.website への活用案：\n7. Jennifer への確認・上申事項：\n`,
  },
  {
    label: 'Chloe 社内運用仕様書',
    fileName: `Chloe_社内仕様書_${new Date().toISOString().slice(0, 10)}.md`,
    content: `# ASSIE Office 社内運用仕様書\n\n- 作成担当：Chloe（編集・文書 / Claude）\n- 保管統括：Muse,（副社長・技術実行）\n- 公開範囲：社内まで\n\n## 概要\n\n## 手順\n`,
  },
  {
    label: 'Ashi-ne, 証憑整理メモ',
    fileName: `Ashi-ne_証憑整理_${new Date().toISOString().slice(0, 10)}.md`,
    content: `# 月次証憑・事務記録メモ\n\n- 担当：Ashi-ne, / Jennifer（共同）\n- 課金ステータス：完全無料枠運用\n\n## 確認項目\n- [ ] 領収書・証憑スキャン確認\n- [ ] 監査報告（Neon）同期確認\n`,
  },
];

export const GoogleDrivePanel: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [subTab, setSubTab] = useState<'files' | 'activity'>('files');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [activities, setActivities] = useState<DriveActivityEntry[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DriveCategoryFilter>('all');

  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);
  const [previewText, setPreviewText] = useState<string>('');
  const [editedText, setEditedText] = useState<string>('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [renameDraft, setRenameDraft] = useState<string>('');

  const [showCreateForm, setShowCreateForm] = useState<'none' | 'folder' | 'file'>('none');
  const [newFolderName, setNewFolderName] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newFileContent, setNewFileContent] = useState('');
  const [creating, setCreating] = useState(false);

  const [confirmSpec, setConfirmSpec] = useState<DriveConfirmSpec | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    return subscribeAuthState(({ user: authUser, accessToken }) => {
      setUser(authUser);
      setToken(accessToken);
    });
  }, []);

  const handleAuthError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes('401') ||
      msg.toLowerCase().includes('invalid credentials') ||
      msg.toLowerCase().includes('unauthenticated')
    ) {
      clearAccessToken();
      setErrorMessage('Google Drive の認証有効期限が切れました。再度サインインしてください。');
      return;
    }
    setErrorMessage(msg);
  }, []);

  const fetchFiles = useCallback(async () => {
    if (!token) return;
    setLoadingFiles(true);
    setErrorMessage(null);
    try {
      const items = await listDriveFiles(token, searchText, categoryFilter);
      setFiles(items);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoadingFiles(false);
    }
  }, [token, searchText, categoryFilter, handleAuthError]);

  const fetchActivity = useCallback(async () => {
    if (!token) return;
    setLoadingActivity(true);
    setErrorMessage(null);
    try {
      const entries = await queryDriveActivity(token);
      setActivities(entries);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoadingActivity(false);
    }
  }, [token, handleAuthError]);

  useEffect(() => {
    if (token && subTab === 'files') {
      fetchFiles();
    } else if (token && subTab === 'activity') {
      fetchActivity();
    }
  }, [token, subTab, fetchFiles, fetchActivity]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMessage(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setToken(res.accessToken);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Google サインインに失敗しました。ポップアップがブロックされていないか確認してください。'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    disconnectDrive();
    setFiles([]);
    setActivities([]);
    setSelectedFile(null);
    setPreviewText('');
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleSelectFile = async (file: DriveFileItem) => {
    setSelectedFile(file);
    setRenameDraft(file.name);
    setPreviewText('');
    setEditedText('');
    setStatusMessage(null);

    if (!token) return;
    const info = classifyMimeType(file.mimeType);
    if (!info.isPreviewableText) return;

    setLoadingPreview(true);
    try {
      const text = await readDriveFileContent(token, file);
      setPreviewText(text);
      setEditedText(text);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newFolderName.trim() || creating) return;
    setCreating(true);
    setErrorMessage(null);
    try {
      const created = await createDriveFolder(token, newFolderName);
      setNewFolderName('');
      setShowCreateForm('none');
      setStatusMessage(`フォルダ「${created.name}」を Google Drive に作成しました。`);
      await fetchFiles();
    } catch (err) {
      handleAuthError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newFileName.trim() || creating) return;
    setCreating(true);
    setErrorMessage(null);
    try {
      const created = await createDriveTextFile(
        token,
        newFileName,
        newFileContent,
        newFileName.endsWith('.json') ? 'application/json' : 'text/markdown'
      );
      setNewFileName('');
      setNewFileContent('');
      setShowCreateForm('none');
      setStatusMessage(`文書「${created.name}」を Google Drive に保存しました。`);
      await fetchFiles();
      setSelectedFile(created);
      setRenameDraft(created.name);
      setPreviewText(newFileContent);
      setEditedText(newFileContent);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleExecuteConfirmedAction = async () => {
    if (!token || !confirmSpec) return;
    setConfirmBusy(true);
    setErrorMessage(null);

    try {
      const { actionType, targetFile, nextName, nextContent } = confirmSpec;
      if (actionType === 'rename' && nextName) {
        const updated = await renameDriveFile(token, targetFile.id, nextName);
        setSelectedFile(updated);
        setRenameDraft(updated.name);
        setStatusMessage(`ファイル名を「${updated.name}」へ変更しました。`);
      } else if (actionType === 'update' && nextContent !== undefined) {
        const updated = await updateDriveFileContent(
          token,
          targetFile.id,
          nextContent,
          targetFile.mimeType || 'text/markdown'
        );
        setSelectedFile(updated);
        setPreviewText(nextContent);
        setStatusMessage(`「${updated.name}」の内容を上書き保存しました。`);
      } else if (actionType === 'trash') {
        await trashDriveFile(token, targetFile.id);
        if (selectedFile?.id === targetFile.id) {
          setSelectedFile(null);
          setPreviewText('');
        }
        setStatusMessage(`「${targetFile.name}」をゴミ箱へ移動しました。`);
      } else if (actionType === 'delete') {
        await deleteDriveFile(token, targetFile.id);
        if (selectedFile?.id === targetFile.id) {
          setSelectedFile(null);
          setPreviewText('');
        }
        setStatusMessage(`「${targetFile.name}」を Google Drive から完全に削除しました。`);
      }
      setConfirmSpec(null);
      await fetchFiles();
    } catch (err) {
      handleAuthError(err);
      setConfirmSpec(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const needsAuth = !user || !token;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold tracking-wider">
            <HardDrive className="w-3.5 h-3.5" />
            Muse, 保管・版管理連携（Google Drive API）
          </div>
          <h3 className="text-2xl font-bold font-display text-slate-950">
            Google Drive オフィス保管・文書連携ハブ
          </h3>
          <p className="text-sm text-slate-900 max-w-2xl leading-relaxed">
            ユーザーの許可のもと Google Drive に接続し、ASSIE Office の調査資料（Jenny）、社内文書（Chloe）、証憑メモ（Ashi-ne,）の閲覧・検索・作成・更新・整理を安全に実行できます。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {needsAuth ? (
            <span className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
              未接続（サインインが必要です）
            </span>
          ) : (
            <div className="flex items-center gap-3 bg-slate-50 px-4 py-2.5 rounded-2xl border border-slate-200">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Google User'}
                  className="w-8 h-8 rounded-full border border-slate-300"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="text-left">
                <div className="text-xs font-bold text-slate-950">
                  {user.displayName || 'Google ユーザー'}
                </div>
                <div className="text-[11px] text-slate-600">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-2 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                切断
              </button>
            </div>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {needsAuth ? (
        /* Unauthenticated Landing Card */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <HardDrive className="w-8 h-8" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h4 className="text-xl font-bold font-display text-slate-950">
              Google Drive と連携してオフィス文書を管理
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed">
              Google アカウントでサインインすると、許可された範囲内で Google Drive 内のファイル一覧表示、プレビュー、新規フォルダ・ドキュメントの作成、およびアクティビティ確認が行えます。ファイルの変更・削除前には必ず確認ダイアログが表示されます。
            </p>
          </div>
          <div className="flex justify-center">
            <GoogleSignInButton
              onClick={handleLogin}
              disabled={isLoggingIn}
              label={isLoggingIn ? '認証処理中...' : 'Sign in with Google'}
            />
          </div>
        </div>
      ) : (
        /* Authenticated Drive Workspace */
        <div className="space-y-6">
          {/* Sub-navigation & Actions */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('files')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  subTab === 'files'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                ファイル一覧
              </button>
              <button
                type="button"
                onClick={() => setSubTab('activity')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  subTab === 'activity'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                アクティビティ履歴
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setShowCreateForm(showCreateForm === 'folder' ? 'none' : 'folder')
                }
                className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1.5"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                新規フォルダ
              </button>
              <button
                type="button"
                onClick={() =>
                  setShowCreateForm(showCreateForm === 'file' ? 'none' : 'file')
                }
                className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center gap-1.5"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                オフィス文書を作成
              </button>
              <button
                type="button"
                onClick={subTab === 'files' ? fetchFiles : fetchActivity}
                disabled={loadingFiles || loadingActivity}
                className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-900 text-xs font-semibold hover:bg-slate-200 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    loadingFiles || loadingActivity ? 'animate-spin' : ''
                  }`}
                />
                更新
              </button>
            </div>
          </div>

          {/* Create Folder Form */}
          {showCreateForm === 'folder' && (
            <form
              onSubmit={handleCreateFolder}
              className="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
            >
              <div className="flex-1">
                <label
                  htmlFor="drive-new-folder"
                  className="block text-xs font-bold text-slate-900 mb-1.5"
                >
                  新しいフォルダ名
                </label>
                <input
                  id="drive-new-folder"
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="例：ASSIE_2026-12_監査証憑"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm('none')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-900 text-xs font-semibold"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={creating || !newFolderName.trim()}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  フォルダを作成
                </button>
              </div>
            </form>
          )}

          {/* Create Text / Markdown Document Form */}
          {showCreateForm === 'file' && (
            <form
              onSubmit={handleCreateFile}
              className="bg-white p-6 rounded-2xl border border-indigo-200 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-950">
                  新規ドキュメントを Google Drive に作成
                </h4>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-600">
                    テンプレート：
                  </span>
                  {OFFICE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setNewFileName(tpl.fileName);
                        setNewFileContent(tpl.content);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 text-[11px] font-semibold hover:bg-indigo-100"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="drive-new-filename"
                  className="block text-xs font-bold text-slate-900 mb-1.5"
                >
                  ファイル名
                </label>
                <input
                  id="drive-new-filename"
                  type="text"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="例：ASSIE_運用メモ.md"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="drive-new-filecontent"
                  className="block text-xs font-bold text-slate-900 mb-1.5"
                >
                  本文（Markdown / テキスト）
                </label>
                <textarea
                  id="drive-new-filecontent"
                  rows={6}
                  value={newFileContent}
                  onChange={(e) => setNewFileContent(e.target.value)}
                  placeholder="ドキュメントの内容を入力してください..."
                  className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm('none')}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-900 text-xs font-semibold"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={creating || !newFileName.trim()}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Drive に保存
                </button>
              </div>
            </form>
          )}

          {subTab === 'files' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Search, Filter & File List */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      aria-label="Google Drive ファイルを検索"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') fetchFiles();
                      }}
                      placeholder="ファイル名で検索..."
                      className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={fetchFiles}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0"
                  >
                    検索
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {([
                    { id: 'all', label: 'すべて' },
                    { id: 'folder', label: 'フォルダ' },
                    { id: 'document', label: 'ドキュメント' },
                    { id: 'spreadsheet', label: 'スプレッドシート' },
                    { id: 'other', label: 'その他' },
                  ] as const).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                        categoryFilter === cat.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {loadingFiles ? (
                  <div className="py-16 text-center text-slate-700 text-sm flex flex-col items-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                    <span>Google Drive からファイルを取得しています...</span>
                  </div>
                ) : files.length === 0 ? (
                  <div className="py-16 text-center text-slate-700 text-sm bg-slate-50 rounded-xl border border-slate-200/80">
                    該当するファイルが見つかりませんでした。
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto pr-1">
                    {files.map((file) => {
                      const info = classifyMimeType(file.mimeType);
                      const isSelected = selectedFile?.id === file.id;
                      const isFolder = file.mimeType === MIME_FOLDER;
                      return (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => handleSelectFile(file)}
                          className={`w-full text-left p-3.5 rounded-xl transition-colors flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-indigo-50 border border-indigo-200'
                              : 'hover:bg-slate-50 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                isFolder
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {isFolder ? (
                                <Folder className="w-4 h-4" />
                              ) : (
                                <FileText className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-950 truncate">
                                {file.name}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-slate-600">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-semibold ${info.badgeClass}`}
                                >
                                  {info.label}
                                </span>
                                <span>{formatDriveDate(file.modifiedTime)}</span>
                                <span>{formatDriveFileSize(file.size)}</span>
                              </div>
                            </div>
                          </div>
                          <Eye className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Inspector, Preview & Safe Mutating Actions */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
                {!selectedFile ? (
                  <div className="py-20 text-center space-y-2 text-slate-700">
                    <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                    <div className="text-sm font-bold text-slate-900">
                      ファイルを選択してください
                    </div>
                    <p className="text-xs text-slate-600">
                      詳細の確認、テキストのプレビュー・編集、名前変更、ゴミ箱への移動などが行えます。
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                      <div className="min-w-0">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold mb-1 ${
                            classifyMimeType(selectedFile.mimeType).badgeClass
                          }`}
                        >
                          {classifyMimeType(selectedFile.mimeType).label}
                        </span>
                        <h4 className="text-base font-bold text-slate-950 break-all">
                          {selectedFile.name}
                        </h4>
                        <div className="text-xs text-slate-600 mt-1 flex items-center gap-3">
                          <span>更新：{formatDriveDate(selectedFile.modifiedTime)}</span>
                          <span>サイズ：{formatDriveFileSize(selectedFile.size)}</span>
                        </div>
                      </div>
                      {selectedFile.webViewLink && (
                        <a
                          href={selectedFile.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-900 text-xs font-semibold hover:bg-slate-200 inline-flex items-center gap-1 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Drive で開く
                        </a>
                      )}
                    </div>

                    {/* Rename with confirmation */}
                    <div className="space-y-2">
                      <label
                        htmlFor="drive-rename-input"
                        className="block text-xs font-bold text-slate-900"
                      >
                        ファイル名の変更（確認ダイアログ必須）
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="drive-rename-input"
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <button
                          type="button"
                          disabled={
                            !renameDraft.trim() ||
                            renameDraft.trim() === selectedFile.name
                          }
                          onClick={() =>
                            setConfirmSpec(
                              buildConfirmationSpec('rename', selectedFile, {
                                nextName: renameDraft.trim(),
                              })
                            )
                          }
                          className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1 shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          変更
                        </button>
                      </div>
                    </div>

                    {/* Preview / Edit */}
                    {classifyMimeType(selectedFile.mimeType).isPreviewableText && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            内容プレビュー
                            {isPlainEditableFile(selectedFile.mimeType)
                              ? '・編集'
                              : '（閲覧専用エクスポート）'}
                          </span>
                          {isPlainEditableFile(selectedFile.mimeType) &&
                            editedText !== previewText && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmSpec(
                                    buildConfirmationSpec('update', selectedFile, {
                                      nextContent: editedText,
                                    })
                                  )
                                }
                                className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center gap-1"
                              >
                                <Save className="w-3.5 h-3.5" />
                                上書き保存
                              </button>
                            )}
                        </div>
                        {loadingPreview ? (
                          <div className="p-6 text-center text-xs text-slate-600 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                            読み込み中...
                          </div>
                        ) : isPlainEditableFile(selectedFile.mimeType) ? (
                          <textarea
                            rows={10}
                            aria-label="ファイル内容の編集"
                            value={editedText}
                            onChange={(e) => setEditedText(e.target.value)}
                            className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                          />
                        ) : (
                          <pre className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 whitespace-pre-wrap max-h-64 overflow-y-auto">
                            {previewText || '（内容が空です）'}
                          </pre>
                        )}
                      </div>
                    )}

                    {/* Destructive Actions (Trash / Permanent Delete) */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmSpec(buildConfirmationSpec('trash', selectedFile))
                        }
                        className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        ゴミ箱へ移動
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmSpec(buildConfirmationSpec('delete', selectedFile))
                        }
                        className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        完全削除
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Drive Activity Feed */
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h4 className="text-base font-bold text-slate-950">
                    Google Drive 最近のアクティビティ
                  </h4>
                  <p className="text-xs text-slate-600">
                    ファイルの編集・作成・移動・権限変更などの操作履歴を表示します。
                  </p>
                </div>
              </div>
              {loadingActivity ? (
                <div className="py-12 text-center text-sm text-slate-700 flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                  アクティビティを読み込み中...
                </div>
              ) : activities.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-700 bg-slate-50 rounded-xl border border-slate-200/80">
                  表示可能なアクティビティ履歴がありません。
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activities.map((act, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-950 mr-2">
                            {act.actionSummary}
                          </span>
                          <span className="text-xs text-slate-800 truncate">
                            {act.targetName}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-600 shrink-0">
                        {formatDriveDate(act.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mandatory User Confirmation Modal for Mutations/Deletions */}
      <DriveConfirmModal
        spec={confirmSpec}
        busy={confirmBusy}
        onConfirm={handleExecuteConfirmedAction}
        onCancel={() => setConfirmSpec(null)}
      />
    </div>
  );
};
