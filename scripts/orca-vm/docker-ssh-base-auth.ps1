#requires -Version 5
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'docker-ssh-common.ps1')

$sourceImage = Get-OrcaVmValue -EnvName 'ORCA_DOCKER_BASE_IMAGE' -StateKey 'baseImage' -Fallback 'app-checklist-seguranca-orca-base:latest'
$authImage = Get-OrcaVmValue -EnvName 'ORCA_DOCKER_AUTH_IMAGE' -StateKey 'authImage' -Fallback 'app-checklist-seguranca-orca-auth:latest'
$containerName = 'orca-app-checklist-seguranca-auth'

$imgCheck = Invoke-NativeCapture -Command 'docker' -Arguments @('image', 'inspect', $sourceImage)
if ($imgCheck.ExitCode -ne 0) {
    throw "Base image '$sourceImage' not found. Run docker-ssh-base-image.cmd first."
}

$null = Invoke-NativeCapture -Command 'docker' -Arguments @('rm', '-f', $containerName)

$pubkey = Ensure-OrcaSshKeypair
[Console]::Error.WriteLine("[orca-vm] Starting temporary auth container '$containerName' from '$sourceImage'...")
$rc = Invoke-NativeLogged -Command 'docker' -Arguments @('run', '-d', '--name', $containerName, '-p', '127.0.0.1::22', '-e', "ORCA_SSH_PUBLIC_KEY=$pubkey", $sourceImage)
if ($rc -ne 0) {
    throw "Failed to start auth container $containerName"
}

try {
    $null = Wait-OrcaContainerSshReady -ContainerName $containerName -TimeoutSeconds 30

    # Check if already authenticated (e.g. if re-running); otherwise ask user to run interactive login
    $rc = Invoke-NativeLogged -Command 'docker' -Arguments @('exec', '-u', 'orca', $containerName, 'codex', 'login', 'status')
    if ($rc -ne 0) {
        Write-Host "" -ForegroundColor Yellow
        Write-Host "ACTION REQUIRED: Authenticate Codex inside the container using device auth:" -ForegroundColor Yellow
        Write-Host "  docker exec -it -u orca $containerName codex login --device-auth" -ForegroundColor Green
        Write-Host "Press ENTER here AFTER 'codex login --device-auth' completes..." -ForegroundColor Yellow
        $null = Read-Host
    }

    $rc = Invoke-NativeLogged -Command 'docker' -Arguments @('exec', '-u', 'orca', $containerName, 'codex', 'login', 'status')
    if ($rc -ne 0) {
        throw "Codex login verification failed inside $containerName (codex login status exited $rc). Refusing to commit unauthenticated image."
    }

    # Clean per-container SSH host keys and runtime env before committing
    $rc = Invoke-NativeLogged -Command 'docker' -Arguments @('exec', $containerName, 'bash', '-lc', 'rm -f /etc/ssh/ssh_host_* /home/orca/.ssh/authorized_keys /home/orca/.ssh/environment')
    if ($rc -ne 0) {
        throw "Failed to clean ephemeral SSH state inside $containerName"
    }

    [Console]::Error.WriteLine("[orca-vm] Committing authenticated image '$authImage'...")
    $rc = Invoke-NativeLogged -Command 'docker' -Arguments @('commit', '--change', 'ENTRYPOINT [\"/usr/local/bin/orca-docker-ssh-entrypoint\"]', $containerName, $authImage)
    if ($rc -ne 0) {
        throw "docker commit failed with exit code $rc"
    }
}
finally {
    $null = Invoke-NativeCapture -Command 'docker' -Arguments @('rm', '-f', $containerName)
}

$state = Save-OrcaVmState -Updates @{
    snapshotId           = $authImage
    authSourceSnapshotId = $sourceImage
}

($state | ConvertTo-Json -Compress -Depth 6)
