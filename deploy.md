# Triển khai Hospital Management System trên VPS

Dùng [`docker-compose.yml`](docker-compose.yml) ở thư mục gốc, không dùng `server/docker-compose.yml`. Compose gốc đã cấu hình cổng loopback của frontend, proxy API/SignalR và mạng chung với service xếp lịch.

## 1. Sơ đồ kết nối

```mermaid
flowchart LR
  U[Trình duyệt] -->|HTTPS| T[Cloudflare Tunnel]
  T -->|127.0.0.1:3003 trên VPS| F[Next.js frontend:3000]
  F -->|API, SSR, SignalR| B[ASP.NET backend:5000]
  B --> D[SQL Server sqlserver:1433]
  B --> R[Redis redis:6379]
  B --> S[Dịch vụ xếp lịch scheduler:8000]
```

- Dùng lại `knowcord-tunnel`, đang chạy `network_mode: host`. Hospital dùng `127.0.0.1:3003`; giữ nguyên hostname và origin của Knowcord ở `127.0.0.1:3002`.
- Chỉ frontend có `ports`, bind vào loopback VPS. Không publish `5000`, `1433`, `6379` hoặc `8000` cho stack này; không cần mở `3003` trên firewall.
- Trình duyệt vẫn gọi được API và SignalR qua **cùng hostname HTTPS** với frontend. Không publish port backend không có nghĩa các route API được Next.js chuyển tiếp là riêng tư; backend vẫn phải kiểm tra quyền.
- Các lệnh bên dưới, trừ khi ghi khác, chạy trên VPS ở thư mục gốc của repo bằng Docker Compose v2 (`docker compose`). Thay `hospital.example.com` bằng hostname thật.

## 2. Chuẩn bị `.env` và mạng Docker

### Chuẩn bị file trên VPS

Đặt `.env` tại thư mục gốc Hospital, cạnh `docker-compose.yml`. Compose đọc file này để lập cấu hình; ASP.NET Core không tự đọc `.env` mà nhận các biến Compose truyền vào container. Với ASP.NET Core, `EmailSettings__Provider` tương ứng với `EmailSettings:Provider` trong JSON.

**Nếu VPS chưa có `.env`:** ưu tiên tạo từ mẫu và điền thông tin dành riêng cho production. Chạy trên VPS:

```bash
test -f .env || (umask 077; cp .env.example .env)
chmod 600 .env
```

Nếu đã chuẩn bị một `.env` **chỉ chứa thông tin dùng được trên production**, có thể chép qua SSH từ thư mục gốc Hospital trên máy local. Ví dụ này giả sử repo trên VPS nằm ở `~/apps/hospital-management-system`; lệnh từ chối ghi đè file đã có:

```bash
VPS='user@vps.example.com'
ssh "$VPS" 'umask 077; set -C; cat > ~/apps/hospital-management-system/.env' < .env
```

**Nếu VPS đã có `.env`:** chỉnh trực tiếp file trên VPS, không chép đè từ máy local. Giữ `SQLSERVER_PASSWORD` khớp mật khẩu `sa` nếu dùng lại volume SQL; đổi `.env` không tự đổi mật khẩu trong database. Giữ `JWT_SECRET_KEY` nếu không chủ định vô hiệu hóa các phiên hiện tại.

### Biến cần điền

| Biến | Cách dùng |
| --- | --- |
| `SQLSERVER_PASSWORD` | Bắt buộc. Compose dùng chung cho tài khoản `sa` của SQL Server và chuỗi kết nối backend. Mật khẩu phải đạt chính sách độ mạnh của SQL Server. |
| `REDIS_PASSWORD` | Bắt buộc. Compose dùng chung cho Redis, healthcheck và chuỗi kết nối backend. |
| `JWT_SECRET_KEY` | Bắt buộc. Dùng khóa ngẫu nhiên dài ít nhất 32 byte; Compose truyền vào `JwtSettings__Key`. |
| `EmailSettings__Provider` | Chọn `Smtp` hoặc `SendGrid` nếu cần gửi OTP và email đặt lại mật khẩu. |
| `EmailSettings__Smtp__*` | Với `Smtp`, điền `Host`, `Port`, `Username`, `Password` và `From`. |
| `EmailSettings__SendGrid__*` | Với `SendGrid`, điền `ApiKey`, `SenderEmail` và `SenderName`. |

Tên mới `EmailSettings__*` được ưu tiên khi có giá trị. Compose vẫn dùng `EMAIL_PROVIDER`, `SMTP_*` và `SENDGRID_*` cũ nếu key mới tương ứng để trống hoặc không có. `SendGrid__*` ở cấp gốc không thay thế `EmailSettings__SendGrid__*` cho email.

