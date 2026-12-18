@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0docker-ssh-create.ps1" %*
exit /b %ERRORLEVEL%
