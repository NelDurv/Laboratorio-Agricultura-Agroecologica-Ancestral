# PowerShell script for extracting and formatting documentation

$ErrorActionPreference = 'SilentlyContinue'

$currentPath = 'C:\\Users\\Nel\\Desktop\\proyectos 2026\\Agricultura Agroecologica Ancestral\\Agricultura Agroecologica Antigua'
Set-Location $currentPath

Write-Host "Starting documentation extraction process..."

# Create temp_extraction directory if it doesn't exist
if (-not (Test-Path 'temp_extraction')) {
    Write-Host "Creating temp_extraction directory..."
    mkdir 'temp_extraction'
}

Set-Location 'temp_extraction'

# Check if extract_docs.py exists
if (Test-Path 'extract_docs.py') {
    Write-Host "Running extract_docs.py..."
    python extract_docs.py
} else {
    Write-Host "ERROR: extract_docs.py not found in temp_extraction!"
    exit 1
}

Write-Host "Extraction process completed successfully!"