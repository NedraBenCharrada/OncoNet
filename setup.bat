@echo off
cd /d "%~dp0backend"
py -3.11 -m venv venv || (echo Python 3.11 introuvable. Installez-le depuis python.org & pause & exit /b 1)
call venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
echo.
echo Installation terminee. Lancez start.bat
pause
