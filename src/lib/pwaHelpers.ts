export interface PWAEnvironment {
  isStandalone: boolean;
  isIOS: boolean;
  hasInstallPrompt: boolean;
}

export type InstallMode = 'installed' | 'native-prompt' | 'ios-guide' | 'browser-guide';

export type PlatformTargetId = 'windows' | 'macos' | 'linux' | 'android' | 'ios';

export interface PlatformDistributionSpec {
  id: PlatformTargetId;
  label: string;
  version: string;
  targetPathOrStore: string;
  pwaMethod: string;
  nativeBuildCommand: string;
}

export const APP_VERSION = 'v0.1.0.0';
export const WINDOWS_INSTALL_DIR = 'G:\\APPs\\tools';

export const PLATFORM_SPECS: PlatformDistributionSpec[] = [
  {
    id: 'windows',
    label: 'Windows',
    version: APP_VERSION,
    targetPathOrStore: WINDOWS_INSTALL_DIR,
    pwaMethod: 'Edge / Chrome の「アプリをインストール」または下の G:\\APPs\\tools セットアップスクリプトでアプリ起動',
    nativeBuildCommand: 'npx electron-builder --config packaging/electron-builder.json --win',
  },
  {
    id: 'macos',
    label: 'macOS',
    version: APP_VERSION,
    targetPathOrStore: '/Applications/Office Org Chart.app (.dmg)',
    pwaMethod: 'Safari「Dockに追加」または Chrome「Office Org Chart をインストール」',
    nativeBuildCommand: 'npx electron-builder --config packaging/electron-builder.json --mac',
  },
  {
    id: 'linux',
    label: 'Linux',
    version: APP_VERSION,
    targetPathOrStore: '~/Applications/Office-Org-Chart-v0.1.0.0.AppImage',
    pwaMethod: 'Chrome / Edge のアドレスバー右端アイコンからインストール',
    nativeBuildCommand: 'npx electron-builder --config packaging/electron-builder.json --linux',
  },
  {
    id: 'android',
    label: 'Android',
    version: APP_VERSION,
    targetPathOrStore: 'ホーム画面 PWA / Capacitor APK',
    pwaMethod: 'Chrome メニュー →「アプリをインストール」',
    nativeBuildCommand: 'npx cap sync android && npx cap open android',
  },
  {
    id: 'ios',
    label: 'iOS / iPadOS',
    version: APP_VERSION,
    targetPathOrStore: 'ホーム画面 PWA / Xcode IPA',
    pwaMethod: 'Safari 共有ボタン →「ホーム画面に追加」',
    nativeBuildCommand: 'npx cap sync ios && npx cap open ios',
  },
];

export function detectIsIOSUserAgent(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent);
}

export function resolveInstallMode(env: PWAEnvironment): InstallMode {
  if (env.isStandalone) return 'installed';
  if (env.hasInstallPrompt) return 'native-prompt';
  if (env.isIOS) return 'ios-guide';
  return 'browser-guide';
}

export function validateShortName(shortName: string): boolean {
  return shortName.trim().length > 0 && shortName.length <= 12;
}

export interface PWAInstallGuidance {
  mode: 'native-prompt' | 'open-in-tab' | 'ios-safari' | 'browser-menu';
  title: string;
  description: string;
  showPopoutLink: boolean;
}

