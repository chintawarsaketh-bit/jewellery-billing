@echo off
title Jewellery Billing - local server
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0start-server.ps1"
echo.
echo Server stopped.
pause
