@echo off
setlocal

cd /d "%~dp0"

if not exist temp_extraction mkdir temp_extraction
cd temp_extraction

python extract_docs.py

pause