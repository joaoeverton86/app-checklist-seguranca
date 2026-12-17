#requires -Version 5
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'docker-ssh-common.ps1')

$baseImage = Get-OrcaVmValue -EnvName 'ORCA_DOCKER_BASE_IMAGE' -StateKey 'baseImage' -Fallback 'app-checklist-seguranca-orca-base:latest'
$repoUrl = Get-OrcaVmValue -EnvName 'ORCA_REPO_URL' -StateKey 'repoUrl' -Fallback 'https://github.com/joaoeverton86/app-checklist-seguranca.git'
$repoRef = Get-OrcaVmValue -EnvName 'ORCA_REPO_REF' -StateKey 'repoRef' -Fallback 'main'
$projectRoot = Get-OrcaVmValue -EnvName 'ORCA_REMOTE_PROJECT_ROOT' -StateKey 'projectRoot' -Fallback '/home/orca/workspace'
$sshUser = Get-OrcaVmValue -EnvName 'ORCA_SSH_USERNAME' -StateKey 'sshUsername' -Fallback 'orca'

[Console]::Error.WriteLine("[orca-vm] Building base Docker image: $baseImage")
$rc = Invoke-NativeLogged -Command 'docker' -Arguments @('build', '-t', $baseImage, '-f', (Join-Path $PSScriptRoot 'Dockerfile'), $PSScriptRoot)
if ($rc -ne 0) {
    throw "docker build failed with exit code $rc"
}

$state = Save-OrcaVmState -Updates @{
    baseImage    = $baseImage
    snapshotId   = $baseImage
    sshUsername  = $sshUser
    projectRoot  = $projectRoot
    repoUrl      = $repoUrl
    repoRef      = $repoRef
}

($state | ConvertTo-Json -Compress -Depth 6)
