#requires -Version 5
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'docker-ssh-common.ps1')

$raw = [Console]::In.ReadToEnd()
$payload = if ([string]::IsNullOrWhiteSpace($raw)) { $null } else { $raw | ConvertFrom-Json }

$resourceId = ''
if ($payload -and $payload.recipeResult -and $payload.recipeResult.userData -and $payload.recipeResult.userData.resourceId) {
    $resourceId = [string]$payload.recipeResult.userData.resourceId
}
elseif ($payload -and $payload.instanceId) {
    $recipeId = if ($payload.recipeId) { [string]$payload.recipeId } else { 'docker-ssh' }
    $resourceId = Get-OrcaContainerName -RecipeId $recipeId -InstanceId ([string]$payload.instanceId)
}

if ([string]::IsNullOrWhiteSpace($resourceId)) {
    throw "No resourceId or instanceId in resume lifecycle payload"
}

$oldPort = $null
$oldHostKey = ''
if ($payload -and $payload.recipeResult -and $payload.recipeResult.userData) {
    if ($payload.recipeResult.userData.port) { $oldPort = [int]$payload.recipeResult.userData.port }
    if ($payload.recipeResult.userData.hostKey) { $oldHostKey = [string]$payload.recipeResult.userData.hostKey }
}

$rc = Invoke-NativeLogged -Command 'docker' -Arguments @('start', $resourceId)
if ($rc -ne 0) {
    throw "docker start failed for '$resourceId' with exit code $rc"
}

$hostKey = Wait-OrcaContainerSshReady -ContainerName $resourceId -TimeoutSeconds 30
$port = Get-OrcaPublishedSshPort -ContainerName $resourceId

if ($oldPort -and ($oldPort -ne $port) -and -not [string]::IsNullOrWhiteSpace($oldHostKey)) {
    Remove-OrcaKnownHost -Port $oldPort -ExpectedHostKey $oldHostKey
}
Set-OrcaKnownHost -Port $port -HostKey $hostKey

$sshUser = Get-OrcaVmValue -EnvName 'ORCA_SSH_USERNAME' -StateKey 'sshUsername' -Fallback 'orca'
$projectRoot = Get-OrcaVmValue -EnvName 'ORCA_REMOTE_PROJECT_ROOT' -StateKey 'projectRoot' -Fallback '/home/orca/workspace'
if ($payload -and $payload.recipeResult -and $payload.recipeResult.connection) {
    if ($payload.recipeResult.connection.projectRoot) { $projectRoot = [string]$payload.recipeResult.connection.projectRoot }
    if ($payload.recipeResult.connection.target -and $payload.recipeResult.connection.target.username) {
        $sshUser = [string]$payload.recipeResult.connection.target.username
    }
}

$result = [ordered]@{
    schemaVersion = 1
    connection    = [ordered]@{
        type        = 'ssh'
        projectRoot = $projectRoot
        target      = [ordered]@{
            label          = $resourceId
            host           = '127.0.0.1'
            port           = $port
            username       = $sshUser
            identityFile   = $Script:PrivateKeyPath
            identitiesOnly = $true
        }
    }
    userData      = [ordered]@{
        provider   = 'docker-ssh'
        resourceId = $resourceId
        port       = $port
        hostKey    = $hostKey
    }
}

($result | ConvertTo-Json -Compress -Depth 6)
