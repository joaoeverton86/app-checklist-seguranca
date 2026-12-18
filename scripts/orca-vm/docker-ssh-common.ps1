#requires -Version 5
$ErrorActionPreference = 'Stop'

$Script:OrcaVmDir = $PSScriptRoot
$Script:StatePath = Join-Path $Script:OrcaVmDir 'docker-ssh-state.json'
$Script:PrivateKeyPath = Join-Path $Script:OrcaVmDir 'id_ed25519'
$Script:PublicKeyPath = Join-Path $Script:OrcaVmDir 'id_ed25519.pub'
$Script:UserKnownHostsPath = Join-Path (Join-Path $env:USERPROFILE '.ssh') 'known_hosts'

function Invoke-NativeLogged {
    param(
        [Parameter(Mandatory = $true)][string]$Command,
        [string[]]$Arguments = @()
    )
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $Command @Arguments 2>&1 | ForEach-Object {
            [Console]::Error.WriteLine($_.ToString())
        }
        return $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $prev
    }
}

function Invoke-NativeCapture {
    param(
        [Parameter(Mandatory = $true)][string]$Command,
        [string[]]$Arguments = @()
    )
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $out = (& $Command @Arguments 2>$null)
        return [ordered]@{
            ExitCode = $LASTEXITCODE
            Output   = if ($null -eq $out) { '' } else { ($out -join "`n").Trim() }
        }
    }
    finally {
        $ErrorActionPreference = $prev
    }
}

function Read-OrcaVmState {
    if (-not (Test-Path -LiteralPath $Script:StatePath)) {
        return [ordered]@{}
    }
    $raw = Get-Content -LiteralPath $Script:StatePath -Raw -Encoding UTF8
    if ([string]::IsNullOrWhiteSpace($raw)) {
        return [ordered]@{}
    }
    $obj = $raw | ConvertFrom-Json
    $map = [ordered]@{}
    foreach ($prop in $obj.PSObject.Properties) {
        $map[$prop.Name] = $prop.Value
    }
    return $map
}

function Save-OrcaVmState {
    param(
        [Parameter(Mandatory = $true)]
        [hashtable]$Updates
    )
    $state = Read-OrcaVmState
    foreach ($k in $Updates.Keys) {
        $state[$k] = $Updates[$k]
    }
    $json = $state | ConvertTo-Json -Depth 6
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Script:StatePath, $json + "`n", $utf8NoBom)
    return $state
}

function Get-OrcaVmValue {
    param(
        [string]$EnvName,
        [string]$StateKey,
        [string]$Fallback = ''
    )
    if ($EnvName) {
        $envVal = [Environment]::GetEnvironmentVariable($EnvName)
        if (-not [string]::IsNullOrWhiteSpace($envVal)) {
            return $envVal.Trim()
        }
    }
    if ($StateKey) {
        $state = Read-OrcaVmState
        if ($state.Contains($StateKey) -and -not [string]::IsNullOrWhiteSpace([string]$state[$StateKey])) {
            return ([string]$state[$StateKey]).Trim()
        }
    }
    return $Fallback
}

function Get-OrcaGhToken {
    if (-not [string]::IsNullOrWhiteSpace($env:GH_TOKEN)) {
        return $env:GH_TOKEN.Trim()
    }
    if (-not [string]::IsNullOrWhiteSpace($env:GITHUB_TOKEN)) {
        return $env:GITHUB_TOKEN.Trim()
    }
    if (Get-Command gh -ErrorAction SilentlyContinue) {
        $res = Invoke-NativeCapture -Command 'gh' -Arguments @('auth', 'token')
        if ($res.ExitCode -eq 0 -and -not [string]::IsNullOrWhiteSpace($res.Output)) {
            return $res.Output
        }
    }
    return ''
}

function Ensure-OrcaSshKeypair {
    if (-not (Test-Path -LiteralPath $Script:PrivateKeyPath) -or -not (Test-Path -LiteralPath $Script:PublicKeyPath)) {
        if (Test-Path -LiteralPath $Script:PrivateKeyPath) { Remove-Item -LiteralPath $Script:PrivateKeyPath -Force }
        if (Test-Path -LiteralPath $Script:PublicKeyPath) { Remove-Item -LiteralPath $Script:PublicKeyPath -Force }
        $rc = Invoke-NativeLogged -Command 'ssh-keygen' -Arguments @('-t', 'ed25519', '-N', '""', '-C', 'orca-docker-ssh', '-f', $Script:PrivateKeyPath)
        if ($rc -ne 0) {
            throw "ssh-keygen failed with exit code $rc"
        }
    }
    return (Get-Content -LiteralPath $Script:PublicKeyPath -Raw -Encoding UTF8).Trim()
}

