@echo off
cd /d "%~dp0"
echo.
echo ================================
echo Reconstruyendo contenedores...
echo ================================
echo.
docker-compose down
docker-compose up --build -d
echo.
echo ================================
echo Contenedores iniciados!
echo ================================
echo.
echo Frontend:  http://localhost:3000
echo Backend:   http://localhost:4000
echo pgAdmin:   http://localhost:5050
echo Ollama:    http://localhost:11434
echo.
pause
