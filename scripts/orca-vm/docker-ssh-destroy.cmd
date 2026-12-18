@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0docker-ssh-destroy.ps1" %*
exit /b %ERRORLEVEL%