export function getPWAInstallGuidance(params: {
  isInstallable: boolean;
  isIOS: boolean;
  isEmbedded: boolean;
}): PWAInstallGuidance {
  if (params.isInstallable) {
    return {
      mode: 'native-prompt',
      title: 'このブラウザから即座にスタンドアロンアプリ化できます',
      description: 'PWA としてホーム画面・デスクトップへ追加します。',
      showPopoutLink: false,
    };
  }
  if (params.isEmbedded) {
    return {
      mode: 'open-in-tab',
      title: 'プレビュー枠内ではブラウザ直接インストールが制限されています',
      description:
        '「別タブで開く」から直接開くと PWA インストールと G:\\APPs\\tools フォルダ選択保存が使えます。この画面から .cmd / .ps1 を保存することも可能です。',
      showPopoutLink: true,
    };
  }
  if (params.isIOS) {
    return {
      mode: 'ios-safari',
      title: 'Safari の共有メニューからホーム画面に追加できます',
      description: 'Safari 下部/上部の共有アイコン →「ホーム画面に追加」を選択してください。',
      showPopoutLink: false,
    };
  }
  return {
    mode: 'browser-menu',
    title: 'ブラウザのメニューから「アプリをインストール」を選択できます',
    description:
      'Chrome / Edge のアドレスバー右端アイコン、または設定メニューの「Office Org Chart をインストール」からスタンドアロン化できます。',
    showPopoutLink: false,
  };
}

