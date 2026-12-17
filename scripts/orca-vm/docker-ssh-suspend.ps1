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
    throw "No resourceId or instanceId in suspend lifecycle payload"
}

$rc = Invoke-NativeLogged -Command 'docker' -Arguments @('stop', $resourceId)
if ($rc -ne 0) {
    throw "docker stop failed for '$resourceId' with exit code $rc"
}
