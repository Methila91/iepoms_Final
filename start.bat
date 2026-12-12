@echo off
rem Starts IEPOMS (website + backend). Start MySQL in XAMPP first.
cd /d "%~dp0"
if not exist node_modules (
  echo First time here: installing packages and setting up the database...
  call npm install || goto :fail
  call npm run setup || goto :fail
)
call npm run dev
goto :eof
:fail
echo.
echo Setup failed. Is MySQL started in XAMPP? Read START_HERE.md.
pause
