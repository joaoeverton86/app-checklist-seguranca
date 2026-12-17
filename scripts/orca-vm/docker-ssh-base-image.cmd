@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0docker-ssh-base-image.ps1" %*
exit /b %ERRORLEVEL%
