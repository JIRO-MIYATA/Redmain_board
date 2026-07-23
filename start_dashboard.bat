@echo off
cd /d "%~dp0"

echo ==================================================
echo  Starting Redmine Dashboard Service...
echo ==================================================

:: Run development server in a separate window
start "Redmine Dashboard Service" cmd /c "npm run dev"

:: Wait for 3 seconds to let server spin up
echo Waiting for server to start (3s)...
timeout /t 3 /nobreak > nul

:: Open default browser to access dashboard
echo Opening browser...
start http://localhost:5173

echo.
echo ==================================================
echo  Successfully started. Please check your browser.
echo  You can close this window, but do NOT close the
echo  other window (Redmine Dashboard Service).
echo ==================================================
echo.
pause
