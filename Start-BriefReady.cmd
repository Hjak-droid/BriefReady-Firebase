@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 with npm and reopen this launcher.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\next.cmd" (
  call npm ci
  if errorlevel 1 goto failed
)
echo Open the Local URL printed below. Press Ctrl+C to stop.
call npm run dev
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. Review the npm error above.
pause
exit /b 1
