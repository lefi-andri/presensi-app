param(
    [switch] $Once
)

$ErrorActionPreference = 'Stop'
$projectPath = Split-Path -Parent $PSScriptRoot
$temporaryPath = Join-Path $projectPath 'storage/framework/tmp'
$runtimeConfigPath = Join-Path $projectPath 'storage/framework/scheduler-php'
New-Item -ItemType Directory -Path $temporaryPath -Force | Out-Null
New-Item -ItemType Directory -Path $runtimeConfigPath -Force | Out-Null

# schedule:work starts schedule:run, which starts scheduled PHP commands.
# An inherited scan directory applies the local temp folder to every child.
$iniTemporaryPath = $temporaryPath.Replace('\', '/')
$iniContents = "sys_temp_dir=`"$iniTemporaryPath`"`nupload_tmp_dir=`"$iniTemporaryPath`"`n"
[System.IO.File]::WriteAllText(
    (Join-Path $runtimeConfigPath '99-presensi-scheduler.ini'),
    $iniContents,
    [System.Text.UTF8Encoding]::new($false)
)

$previousScanDirectory = $env:PHP_INI_SCAN_DIR
$env:PHP_INI_SCAN_DIR = "$previousScanDirectory$([System.IO.Path]::PathSeparator)$runtimeConfigPath"
Push-Location $projectPath
try {
    if ($Once) {
        & php artisan schedule:run --no-interaction
    } else {
        & php artisan schedule:work --no-interaction
    }
    $schedulerExitCode = $LASTEXITCODE
} finally {
    Pop-Location
    $env:PHP_INI_SCAN_DIR = $previousScanDirectory
}
exit $schedulerExitCode
