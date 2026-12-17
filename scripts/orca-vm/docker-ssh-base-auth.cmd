@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0docker-ssh-base-auth.ps1" %*
exit /b %ERRORLEVEL%
