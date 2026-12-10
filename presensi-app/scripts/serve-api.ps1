param(
    [string] $BindAddress = '0.0.0.0',
    [ValidateRange(1, 65535)]
    [int] $Port = 8000
)

$ErrorActionPreference = 'Stop'
$projectPath = Split-Path -Parent $PSScriptRoot
$temporaryPath = Join-Path $projectPath 'storage/framework/tmp'
New-Item -ItemType Directory -Path $temporaryPath -Force | Out-Null

# Upload temporary files must be configured before PHP parses multipart requests.
$phpArguments = @(
    '-d', "upload_tmp_dir=$temporaryPath",
    '-d', "sys_temp_dir=$temporaryPath",
    '-d', 'display_errors=stderr',
    '-S', "${BindAddress}:$Port",
    '-t', (Join-Path $projectPath 'public'),
    (Join-Path $projectPath 'vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php')
)

Push-Location (Join-Path $projectPath 'public')
try {
    & php @phpArguments
    $serverExitCode = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $serverExitCode
