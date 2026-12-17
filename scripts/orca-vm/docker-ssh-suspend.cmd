@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0docker-ssh-suspend.ps1" %*
exit /b %ERRORLEVEL%
