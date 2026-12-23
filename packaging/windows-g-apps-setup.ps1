# Office Org Chart v0.1.0.0 — Windows G:\APPs\tools Setup & Launcher
$ErrorActionPreference = 'Stop'

$TargetRoot = 'G:\APPs\tools'
$AppUrl = 'https://ais-pre-2tfwwti6mn666cbruj5ch7-359012237906.asia-east1.run.app'

if (-not (Test-Path -LiteralPath 'G:\')) {
    Write-Warning 'G:\ ドライブが見つかりません。接続を確認してから再実行してください。'
    exit 1
}

New-Item -ItemType Directory -Path $TargetRoot -Force | Out-Null

$CmdPath = Join-Path $TargetRoot 'Office-Org-Chart-v0.1.0.0.cmd'
$CmdContent = @"
@echo off
setlocal
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%EDGE%" (
  start "" "%EDGE%" --app="$AppUrl"
) else if exist "%CHROME%" (
  start "" "%CHROME%" --app="$AppUrl"
) else (
  start "" "$AppUrl"
)
endlocal
"@

Set-Content -Path $CmdPath -Value $CmdContent -Encoding ASCII

$WshShell = New-Object -ComObject WScript.Shell
$DesktopShortcut = $WshShell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Org Chart (v0.1.0.0).lnk'))
$DesktopShortcut.TargetPath = $CmdPath
$DesktopShortcut.WorkingDirectory = $TargetRoot
$DesktopShortcut.Description = 'Office Org Chart v0.1.0.0'
$DesktopShortcut.Save()

Write-Host "セットアップ完了: $TargetRoot" -ForegroundColor Green
Start-Process -FilePath $CmdPath
