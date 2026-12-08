$ErrorActionPreference = 'SilentlyContinue'

$currentPath = 'C:\Users\Nel\Desktop\proyectos 2026\Agricultura Agroecologica Ancestral\Agricultura Agroecologica Antigua'
Set-Location $currentPath

if (-not (Test-Path 'temp_extraction')) {
    mkdir 'temp_extraction'
}

Set-Location 'temp_extraction'
if (Test-Path 'extract_docs.py') {
    python extract_docs.py
} else {
    Write-Host 'extract_docs.py not found'
}