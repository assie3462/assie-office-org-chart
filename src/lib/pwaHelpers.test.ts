import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  buildCapacitorConfigJson,
  buildElectronBuilderJson,
  buildElectronMainCjs,
  buildPackagingConfigFiles,
  buildWindowsCmdLauncher,
  buildWindowsGAppsBundleFiles,
  buildWindowsGAppsScript,
  detectIsIOSUserAgent,
  getPWAInstallGuidance,
  PLATFORM_SPECS,
  resolveInstallMode,
  validateShortName,
  WINDOWS_INSTALL_DIR,
} from './pwaHelpers';

test('detectIsIOSUserAgent recognizes iPhone, iPad, and iPod', () => {
  assert.equal(
    detectIsIOSUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'
    ),
    true
  );
  assert.equal(
    detectIsIOSUserAgent(
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15'
    ),
    true
  );
  assert.equal(
    detectIsIOSUserAgent(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36'
    ),
    false
  );
});

test('resolveInstallMode prioritizes standalone suppression, then native prompt, then iOS, then browser guide', () => {
  assert.equal(
    resolveInstallMode({ isStandalone: true, isIOS: false, hasInstallPrompt: true }),
    'installed'
  );
  assert.equal(
    resolveInstallMode({ isStandalone: false, isIOS: false, hasInstallPrompt: true }),
    'native-prompt'
  );
  assert.equal(
    resolveInstallMode({ isStandalone: false, isIOS: true, hasInstallPrompt: false }),
    'ios-guide'
  );
  assert.equal(
    resolveInstallMode({ isStandalone: false, isIOS: false, hasInstallPrompt: false }),
    'browser-guide'
  );
});

test('getPWAInstallGuidance surfaces pop-out tab link when embedded and fallback guides otherwise', () => {
  const native = getPWAInstallGuidance({ isInstallable: true, isIOS: false, isEmbedded: true });
  assert.equal(native.mode, 'native-prompt');
  assert.equal(native.showPopoutLink, false);

  const embedded = getPWAInstallGuidance({ isInstallable: false, isIOS: false, isEmbedded: true });
  assert.equal(embedded.mode, 'open-in-tab');
  assert.equal(embedded.showPopoutLink, true);

  const ios = getPWAInstallGuidance({ isInstallable: false, isIOS: true, isEmbedded: false });
  assert.equal(ios.mode, 'ios-safari');
  assert.equal(ios.showPopoutLink, false);

  const desktopMenu = getPWAInstallGuidance({ isInstallable: false, isIOS: false, isEmbedded: false });
  assert.equal(desktopMenu.mode, 'browser-menu');
  assert.equal(desktopMenu.showPopoutLink, false);
});

test('validateShortName enforces <= 12 character PWA manifest constraint', () => {
  assert.equal(validateShortName('ASSIE Office'), true);
  assert.equal(validateShortName('123456789012'), true);
  assert.equal(validateShortName('1234567890123'), false);
  assert.equal(validateShortName(''), false);
});

test('PLATFORM_SPECS covers Windows G:\\APPs\\tools, macOS, Linux, Android, and iOS at v0.1.0.0', () => {
  assert.equal(PLATFORM_SPECS.length, 5);
  const win = PLATFORM_SPECS.find((p) => p.id === 'windows');
  const mac = PLATFORM_SPECS.find((p) => p.id === 'macos');
  const linux = PLATFORM_SPECS.find((p) => p.id === 'linux');
  assert.ok(win && mac && linux);
  assert.equal(win.version, APP_VERSION);
  assert.equal(win.targetPathOrStore, WINDOWS_INSTALL_DIR);
  assert.equal(win.targetPathOrStore, 'G:\\APPs\\tools');
  assert.ok(mac.pwaMethod.includes('Office Org Chart'));
  assert.equal(linux.targetPathOrStore, '~/Applications/Office-Org-Chart-v0.1.0.0.AppImage');
  assert.deepEqual(
    PLATFORM_SPECS.map((p) => p.id),
    ['windows', 'macos', 'linux', 'android', 'ios']
  );
});

test('buildWindowsGAppsScript targets G:\\APPs\\tools and escapes URLs', () => {
  const script = buildWindowsGAppsScript('https://www.fukuoka.website/');
  assert.ok(script.includes("$TargetRoot = 'G:\\APPs\\tools'"));
  assert.ok(script.includes('https://www.fukuoka.website/'));
  assert.ok(script.includes('Office-Org-Chart-v0.1.0.0.cmd'));
});

test('buildWindowsCmdLauncher produces CRLF batch launcher and strips unsafe shell chars', () => {
  const cmd = buildWindowsCmdLauncher('https://www.fukuoka.website/"&calc');
  assert.ok(cmd.includes('\r\n'));
  assert.ok(cmd.includes('--app="https://www.fukuoka.website/calc"'));
  assert.ok(!cmd.includes('&calc'));
});

test('buildWindowsGAppsBundleFiles includes cmd, ps1, and readme targeting G:\\APPs\\tools', () => {
  const files = buildWindowsGAppsBundleFiles('https://www.fukuoka.website/');
  assert.deepEqual(
    files.map((f) => f.filename),
    ['Office-Org-Chart-v0.1.0.0.cmd', 'setup-G-APPs-tools-v0.1.0.0.ps1', 'README-G-APPs-tools.txt']
  );
  assert.ok(files[2].content.includes('［ assie, Productions - Fukuoka . ］'));
  assert.ok(files[2].content.includes('G:\\APPs\\tools'));
});

test('packaging config builders produce valid JSON and Electron main entry for v0.1.0.0', () => {
  const eb = JSON.parse(buildElectronBuilderJson());
  assert.equal(eb.productName, 'Office Org Chart');
  assert.equal(eb.buildVersion, '0.1.0.0');
  assert.ok(eb.win && eb.mac && eb.linux);
  assert.ok(eb.win.artifactName.startsWith('Office-Org-Chart-v0.1.0.0-win'));
  assert.ok(eb.mac.artifactName.startsWith('Office-Org-Chart-v0.1.0.0-mac'));
  assert.ok(eb.linux.artifactName.startsWith('Office-Org-Chart-v0.1.0.0-linux'));

  const cap = JSON.parse(buildCapacitorConfigJson());
  assert.equal(cap.appName, 'Office Org Chart');
  assert.equal(cap.webDir, 'dist');

  const mainCjs = buildElectronMainCjs('https://www.fukuoka.website/');
  assert.ok(mainCjs.includes('Office Org Chart (v0.1.0.0)'));
  assert.ok(mainCjs.includes('https://www.fukuoka.website/'));

  const pkgFiles = buildPackagingConfigFiles('https://www.fukuoka.website/');
  assert.deepEqual(
    pkgFiles.map((f) => f.filename),
    ['electron-builder.json', 'electron-main.cjs', 'capacitor.config.json']
  );
});
