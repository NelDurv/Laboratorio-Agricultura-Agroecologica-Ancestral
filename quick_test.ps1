# Quick test script for knowledge system extraction

# Set error handling
$ErrorActionPreference = 'SilentlyContinue'

# Change to script directory
Set-Location 'C:\Users\Nel\Desktop\proyectos 2026\Agricultura Agroecologica Ancestral\Agricultura Agroecologica Antigua'

# Check if temp_extraction exists and has files
if (Test-Path 'temp_extraction') {
    Write-Host "✓ temp_extraction directory exists"
    $files = Get-ChildItem 'temp_extraction'
    Write-Host "Files in temp_extraction:"
    foreach ($file in $files) {
        Write-Host "  - $($file.Name)"
    }
} else {
    Write-Host "✗ temp_extraction directory does not exist"
}

# Check docs directory
if (Test-Path 'docs') {
    Write-Host "\n✓ docs directory exists"
    $docsFiles = Get-ChildItem 'docs' -Recurse
    Write-Host "Total files in docs: $($docsFiles.Count)"
    Write-Host "\nStructure of docs directory:"
    Get-ChildItem 'docs' | ForEach-Object {
        Write-Host "  - $($_.Name) $($(_.Extension) ? '(' + $_.Extension + ')' : '')"
    }
} else {
    Write-Host "✗ docs directory does not exist"
}

# Check key files
Write-Host "\n=== CHECKING KEY FILES ==="
$keyFiles = @(
    "docs/README.md"
    "docs/mapa-conocimiento-agroecologico.md"
    "docs/documentacion-tecnica-rag.md"
)

foreach ($file in $keyFiles) {
    if (Test-Path $file) {
        Write-Host "✓ $file exists (Size: $((([System.IO.FileInfo]::NewObject).Length) KB))"
    } else {
        Write-Host "✗ $file MISSING"
    }
}

# Check scripts
Write-Host "\n=== CHECKING SCRIPTS ==="
$scripts = Get-ChildItem 'scripts' -Recurse -ErrorAction SilentlyContinue
if ($scripts) {
    Write-Host "Scripts found: $($scripts.Count)"
    foreach ($script in $scripts) {
        Write-Host "  - $($script.Name)"
    }
} else {
    Write-Host "✗ No scripts directory found"
}

# Summary
Write-Host "\n=== EXTRACTION STATUS SUMMARY ==="
if (Test-Path 'temp_extraction' -PathType Container) {
    $tempFiles = Get-ChildItem 'temp_extraction' -ErrorAction SilentlyContinue
    if ($tempFiles) {
        Write-Host "✓ Extraction files created in temp_extraction/"
        write-host ("Files: " + ($tempFiles.Name -join ", "))
    } else {
        Write-Host "✗ temp_extraction is empty or corrupted"
    }
} else {
    Write-Host "✗ temp_extraction does not exist - need to run extraction script"
}

Write-Host "\n=== NEXT STEPS ==="
Write-Host "1. Run the extraction script to create temp_extraction contents"
Write-Host "2. Move files from temp_extraction to docs/ directory"
Write-Host "3. Run validation tests with users (agricultores y desarrolladores)"
Write-Host "4. Implement maintenance scripts for continuous validation"