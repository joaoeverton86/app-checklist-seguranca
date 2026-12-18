#requires -Version 5
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'docker-ssh-common.ps1')

$snapshotId = Get-OrcaVmValue -EnvName 'ORCA_DOCKER_SNAPSHOT_ID' -StateKey 'snapshotId'
if ([string]::IsNullOrWhiteSpace($snapshotId)) {
    throw "snapshotId is empty in scripts/orca-vm/docker-ssh-state.json. Run docker-ssh-base-image.cmd and docker-ssh-base-auth.cmd first."
}

$imgCheck = Invoke-NativeCapture -Command 'docker' -Arguments @('image', 'inspect', $snapshotId)
if ($imgCheck.ExitCode -ne 0) {
    throw "Docker image '$snapshotId' not found locally. Run docker-ssh-base-image.cmd and docker-ssh-base-auth.cmd first."
}

$sshUser = Get-OrcaVmValue -EnvName 'ORCA_SSH_USERNAME' -StateKey 'sshUsername' -Fallback 'orca'
$projectRoot = Get-OrcaVmValue -EnvName 'ORCA_REMOTE_PROJECT_ROOT' -StateKey 'projectRoot' -Fallback '/home/orca/workspace'
$repoUrl = Get-OrcaVmValue -EnvName 'ORCA_REPO_URL' -StateKey 'repoUrl' -Fallback 'https://github.com/joaoeverton86/app-checklist-seguranca.git'
$repoRef = Get-OrcaVmValue -EnvName 'ORCA_REPO_REF' -StateKey 'repoRef' -Fallback 'main'
$containerName = Get-OrcaContainerName
$pubkey = Ensure-OrcaSshKeypair
$ghToken = Get-OrcaGhToken

$createdNow = $false
$insp = Invoke-NativeCapture -Command 'docker' -Arguments @('inspect', '-f', '{{.State.Running}}', $containerName)
if ($insp.ExitCode -ne 0) {
    $runArgs = @(
        'run', '-d',
        '--name', $containerName,
        '-p', '127.0.0.1::22',
        '-e', "ORCA_SSH_PUBLIC_KEY=$pubkey"
    )
    if (-not [string]::IsNullOrWhiteSpace($ghToken)) {
        $runArgs += @('-e', "GH_TOKEN=$ghToken")
    }
    $runArgs += $snapshotId
    $rc = Invoke-NativeLogged -Command 'docker' -Arguments $runArgs
    if ($rc -ne 0) {
        throw "Failed to start container '$containerName' from '$snapshotId'"
    }
    $createdNow = $true
}
elseif ($insp.Output -ne 'true') {
    $rc = Invoke-NativeLogged -Command 'docker' -Arguments @('start', $containerName)
    if ($rc -ne 0) {
        throw "Failed to start existing container '$containerName'"
    }
}

try {
    $hostKey = Wait-OrcaContainerSshReady -ContainerName $containerName -TimeoutSeconds 30
    $port = Get-OrcaPublishedSshPort -ContainerName $containerName
    Set-OrcaKnownHost -Port $port -HostKey $hostKey

    $syncScript = @'
set -euo pipefail
export GIT_TERMINAL_PROMPT=0
askpass=""
if [ -n "${GH_TOKEN:-}" ]; then
  askpass="$(mktemp)"
  chmod 700 "$askpass"
  cat > "$askpass" <<'EOF'
#!/usr/bin/env bash
case "$1" in
  *Username*) printf '%s\n' 'x-access-token' ;;
  *Password*) printf '%s\n' "$GH_TOKEN" ;;
  *) printf '\n' ;;
esac
EOF
  export GIT_ASKPASS="$askpass"
fi
cleanup() { [ -n "$askpass" ] && rm -f "$askpass"; }
trap cleanup EXIT

if [ ! -d "$ORCA_PROJECT_ROOT/.git" ]; then
  mkdir -p "$(dirname "$ORCA_PROJECT_ROOT")"
  git clone "$ORCA_REPO_URL" "$ORCA_PROJECT_ROOT"
fi
cd "$ORCA_PROJECT_ROOT"
git fetch origin "$ORCA_REPO_REF"
git checkout -B "$ORCA_REPO_REF" FETCH_HEAD
'@ -replace "`r`n", "`n"

    $encodedSync = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($syncScript))
    $rc = Invoke-NativeLogged -Command 'docker' -Arguments @('exec', '-u', $sshUser, '-e', "ORCA_PROJECT_ROOT=$projectRoot", '-e', "ORCA_REPO_URL=$repoUrl", '-e', "ORCA_REPO_REF=$repoRef", $containerName, 'bash', '-lc', "echo '$encodedSync' | base64 -d | bash")
    if ($rc -ne 0) {
        throw "Failed to sync repository inside container '$containerName'"
    }
}
catch {
    if ($createdNow) {
        $null = Invoke-NativeCapture -Command 'docker' -Arguments @('rm', '-f', $containerName)
    }
    throw
}

$result = [ordered]@{
    schemaVersion = 1
    connection    = [ordered]@{
        type        = 'ssh'
        projectRoot = $projectRoot
        target      = [ordered]@{
            label          = $containerName
            host           = '127.0.0.1'
            port           = $port
            username       = $sshUser
            identityFile   = $Script:PrivateKeyPath
            identitiesOnly = $true
        }
    }
    userData      = [ordered]@{
        provider   = 'docker-ssh'
        resourceId = $containerName
        port       = $port
        hostKey    = $hostKey
    }
}

($result | ConvertTo-Json -Compress -Depth 6)
