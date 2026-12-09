@echo off
setlocal
cd /d "%~dp0.."
node scripts\backup-db.mjs %*
exit /b %ERRORLEVEL%
