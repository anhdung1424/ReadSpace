# ReadSpace

> *A little space for every story.* — Một không gian nhỏ cho mỗi câu chuyện.

ReadSpace là ứng dụng web đọc sách cá nhân: khám phá sách, quản lý thư viện riêng, bấm giờ phiên đọc (tạm dừng/tiếp tục, không mất khi tải lại trang), đặt mục tiêu, viết nhật ký và lưu trích dẫn riêng tư, xem thống kê được tính từ dữ liệu thật.

Đặc tả đầy đủ nằm trong [`docs/`](docs/).

## Kiến trúc

| Lớp | Công nghệ |
|---|---|
| Frontend | React 19 · TypeScript (strict) · Vite 8 · React Router 8 · Tailwind CSS 4 · TanStack Query 5 · Zustand · React Hook Form + Zod · Motion · Recharts · Lucide |
| Backend | Python 3.12 · Django 5.2 LTS · Django REST Framework 3.18 · SimpleJWT (refresh token rotation + blacklist) · django-filter · drf-spectacular |
| CSDL | PostgreSQL 17 (Docker) |
| Kiểm thử | pytest + pytest-django · Vitest + Testing Library · Playwright |

- **Backend**: modular monolith, mỗi miền nghiệp vụ là một Django app trong `backend/apps/`: `accounts`, `catalog`, `library`, `reading`, `goals`, `journal`, `insights` (+ `core` cho lỗi chuẩn hoá, phân trang, health check, tiện ích múi giờ). Logic nhiều bước nằm trong `services.py`; định nghĩa chỉ số nằm duy nhất ở `apps/insights/metrics.py`.
- **Frontend**: tổ chức theo feature trong `frontend/src/features/*` (API + query hooks + component riêng), component dùng chung ở `components/ui` và `components/shared`, trang ở `pages/`, chuỗi giao diện tiếng Việt tập trung ở `i18n/vi.ts`.
- **API**: REST dưới `/api/v1/`. Swagger UI (khi `DEBUG=true`): <http://localhost:8000/api/v1/docs/>. Bản schema xuất sẵn: [`docs/openapi.yaml`](docs/openapi.yaml).

## Yêu cầu

