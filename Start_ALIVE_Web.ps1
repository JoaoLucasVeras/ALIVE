$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$python = Join-Path $PSScriptRoot '.venv-viewer\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) { $python = 'python' }
$env:PYTHONPATH = Join-Path $PSScriptRoot 'src'
& $python -m alive.settlement_web @args
