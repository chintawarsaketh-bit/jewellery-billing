@echo off
title Step 1 of 2  -  Log in to GitHub
color 0B
cd /d "%~dp0"

set "GH=%ProgramFiles%\GitHub CLI\gh.exe"

echo.
echo   ============================================================
echo      STEP 1 of 2   -   Log in to your GitHub account
echo   ============================================================
echo.

if not exist "%GH%" (
  echo   GitHub CLI is not installed on this PC.
  echo.
  echo   Install it by running this line in PowerShell:
  echo       winget install --id GitHub.cli -e
  echo.
  pause
  exit /b 1
)

"%GH%" auth status >nul 2>&1
if %errorlevel%==0 (
  echo   You are ALREADY logged in to GitHub. Nothing to do here.
  echo.
  echo   Go ahead and double-click:   2-PUBLISH-ONLINE.bat
  echo.
  pause
  exit /b 0
)

echo   What is about to happen:
echo.
echo     1. This window will show a code, like   A1B2-C3D4
echo     2. Your web browser will open by itself
echo     3. Type or paste that code into the browser
echo     4. Click the green  Authorize  button
echo     5. Come back to this window - it will say  Logged in as ...
echo.
echo   You only ever do this once on this PC.
echo.
echo   ------------------------------------------------------------
pause
echo.

"%GH%" auth login --hostname github.com --git-protocol https --web

if %errorlevel% neq 0 (
  echo.
  echo   ------------------------------------------------------------
  echo   Login did not finish. No harm done - just run this file again.
  echo.
  pause
  exit /b 1
)

"%GH%" auth setup-git >nul 2>&1

echo.
echo   ------------------------------------------------------------
echo   DONE. You are logged in.
echo.
echo   Now double-click:   2-PUBLISH-ONLINE.bat
echo   ------------------------------------------------------------
echo.
pause