File `.env` local đã được bổ sung 31 key từ `appsettings.Development.json`. Không cần chép cả 31 key lên VPS: `Logging__LogLevel__*` và `AllowedHosts` là tùy chọn; chỉ đưa các giá trị hoặc thông tin xác thực đã dành cho production. Không commit `.env` hoặc chuyển `appsettings.Development.json` lên VPS.

Compose vẫn chọn `SqlServer`, tự tạo `ConnectionStrings__SqlServerDb` và `ConnectionStrings__Redis` từ mật khẩu tương ứng, giữ cấu hình JWT riêng và cố định URL scheduler là `http://scheduler:8000` với các route `/api/v1/schedules/`. Các key Development trùng tên trong `.env` không ghi đè những giá trị này. `ServerlessService__RunEndpoint` cũng không đổi được đường dẫn `POST` cố định hiện tại.

Kiểm tra cấu hình mà không in bí mật ra terminal:

```bash
docker compose config --quiet
```

### Tạo mạng Docker và chạy scheduler

Compose dùng một **mạng external** tên `hospital-network`. Tạo mạng trên VPS một lần, nếu chưa có:

```bash
docker network inspect hospital-network >/dev/null 2>&1 || docker network create hospital-network
```

Đặt repo `NSGA_II_OT` cạnh repo Hospital trên VPS. Từ thư mục gốc Hospital, build và khởi động Compose của service xếp lịch trước:

```bash
docker compose -f ../NSGA_II_OT/docker-compose.yml up -d --build
docker compose -f ../NSGA_II_OT/docker-compose.yml ps
```

Compose bên `NSGA_II_OT` đưa service `scheduler` vào cùng mạng `hospital-network`. FastAPI lắng nghe trên `0.0.0.0:8000` trong container, không publish cổng. Đợi scheduler báo `healthy` trước khi thử xếp lịch. Chỉ chạy một worker/replica: trạng thái job nằm trong RAM và mất khi container scheduler khởi động lại.

## 3. Backend, SQL Server và Redis

Compose đặt `ServerlessService__BaseUrl=http://scheduler:8000`. [Backend đọc key này](server/Infrastructure/DependencyInjection.cs) để [gửi `POST /api/v1/schedules/run`](server/Infrastructure/Http/ScheduleServerlessScheduling.cs) tới `http://scheduler:8000/api/v1/schedules/run`. Không dùng `localhost:8000`: với backend, `localhost` là chính container backend. Không dùng domain Cloudflare cho kết nối nội bộ này.

Compose cũng cấu hình các route đọc tiến độ, lịch và chỉ số dưới `/api/v1/schedules/` theo API của `NSGA_II_OT`. Không thêm `/api` vào origin của scheduler.

Khi cập nhật phân loại lỗi xếp lịch, deploy scheduler và backend Hospital cùng phiên bản hỗ trợ `error_code`. Backend không hiện nội dung exception cũ hoặc mã lỗi không nhận diện; với scheduler cũ, job thất bại không có mã sẽ hiện lý do chung.

Compose đợi SQL Server chạy được `SELECT 1` và Redis trả `PONG` có xác thực trước khi khởi động backend. Backend dùng database `Hospital` trên `sqlserver:1433` và key [`ConnectionStrings__Redis`](server/Infrastructure/Services/Redis/RedisExtension.cs) để truy cập `redis:6379`. EF migrations và seed chạy lúc startup; SQL Server không dùng `init-database.sql` để khởi tạo stack này. Giữ volume `sql_data` nếu nâng cấp bản đang chạy.

## 4. Frontend: browser qua Next.js, SSR gọi nội bộ

- [`client/Dockerfile`](client/Dockerfile) nhận `NEXT_PUBLIC_API_URL=/api` lúc build. [`next.config.ts`](client/next.config.ts) chuyển `/api/*`, `/notificationHub` và `/schedulingHub` từ hostname công khai tới `backend:5000`. Các hub hỗ trợ cả đường dẫn con `/negotiate` và WebSocket trên path gốc. `/swagger` và `/hangfire` không được chuyển tiếp.
- Các request render phía server dùng `API_INTERNAL_URL=http://backend:5000/api` qua [`apiSSR`](client/src/axios/index.ts). Không đưa URL nội bộ này vào biến `NEXT_PUBLIC_*`.
- Nếu đổi URL API public, phải build lại frontend; chỉ đổi biến lúc chạy không cập nhật bundle trình duyệt.

## 5. Build và khởi động

Khởi động service xếp lịch bằng Compose của nó trước. Kiểm tra VPS chưa dùng `3003`, sau đó kiểm tra Compose Hospital và khởi động:

```bash
ss -ltn '( sport = :3003 )'
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 sqlserver redis backend frontend
```

Kiểm tra SQL Server, Redis và backend không ở trạng thái `unhealthy`; tìm thông báo migration và seed thành công trong log backend. `GET /health` của backend chỉ chứng minh tiến trình phục vụ HTTP, kể cả khi startup đã ghi lỗi migration hoặc seed. Kiểm tra cả API có đọc database trước khi publish domain.

