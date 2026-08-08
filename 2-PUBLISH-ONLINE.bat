@echo off
title Step 2 of 2  -  Put the software online
color 0A
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0publish-online.ps1"
if %errorlevel% neq 0 pause