function Get-OrcaContainerName {
    param(
        [string]$RecipeId = $env:ORCA_RECIPE_ID,
        [string]$InstanceId = $env:ORCA_VM_INSTANCE_ID
    )
    $r = if ([string]::IsNullOrWhiteSpace($RecipeId)) { 'docker-ssh' } else { $RecipeId }
    $i = if ([string]::IsNullOrWhiteSpace($InstanceId)) { 'manual' } else { $InstanceId }
    $raw = "orca-$r-$i".ToLowerInvariant()
    $sanitized = ($raw -replace '[^a-z0-9_.-]', '-')
    if ($sanitized.Length -gt 63) {
        $sanitized = $sanitized.Substring(0, 63).TrimEnd('-')
    }
    return $sanitized
}

function Get-OrcaPublishedSshPort {
    param([Parameter(Mandatory = $true)][string]$ContainerName)
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $out = (& docker port $ContainerName 22/tcp 2>&1)
        $rc = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $prev
    }
    if ($rc -ne 0) {
        throw "Failed to inspect published SSH port for ${ContainerName}: $out"
    }
    foreach ($line in ($out -split "`r?`n")) {
        if ($line -match ':(\d+)\s*$') {
            return [int]$Matches[1]
        }
    }
    throw "Could not parse published SSH port from: $out"
}

function Wait-OrcaContainerSshReady {
    param(
        [Parameter(Mandatory = $true)][string]$ContainerName,
        [int]$TimeoutSeconds = 30
    )
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $insp = Invoke-NativeCapture -Command 'docker' -Arguments @('inspect', '-f', '{{.State.Running}}', $ContainerName)
        if ($insp.ExitCode -ne 0 -or $insp.Output -ne 'true') {
            $prev = $ErrorActionPreference
            $ErrorActionPreference = 'Continue'
            try { $logs = (& docker logs $ContainerName 2>&1) -join "`n" } finally { $ErrorActionPreference = $prev }
            throw "Container $ContainerName stopped unexpectedly.`n$logs"
        }
        $pubRes = Invoke-NativeCapture -Command 'docker' -Arguments @('exec', $ContainerName, 'cat', '/etc/ssh/ssh_host_ed25519_key.pub')
        if ($pubRes.ExitCode -eq 0 -and -not [string]::IsNullOrWhiteSpace($pubRes.Output)) {
            $parts = $pubRes.Output -split '\s+'
            if ($parts.Count -ge 2) {
                return "$($parts[0]) $($parts[1])"
            }
        }
        Start-Sleep -Milliseconds 400
    }
    throw "Timed out waiting for SSH host key inside $ContainerName"
}

function Set-OrcaKnownHost {
    param(
        [Parameter(Mandatory = $true)][int]$Port,
        [Parameter(Mandatory = $true)][string]$HostKey
    )
    $sshDir = Split-Path -Parent $Script:UserKnownHostsPath
    if (-not (Test-Path -LiteralPath $sshDir)) {
        New-Item -ItemType Directory -Path $sshDir -Force | Out-Null
    }
    $endpoint = "[127.0.0.1]:$Port"
    $lines = @()
    if (Test-Path -LiteralPath $Script:UserKnownHostsPath) {
        $lines = Get-Content -LiteralPath $Script:UserKnownHostsPath -Encoding UTF8 | Where-Object {
            $_ -and ($_.TrimStart() -notlike "$endpoint *")
        }
    }
    $lines += "$endpoint $HostKey"
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Script:UserKnownHostsPath, ($lines -join "`n") + "`n", $utf8NoBom)
}

function Remove-OrcaKnownHost {
    param(
        [Parameter(Mandatory = $true)][int]$Port,
        [Parameter(Mandatory = $true)][string]$ExpectedHostKey
    )
    if (-not (Test-Path -LiteralPath $Script:UserKnownHostsPath) -or [string]::IsNullOrWhiteSpace($ExpectedHostKey)) {
        return
    }
    $endpoint = "[127.0.0.1]:$Port"
    $expectedLine = "$endpoint $ExpectedHostKey"
    $existing = Get-Content -LiteralPath $Script:UserKnownHostsPath -Encoding UTF8
    $filtered = $existing | Where-Object { $_.Trim() -ne $expectedLine.Trim() }
    if ($filtered.Count -ne $existing.Count) {
        $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
        $content = if ($filtered.Count -gt 0) { ($filtered -join "`n") + "`n" } else { "" }
        [System.IO.File]::WriteAllText($Script:UserKnownHostsPath, $content, $utf8NoBom)
    }
}
