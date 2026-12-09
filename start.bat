@echo off
rem Khởi động ReadSpace trên máy: PostgreSQL (Docker), Django API và Vite, rồi mở trình duyệt.
rem Cách dùng: nhấp đúp file này. Đóng cửa sổ "ReadSpace API" / "ReadSpace Web" để tắt server.
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title ReadSpace

if not exist ".env" (
  echo [!] Chưa có file .env. Hãy chép .env.example thành .env và đặt DJANGO_SECRET_KEY.
  goto :fail
)

rem 1. Docker Desktop
docker info >nul 2>&1
if not errorlevel 1 goto :docker_ok
rem Docker Desktop cài cho mọi người dùng (Program Files) hoặc chỉ cho người dùng hiện tại (LocalAppData).
set "dd_dir=%ProgramFiles%\Docker\Docker"
if not exist "%dd_dir%\Docker Desktop.exe" set "dd_dir=%LOCALAPPDATA%\Programs\DockerDesktop"
if not exist "%dd_dir%\Docker Desktop.exe" (
  echo [!] Không tìm thấy Docker Desktop. Hãy mở nó thủ công rồi chạy lại.
  goto :fail
)
set "PATH=%PATH%;%dd_dir%\resources\bin"
echo [..] Đang mở Docker Desktop...
start "" "%dd_dir%\Docker Desktop.exe"
set /a tries=0
:wait_docker
timeout /t 3 /nobreak >nul
docker info >nul 2>&1
if not errorlevel 1 goto :docker_ok
set /a tries+=1
if %tries% lss 60 goto :wait_docker
echo [!] Docker chưa sẵn sàng sau 3 phút.
goto :fail
:docker_ok
echo [ok] Docker đang chạy.

rem 2. PostgreSQL
docker compose up -d db >nul 2>&1
if errorlevel 1 (
  echo [!] Không bật được container cơ sở dữ liệu.
  goto :fail
)
set /a tries=0
:wait_db
for /f %%s in ('docker inspect -f "{{.State.Health.Status}}" readspace-db 2^>nul') do set dbstate=%%s
if "%dbstate%"=="healthy" goto :db_ok
set /a tries+=1
if %tries% geq 60 (
  echo [!] Cơ sở dữ liệu chưa sẵn sàng sau 1 phút.
  goto :fail
)
timeout /t 1 /nobreak >nul
goto :wait_db
:db_ok
echo [ok] PostgreSQL sẵn sàng.

rem 3. Django API (cổng 8000)
netstat -ano | findstr /r /c:":8000 .*LISTENING" >nul
if not errorlevel 1 (
  echo [ok] Backend đã chạy sẵn ở cổng 8000.
) else (
  echo [..] Áp dụng migration...
  pushd backend
  call uv run python manage.py migrate --noinput
  if errorlevel 1 (
    popd
    echo [!] Migration lỗi, xem thông báo ở trên.
    goto :fail
  )
  popd
  start "ReadSpace API" /d "%~dp0backend" cmd /k uv run python manage.py runserver 8000
  echo [ok] Đã mở cửa sổ "ReadSpace API".
)

rem 4. Vite (cổng 5173)
netstat -ano | findstr /r /c:":5173 .*LISTENING" >nul
if not errorlevel 1 (
  echo [ok] Frontend đã chạy sẵn ở cổng 5173.
) else (
  if not exist "frontend\node_modules" (
    echo [..] Cài thư viện frontend lần đầu...
    pushd frontend
    call npm ci
    popd
  )
  start "ReadSpace Web" /d "%~dp0frontend" cmd /k npm run dev
  echo [ok] Đã mở cửa sổ "ReadSpace Web".
)

rem 5. Mở trình duyệt khi trang đã lên
set /a tries=0
:wait_web
curl -s -o nul http://localhost:5173/ && goto :web_ok
set /a tries+=1
if %tries% geq 60 (
  echo [!] Frontend chưa phản hồi. Xem cửa sổ "ReadSpace Web".
  goto :fail
)
timeout /t 1 /nobreak >nul
goto :wait_web
:web_ok
start "" http://localhost:5173/
echo.
echo ReadSpace: http://localhost:5173   (API: http://localhost:8000/api/v1/docs/)
echo Tài khoản demo: demo@readspace.local / ReadSpace-demo-2026
timeout /t 8 >nul
exit /b 0

:fail
echo.
pause
exit /b 1