```bash
curl -fsS -o /dev/null -w 'Frontend: HTTP %{http_code}\n' http://127.0.0.1:3003/
curl -fsS http://127.0.0.1:3003/api/departments

docker compose exec frontend node -e 'fetch("http://backend:5000/health").then(r => { console.log(r.status); if (!r.ok) process.exitCode = 1; }).catch(e => { console.error(e); process.exitCode = 1; });'
docker compose exec backend curl -fsS --connect-timeout 5 --max-time 10 http://scheduler:8000/health
```

API `/api/departments` phải trả JSON với dữ liệu phù hợp; xem cả payload, không chỉ HTTP status. Scheduler phải trả `{"status":"ok"}` ở `/health`. Probe này chỉ xác nhận kết nối và tiến trình; kiểm tra chức năng bằng một job thử trong ứng dụng. Trước khi cho người ngoài truy cập, đổi mật khẩu các tài khoản mặc định do seed tạo và không dùng dữ liệu bệnh nhân thật cho smoke test.

## 6. Thêm hostname vào Cloudflare Tunnel hiện có

1. Trong Cloudflare Zero Trust, mở tunnel đang được container `knowcord-tunnel` sử dụng. Thêm **Published application route** cho `hospital.example.com` (xem [hướng dẫn Cloudflare](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/)). Không sửa route Knowcord hiện có.
2. Chọn service type **HTTP**, origin **`http://127.0.0.1:3003`**. Tunnel đang chạy trên network host nên thấy loopback VPS; nó không dùng DNS Compose `frontend:3000`. HTTPS giữa browser và Cloudflare không yêu cầu đổi origin loopback sang HTTPS.
3. Kiểm tra cả hai hostname vẫn hoạt động. Không tạo route riêng tới SQL Server, Redis, ASP.NET hoặc scheduler.

```bash
curl -fsS -o /dev/null -w 'HTTPS: HTTP %{http_code}\n' https://hospital.example.com/
curl -fsS https://hospital.example.com/api/departments
```

Trên trình duyệt, đăng nhập bằng tài khoản thử, mở một trang render phía server như dashboard bác sĩ, rồi kiểm tra Network: request API đi tới cùng hostname HTTPS và `/notificationHub` hoặc `/schedulingHub` nâng cấp lên WebSocket (`101`). Tạo một job xếp lịch thử, kiểm tra tiến độ/kết quả và log worker/backend. Nếu hệ thống chỉ dùng nội bộ, giới hạn người truy cập bằng Cloudflare Access hoặc chính sách truy cập phù hợp.

## 7. Xử lý lỗi và cập nhật

| Triệu chứng | Kiểm tra |
| --- | --- |
| Cloudflare trả `502` | Chạy curl tới `http://127.0.0.1:3003/` ngay trên VPS; kiểm tra frontend đang nghe và origin tunnel không bị đặt nhầm thành `frontend:3000` hoặc `127.0.0.1:3000`. |
| Trang mở nhưng login/API `404` | Kiểm tra build arg `/api`, rewrite `/api/:path*` và đã rebuild frontend; request phải tới `/api/auth/login`, không phải `/auth/login` hay `localhost`. |
| Login được nhưng trang SSR lỗi | Kiểm tra `API_INTERNAL_URL=http://backend:5000/api` được truyền cho `apiSSR`; chạy probe frontend → backend ở trên. |
| SignalR lỗi `400`/`404` | Kiểm tra matcher không chặn hai route hub, rewrite giữ đường dẫn `/negotiate`, và browser không gọi cổng `5000` trực tiếp. |
| Backend báo Redis không kết nối | Kiểm tra `ConnectionStrings__Redis`, mật khẩu Redis giống nhau ở cả hai service, và probe trả `PONG`. |
| Job xếp lịch không chạy | Kiểm tra hai container cùng mạng `hospital-network`, alias `scheduler`, bind `0.0.0.0:8000` và log của scheduler; probe DNS/HTTP không thay cho việc kiểm tra contract của job. |

Nếu chỉ cập nhật `.env`, chạy `docker compose config --quiet` rồi `docker compose up -d` để Compose áp dụng môi trường mới; `docker compose restart` không nạp lại biến môi trường của container.

Khi deploy bản mới, sao lưu SQL Server trước nếu có migration, rồi chạy lại `docker compose config --quiet`, `docker compose up -d --build` và các smoke test. Giữ bản sao lưu ngoài volume của container và có kế hoạch restore nếu migration không tương thích với bản cũ. **Không dùng `docker compose down -v` để cập nhật hoặc sửa lỗi**, vì nó có thể xóa volume dữ liệu SQL. Nếu cần dừng tạm, dùng `docker compose stop`.
