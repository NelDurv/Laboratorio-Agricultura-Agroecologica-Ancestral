@echo off
setlocal enabledelayedexpansion

:: Set error handling
errorlevel 1

:: Change to script directory
cd /d "%~dp0"

:: Create output directories
if not exist "agricultural_knowledge\docs" mkdir "agricultural_knowledge\docs"
if not exist "agricultural_knowledge\assets\images" mkdir "agricultural_knowledge\assets\images"

:: Display header
 echo ===============================================
 echo AGRICULTURAL KNOWLEDGE DOCUMENTATION GENERATOR
 echo ===============================================
 echo.
 echo Extracting and formatting documentation from CONOCIMIENTO_COMPLETO.md
 echo.

:: Run Python script
python --version > nul 2>&1
if errorlevel ne 0 (
    echo ERROR: Python is not found or not in PATH
    echo Please install Python and try again
    exit /b 1
)

echo Running extraction script...
cd "agricultural_knowledge"
python run_extraction_final.py
cd ..

if errorlevel equ 0 (
    echo.
    echo ===============================================
    echo EXTRACTION COMPLETED SUCCESSFULLY!
    echo ===============================================
    echo.
    echo Files created in agricultural_knowledge/:\n    dir /b agricultural_knowledge\\
    echo.
    echo ===============================================
    echo The knowledge system is now ready for implementation!
    echo ===============================================
) else (
    echo.
    echo ===============================================
    echo EXTRACTION FAILED!
    echo ===============================================
    echo.
    echo Please check the output above for error details
    echo.
    echo ===============================================
    exit /b 1
)
