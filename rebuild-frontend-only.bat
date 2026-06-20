@echo off
cd /d "%~dp0"
echo.
echo ================================
echo Reconstruyendo solo frontend...
echo ================================
echo.
docker-compose down frontend
docker-compose up --build -d frontend
echo.
echo ================================
echo Frontend reconstruido!
echo ================================
echo.
echo Frontend:  http://localhost:3000
echo.
pause
