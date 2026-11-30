@echo off
chcp 65001 >nul
rem Vitalis Help: sube a Cloudflare, como secretos, las claves del archivo .env
rem (ICD_CLIENT_ID, ICD_CLIENT_SECRET y, si estan, ANTHROPIC_API_KEY e IA_MODELO).
rem Los valores no se muestran en pantalla ni quedan en ningun registro.
cd /d "%~dp0"
if not exist .env (
  echo  No hay archivo .env. Copie .env.ejemplo con el nombre .env, pegue sus claves y vuelva a ejecutar este archivo.
  timeout /t 20 >nul
  exit /b 1
)
echo === %date% %time% === > claves_log.txt
for /f "usebackq eol=# tokens=1,* delims==" %%a in (".env") do call :subir "%%a" "%%b"
echo FIN >> claves_log.txt
echo  Claves revisadas. El detalle esta en claves_log.txt (sin los valores).
exit /b 0

:subir
set "NOMBRE=%~1"
set "VALOR=%~2"
if "%VALOR%"=="" exit /b 0
if /i "%VALOR:~0,5%"=="pegue" exit /b 0
if /i "%VALOR:~0,3%"=="su_" exit /b 0
for %%k in (ICD_CLIENT_ID ICD_CLIENT_SECRET ANTHROPIC_API_KEY IA_MODELO) do if /i "%NOMBRE%"=="%%k" (
  echo  Subiendo %NOMBRE%...
  echo SUBIENDO %NOMBRE% >> claves_log.txt
  (<nul set /p "=%VALOR%") | npx --yes wrangler@4 secret put %NOMBRE% >> claves_log.txt 2>&1
)
exit /b 0
