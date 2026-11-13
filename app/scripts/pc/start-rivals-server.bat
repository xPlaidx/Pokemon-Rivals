@echo off
REM Starts the Rivals game server on this PC and restarts it if it stops.
REM Edit PROJECT if you unzipped somewhere else.
set PROJECT=C:\RivalsServer\pokemon-rivals
cd /d "%PROJECT%"
:loop
echo [%date% %time%] Starting Rivals server...
call npm run host
echo [%date% %time%] Server stopped. Restarting in 5 seconds (close this window to quit)...
timeout /t 5 /nobreak >nul
goto loop
