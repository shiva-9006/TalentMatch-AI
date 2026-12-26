@echo off
cd /d "%~dp0"
if exist ".lib\fastapi" set "PYTHONPATH=%CD%\.lib"
python -m uvicorn main:app --host 127.0.0.1 --port 8766
pause
