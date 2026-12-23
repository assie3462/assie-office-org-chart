@echo off
setlocal
title Office Org Chart (v0.1.0.0)
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%EDGE%" (
  start "" "%EDGE%" --app="https://ais-pre-2tfwwti6mn666cbruj5ch7-359012237906.asia-east1.run.app"
) else if exist "%CHROME%" (
  start "" "%CHROME%" --app="https://ais-pre-2tfwwti6mn666cbruj5ch7-359012237906.asia-east1.run.app"
) else (
  start "" "https://ais-pre-2tfwwti6mn666cbruj5ch7-359012237906.asia-east1.run.app"
)
endlocal