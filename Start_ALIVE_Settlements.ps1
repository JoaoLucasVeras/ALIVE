$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$viewerPython = Join-Path $PSScriptRoot '.venv-viewer\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $viewerPython)) {
    Write-Host 'Create an environment first: python -m venv .venv-viewer'
    Write-Host 'Then: .\.venv-viewer\Scripts\python.exe -m pip install -e ".[viewer]"'
    exit 1
}
& $viewerPython -m alive.settlement_viewer @args