export function buildWindowsCmdLauncher(appUrl: string): string {
  const safeUrl = appUrl.replace(/["^&|<>]/g, '');
  return [
    '@echo off',
    'setlocal',
    'title Office Org Chart (v0.1.0.0)',
    'set "EDGE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not exist "%EDGE%" set "EDGE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'set "CHROME=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if exist "%EDGE%" (',
    `  start "" "%EDGE%" --app="${safeUrl}"`,
    ') else if exist "%CHROME%" (',
    `  start "" "%CHROME%" --app="${safeUrl}"`,
    ') else (',
    `  start "" "${safeUrl}"`,
    ')',
    'endlocal',
  ].join('\r\n');
}

export interface LocalSaveFile {
  filename: string;
  content: string;
}

export function buildWindowsGAppsBundleFiles(
  appUrl: string,
  installDir = WINDOWS_INSTALL_DIR
): LocalSaveFile[] {
  return [
    {
      filename: 'Office-Org-Chart-v0.1.0.0.cmd',
      content: buildWindowsCmdLauncher(appUrl),
    },
    {
      filename: `setup-G-APPs-tools-${APP_VERSION}.ps1`,
      content: buildWindowsGAppsScript(appUrl, installDir),
    },
    {
      filename: 'README-G-APPs-tools.txt',
      content: [
        `Office Org Chart (${APP_VERSION}) — ［ assie, Productions - Fukuoka . ］`,
        `配置推奨先: ${installDir}`,
        `アプリURL: ${appUrl}`,
        '',
        '【起動方法】',
        '1. Office-Org-Chart-v0.1.0.0.cmd をダブルクリックすると専用アプリウィンドウで起動します。',
        '2. デスクトップショートカットも作成する場合は setup-G-APPs-tools-v0.1.0.0.ps1 を PowerShell で実行してください。',
        '3. 完全オフラインのネイティブ .exe を作成する場合は、ソース一式で以下を実行してください:',
        '   npx electron-builder --config packaging/electron-builder.json --win',
      ].join('\r\n'),
    },
  ];
}

export function buildElectronBuilderJson(): string {
  return JSON.stringify(
    {
      appId: 'website.fukuoka.assie.office',
      productName: 'Office Org Chart',
      buildVersion: '0.1.0.0',
      directories: {
        output: 'release/v0.1.0.0',
      },
      files: ['dist/**/*', 'packaging/electron-main.cjs', 'public/pwa-512x512.png'],
      win: {
        target: [
          { target: 'portable', arch: ['x64'] },
          { target: 'nsis', arch: ['x64'] },
        ],
        artifactName: 'Office-Org-Chart-v0.1.0.0-win-${arch}.${ext}',
      },
      mac: {
        target: ['dmg', 'zip'],
        category: 'public.app-category.business',
        artifactName: 'Office-Org-Chart-v0.1.0.0-mac-${arch}.${ext}',
      },
      linux: {
        target: ['AppImage', 'deb'],
        category: 'Office',
        artifactName: 'Office-Org-Chart-v0.1.0.0-linux-${arch}.${ext}',
      },
    },
    null,
    2
  );
}

export function buildElectronMainCjs(appUrl: string): string {
  const safeUrl = appUrl.replace(/'/g, "\\'");
  return [
    "const { app, BrowserWindow, shell } = require('electron');",
    "const path = require('path');",
    '',
    `const APP_URL = process.env.ASSIE_APP_URL || '${safeUrl}';`,
    '',
    'function createMainWindow() {',
    '  const win = new BrowserWindow({',
    '    width: 1440,',
    '    height: 900,',
    '    minWidth: 960,',
    '    minHeight: 680,',
    "    title: 'Office Org Chart (v0.1.0.0)',",
    "    backgroundColor: '#0f172a',",
    '    autoHideMenuBar: true,',
    '    webPreferences: {',
    '      contextIsolation: true,',
    '      nodeIntegration: false,',
    '    },',
    '  });',
    '',
    "  if (process.env.ASSIE_LOCAL_DIST === '1') {",
    "    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));",
    '  } else {',
    '    win.loadURL(APP_URL);',
    '  }',
    '',
    '  win.webContents.setWindowOpenHandler(({ url }) => {',
    '    try {',
    '      const parsed = new URL(url);',
    "      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {",
    '        shell.openExternal(parsed.toString());',
    '      }',
    '    } catch {',
    '      // ignore invalid URLs',
    '    }',
    "    return { action: 'deny' };",
    '  });',
    '}',
    '',
    'app.whenReady().then(() => {',
    '  createMainWindow();',
    "  app.on('activate', () => {",
    '    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();',
    '  });',
    '});',
    '',
    "app.on('window-all-closed', () => {",
    "  if (process.platform !== 'darwin') app.quit();",
    '});',
  ].join('\n');
}

export function buildCapacitorConfigJson(): string {
  return JSON.stringify(
    {
      appId: 'website.fukuoka.assie.office',
      appName: 'Office Org Chart',
      webDir: 'dist',
      server: {
        androidScheme: 'https',
        iosScheme: 'https',
      },
    },
    null,
    2
  );
}

export function buildPackagingConfigFiles(appUrl: string): LocalSaveFile[] {
  return [
    {
      filename: 'electron-builder.json',
      content: buildElectronBuilderJson(),
    },
    {
      filename: 'electron-main.cjs',
      content: buildElectronMainCjs(appUrl),
    },
    {
      filename: 'capacitor.config.json',
      content: buildCapacitorConfigJson(),
    },
  ];
}

export function buildWindowsGAppsScript(appUrl: string, installDir = WINDOWS_INSTALL_DIR): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeDir = installDir.replace(/'/g, "''");
  return [
    '# Office Org Chart v0.1.0.0 - Windows G:\\APPs\\tools Setup',
    "$ErrorActionPreference = 'Stop'",
    `$TargetRoot = '${safeDir}'`,
    `$AppUrl = '${safeUrl}'`,
    "New-Item -ItemType Directory -Path $TargetRoot -Force | Out-Null",
    "$CmdPath = Join-Path $TargetRoot 'Office-Org-Chart-v0.1.0.0.cmd'",
    '$CmdContent = @"',
    '@echo off',
    'setlocal',
    'set "EDGE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not exist "%EDGE%" set "EDGE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'set "CHROME=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if exist "%EDGE%" (',
    '  start "" "%EDGE%" --app="%~1"',
    ') else if exist "%CHROME%" (',
    '  start "" "%CHROME%" --app="%~1"',
    ') else (',
    '  start "" "%~1"',
    ')',
    'endlocal',
    '"@',
    `Set-Content -Path $CmdPath -Value ($CmdContent.Replace('%~1', $AppUrl)) -Encoding ASCII`,
    '$WshShell = New-Object -ComObject WScript.Shell',
    "$Shortcut = $WshShell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Org Chart (v0.1.0.0).lnk'))",
    '$Shortcut.TargetPath = $CmdPath',
    '$Shortcut.WorkingDirectory = $TargetRoot',
    '$Shortcut.Save()',
    'Start-Process -FilePath $CmdPath',
  ].join('\r\n');
}