- Python 3.12+ và [uv](https://docs.astral.sh/uv/)
- Node.js 20.19+ (đã kiểm thử với Node 24)
- Docker Desktop (cho PostgreSQL) — hoặc PostgreSQL 16+ cài sẵn

## Chạy trên máy (lần đầu)

```bash
# 1. Biến môi trường (file .env không được commit)
cp .env.example .env            # rồi đặt DJANGO_SECRET_KEY

# 2. PostgreSQL
docker compose up -d db

# 3. Backend
cd backend
uv sync                          # cài đúng phiên bản theo uv.lock
uv run python manage.py migrate
uv run python manage.py seed_catalog      # 160 sách tuyển chọn, chạy lại bao nhiêu lần cũng không trùng
uv run python manage.py createsuperuser   # tài khoản Django Admin (tuỳ chọn)
uv run python manage.py runserver         # http://localhost:8000

# 4. Frontend (terminal khác)
cd frontend
npm ci
npm run dev                      # http://localhost:5173
```

Những lần sau trên Windows: nhấp đúp `start.bat`. File này bật Docker Desktop và PostgreSQL, áp dụng migration, mở hai cửa sổ "ReadSpace API" / "ReadSpace Web" rồi mở trình duyệt. Đóng hai cửa sổ đó để tắt server.

### Tài khoản demo (chỉ dùng cho trình bày)

```bash
cd backend && uv run python manage.py seed_demo
```

Tạo/đặt lại tài khoản **demo@readspace.local / ReadSpace-demo-2026** với lịch sử đọc mẫu ~4 tuần, mục tiêu, ghi chép và trích dẫn mẫu. Dữ liệu demo nằm tách biệt trong đúng tài khoản này, không đụng tới người dùng khác; lệnh từ chối chạy khi `DEBUG=false` (trừ khi có `--force`).

## Lệnh kiểm tra chất lượng

| Việc | Lệnh |
|---|---|
| Test backend | `cd backend && uv run pytest` |
| Lint/format backend | `uv run ruff check . && uv run ruff format --check .` |
| Kiểm tra migration | `uv run python manage.py makemigrations --check --dry-run` |
| Xuất/kiểm tra OpenAPI | `uv run python manage.py spectacular --file ../docs/openapi.yaml --validate` |
| Test frontend | `cd frontend && npm test` |
| Type-check | `npm run typecheck` |
| Lint frontend | `npm run lint` (oxlint) |
| E2E (cần backend + frontend đang chạy, đã seed catalog) | `npm run e2e` |

E2E dùng Microsoft Edge có sẵn trên máy (`channel: msedge`). Muốn dùng Chromium đóng gói: `npx playwright install chromium` rồi `PW_CHANNEL=chromium npm run e2e`.

## Quy tắc nghiệp vụ quan trọng

- **Phiên đọc** do máy chủ tính giờ: tạm dừng cộng dồn thời gian đoạn hiện tại; tiếp tục mở đoạn mới; kết thúc = cộng dồn + đoạn hiện tại. Mỗi người tối đa **một** phiên đang mở (ACTIVE hoặc PAUSED), đảm bảo bằng khoá hàng `SELECT … FOR UPDATE` trên bản ghi User (có test đồng thời 2 luồng). Ràng buộc CHECK trong CSDL giữ trạng thái và đoạn thời gian nhất quán.
- **Gỡ sách khỏi thư viện = lưu trữ**: ghi chép, trích dẫn, lịch sử phiên đọc được giữ; thêm lại sách sẽ khôi phục bản ghi cũ.
- **Định nghĩa chỉ số** (xem `apps/insights/metrics.py`): trang đã đọc = tổng `pages_end − pages_start` của phiên hoàn thành; thời gian đọc = tổng `duration_seconds` của phiên hoàn thành; phiên bị huỷ không bao giờ được tính; mọi mốc ngày/tuần/tháng tính theo múi giờ của người dùng (mặc định `Asia/Ho_Chi_Minh`).
- **Quyền riêng tư**: mọi truy vấn dữ liệu cá nhân đều lọc theo người dùng đang đăng nhập; đối tượng của người khác trả về 404 (không tiết lộ sự tồn tại). Nhật ký/trích dẫn không bao giờ xuất hiện trong API catalog công khai và không được đăng ký trong Django Admin.

## Bảo mật xác thực

- Access token (10 phút) chỉ giữ trong bộ nhớ; refresh token (7 ngày) nằm trong cookie **HttpOnly**, path `/api/v1/auth/`, xoay vòng sau mỗi lần dùng và đưa vào blacklist.
- Endpoint dùng cookie (`refresh`, `logout`) yêu cầu header `X-Requested-With: ReadSpace` (chống CSRF nhờ CORS preflight + allowlist).
- Khoảng ân hạn 30 giây cho token vừa xoay vòng: nếu trình duyệt tải lại trang khi phản hồi refresh chưa về, người dùng không bị đăng xuất oan. Đăng xuất đóng khoảng ân hạn ngay lập tức.
- Đăng nhập/đăng ký bị giới hạn tần suất (20 lần/phút/IP).

## Triển khai production

Xem [`docs/14_DEPLOYMENT_RUNBOOK.md`](docs/14_DEPLOYMENT_RUNBOOK.md). Tóm tắt biến môi trường bắt buộc: `DJANGO_DEBUG=false`, `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DATABASE_URL`, `CORS_ALLOWED_ORIGINS`, `COOKIE_SECURE=true`, `VITE_API_BASE_URL`. `python manage.py check --deploy` không còn cảnh báo bảo mật nào ngoài HSTS preload (tuỳ chọn). Nếu chạy nhiều worker, cấu hình `CACHES` dùng chung (Redis/Memcached/DB cache) để giới hạn tần suất và khoảng ân hạn refresh hoạt động đúng trên mọi worker.

## Nguồn dữ liệu

### Chuyển catalog sang ấn bản tiếng Việt (Google Books)

```bash
# 1. Thêm GOOGLE_BOOKS_API_KEY=... vào .env (Google Cloud → bật Books API → tạo API key)
cd backend
uv run python scripts/enrich_vi_editions.py --dry-run   # xem trước: bao nhiêu ấn bản Việt qua kiểm định
uv run python scripts/enrich_vi_editions.py             # ghép ấn bản Việt vào seed_books.json (gốc giữ ở seed_books_openlibrary.json)
uv run python manage.py seed_catalog --prune            # nạp; chỉ gỡ sách cũ không nằm trong thư viện của ai
```

Nguồn theo thứ tự ưu tiên: **NXB Kim Đồng** (sitemap + JSON sản phẩm) → **NXB Trẻ** (trang tác giả) → **Google Books**. Một ấn bản chỉ được nhận khi có ISBN-13 tiền tố Việt Nam **978-604**, tiêu đề và tác giả khớp; bản chuyển thể/tranh/rút gọn, tập gộp và ảnh bìa vuông viền trắng bị loại. Khi ấn bản Việt không có ảnh bìa, giao diện dùng bìa ấn bản gốc và ghi chú rõ. Kết quả tải được lưu đệm trong `scripts/.cache/` (không chứa API key) nên chạy lại không tốn hạn mức. Danh sách tuyển chọn trong script chỉ là từ khoá tìm kiếm; mọi trường hiển thị lấy từ Google Books. Màu chủ đạo của bìa (`cover_color`) được tính sẵn bằng `scripts/cover_colors.py` (Pillow, nhóm dev).

Dữ liệu thư mục và ảnh bìa của catalog seed lấy từ [Open Library](https://openlibrary.org) bằng script `backend/scripts/build_seed_catalog.py` (chạy lúc phát triển, kết quả được commit tại `backend/apps/catalog/data/seed_books.json`). Ứng dụng chạy hoàn toàn không cần mạng tới Open Library. Phân loại thể loại là lựa chọn biên tập; một số sai lệch đã biết của nguồn được sửa minh bạch trong bảng `CORRECTIONS` của script.
