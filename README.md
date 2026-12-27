# Đề tài 18 - Hệ thống đăng ký sự kiện và check-in

Hệ thống mẫu sử dụng **C#, .NET 10, ASP.NET Core Minimal API, SQLite, RabbitMQ Topic Exchange và SignalR**. Các tiến trình được triển khai độc lập:

- **EventApi** quản lý sự kiện, người tham dự, đăng ký và check-in trong SQLite.
- **DashboardService** nhận sự kiện từ RabbitMQ, cung cấp thống kê realtime qua SignalR và giao diện prototype cho Participant/Admin/Staff.
- **AuditWorker** nhận cùng sự kiện và lưu lịch sử độc lập trong SQLite.
- EventApi gửi mã đăng ký qua SMTP; Docker Compose dùng Mailpit làm hộp thư thử nghiệm cục bộ.

Mỗi service .NET có Dockerfile riêng. Docker Compose tạo network để các container liên lạc qua service name (`rabbitmq`), đồng thời duy trì dữ liệu qua named volumes.

## Yêu cầu

- Docker Desktop với Docker Compose
- Hoặc .NET 10 SDK nếu chạy các service trực tiếp trên máy

## Chạy toàn hệ thống bằng Docker

Từ thư mục gốc repository, tạo file cấu hình local và build/chạy các service:

```powershell
Copy-Item .env.example .env
docker compose up --build -d
docker compose ps
```

Các địa chỉ mặc định:

- Event API: <http://localhost:5080>
- OpenAPI: <http://localhost:5080/openapi/v1.json>
- Dashboard: <http://localhost:5081>
- Dashboard realtime RabbitMQ: <http://localhost:5081/realtime.html>
- Hộp thư thử nghiệm: <http://localhost:8025>
- RabbitMQ Management: <http://localhost:15672>

### Tài khoản demo giao diện

Mở trang Dashboard để vào prototype. Chọn nhanh một vai trò ở màn hình đăng nhập; mật khẩu demo chung là `demo123`:

| Vai trò | Email demo |
|---|---|
| Người tham gia | `participant@demo.local` |
| Quản trị viên | `admin@demo.local` |
| Nhân viên check-in | `staff@demo.local` |

Các thao tác giao diện (quản lý sự kiện, đăng ký, vé, danh sách và check-in) dùng dữ liệu mẫu lưu trong `localStorage` của trình duyệt, độc lập với API/SQLite. Đây là prototype để trình diễn UX, không phải xác thực hoặc lưu trữ production. Dashboard realtime hiện có vẫn được giữ tại `/realtime.html`.

RabbitMQ Management đăng nhập bằng `RABBITMQ_USER` và `RABBITMQ_PASSWORD` trong `.env`. Các giá trị mẫu chỉ dùng cho môi trường phát triển; hãy thay bằng thông tin phù hợp trước khi triển khai thật.

Theo dõi log:

```powershell
docker compose logs -f event-api dashboard-service audit-worker
```

Dừng các container nhưng vẫn giữ dữ liệu:

```powershell
docker compose down
```

`docker compose down -v` sẽ xóa cả dữ liệu SQLite và RabbitMQ đã lưu trong volumes.

## Chạy trực tiếp bằng .NET

Khởi động RabbitMQ và Mailpit trước (có thể chạy riêng bằng `docker compose up -d rabbitmq mailpit`), sau đó mở ba terminal tại thư mục gốc:

```powershell
dotnet run --project src\EventApi
dotnet run --project src\DashboardService
dotnet run --project src\AuditWorker
```

Các giá trị mặc định trong `appsettings.json` dành cho chạy local với RabbitMQ ở `localhost:5672`. Có thể override cấu hình qua biến môi trường .NET, ví dụ:

```powershell
$env:RabbitMQ__HostName = "localhost"
$env:RabbitMQ__Port = "5672"
$env:RabbitMQ__UserName = "guest"
$env:RabbitMQ__Password = "guest"
```

Trong Docker Compose, hostname được đặt là `rabbitmq`; không dùng `localhost` giữa các container. Các cổng host, thông tin đăng nhập RabbitMQ và môi trường ASP.NET Core được cấu hình trong `.env`. Connection string SQLite và đường dẫn cơ sở dữ liệu audit được override bằng biến môi trường trong Compose.

## REST API

Các sự kiện mẫu được tạo khi EventApi khởi động lần đầu. Có thể dùng request mẫu trong [EventApi.http](./src/EventApi/EventApi.http).

| Method | Endpoint | Chức năng |
|---|---|---|
| GET | `/events` | Danh sách sự kiện và sức chứa còn lại |
| GET | `/events/{id}` | Chi tiết sự kiện |
| POST | `/events/{id}/registrations` | Đăng ký bằng họ tên/email |
| GET | `/registrations/{id}` | Xem thông tin lượt đăng ký |
| DELETE | `/registrations/{id}` | Hủy đăng ký |
| POST | `/registrations/{id}/checkin` | Check-in bằng mã đăng ký trong JSON body |
| GET | `/events/{id}/registrations` | Danh sách người tham dự |
| GET | `/health` | Kiểm tra API đang chạy |

Đăng ký:

```http
POST http://localhost:5080/events/1/registrations
Content-Type: application/json

{"participantName":"Nguyen Van An","email":"an@example.com"}
```

Mã đăng ký được gửi đến email đã nhập. Khi chạy bằng Docker Compose, mở <http://localhost:8025> để xem email trong Mailpit; Mailpit chỉ nhận email thử nghiệm, không gửi thư ra ngoài.

Check-in bằng mã trả về ở bước đăng ký:

```http
POST http://localhost:5080/registrations/1/checkin
Content-Type: application/json

{"registrationCode":"EV0123456789"}
```

Hệ thống kiểm tra email trùng không phân biệt hoa-thường trong cùng sự kiện, sức chứa, mã check-in, check-in lặp và hủy sau check-in. Hủy đăng ký giải phóng chỗ; người đã hủy có thể đăng ký lại.

## Giao tiếp phân tán và phục hồi

- EventApi publish lên topic exchange `event.topic` với routing keys `participant.registered`, `participant.cancelled`, `participant.checkedin`.
- `dashboard.queue` và `audit.queue` là hai queue độc lập, đều bind `participant.*`; subscribers nhận bản sao của từng sự kiện.
- Dashboard cung cấp `GET /stats` và SignalR hub `/dashboardHub`.
- AuditWorker ghi vào `/app/data/audit.db` trong container; EventApi ghi vào `/app/data/events.db`. Named volumes giữ dữ liệu khi container được tạo lại.
- EventApi ghi thay đổi nghiệp vụ và thông điệp cần publish vào transactional outbox trong cùng database transaction. Nếu RabbitMQ tạm thời không sẵn sàng, outbox publisher ghi log, thử lại và gửi các thông điệp đang chờ khi broker phục hồi.
- Consumer acknowledge message sau khi xử lý thành công; lỗi xử lý được ghi log và message được đưa trở lại queue. Docker Compose đặt `restart: unless-stopped` và chờ RabbitMQ healthy ở lần khởi động ban đầu.

## Cấu hình

| Biến | Mục đích | Mặc định Compose |
|---|---|---|
| `RABBITMQ_USER` | Tài khoản RabbitMQ | `eventcheckin` |
| `RABBITMQ_PASSWORD` | Mật khẩu RabbitMQ | `eventcheckin-dev-only` |
| `RABBITMQ_PORT` | Cổng AMQP trên máy host | `5672` |
| `RABBITMQ_MANAGEMENT_PORT` | Cổng quản trị trên máy host | `15672` |
| `EVENT_API_PORT` | Cổng API trên máy host | `5080` |
| `DASHBOARD_PORT` | Cổng Dashboard trên máy host | `5081` |
| `MAILPIT_SMTP_PORT` | Cổng SMTP thử nghiệm trên máy host | `1025` |
| `MAILPIT_WEB_PORT` | Giao diện hộp thư Mailpit | `8025` |
| `SMTP_HOST` / `SMTP_PORT` | Máy chủ và cổng SMTP mà EventApi sử dụng | `mailpit` / `1025` |
| `EMAIL_FROM` | Địa chỉ người gửi email | `noreply@eventcheckin.local` |
| `EMAIL_ENABLE_SSL` | Bật TLS cho SMTP bên ngoài | `false` |
| `SMTP_USERNAME` / `SMTP_PASSWORD` | Tài khoản SMTP bên ngoài (để trống với Mailpit) | *(để trống)* |
| `ASPNETCORE_ENVIRONMENT` | Môi trường ASP.NET Core | `Development` |

Trong ứng dụng .NET, cấu hình RabbitMQ dùng các khóa `RabbitMQ:HostName`, `RabbitMQ:Port`, `RabbitMQ:UserName`, `RabbitMQ:Password`; SMTP dùng `Email:SmtpHost`, `Email:SmtpPort`, `Email:From`, `Email:EnableSsl`, `Email:UserName`, `Email:Password`; connection string dùng `ConnectionStrings:Events`, và audit DB dùng `AuditDatabase:Path`. Các biến môi trường .NET tương ứng dùng dấu gạch dưới kép, ví dụ `RabbitMQ__HostName`. Khi dùng SMTP bên ngoài, đặt `SMTP_HOST`, `SMTP_PORT` cùng `SMTP_USERNAME` và `SMTP_PASSWORD` trong `.env`.

## Cơ sở dữ liệu và logging

- **EventApi**: SQLite gồm Events, Participants, Registrations, OutboxMessages và EmailOutboxMessages.
- **AuditWorker**: SQLite riêng gồm bảng AuditLogs với payload sự kiện gốc.
- Các ứng dụng dùng logging provider mặc định của .NET; log khởi động, kết nối RabbitMQ, publish, nhận và lỗi xử lý có thể theo dõi bằng `docker compose logs`.

## Git và sản phẩm nộp

Lưu thay đổi theo các mốc phát triển có ý nghĩa bằng Git và đẩy repository cùng lịch sử commit lên GitHub. Báo cáo bài tập lớn, sơ đồ kiến trúc và hình minh họa là sản phẩm riêng cần chuẩn bị theo yêu cầu học phần.

Bản thảo báo cáo kỹ thuật và sơ đồ kiến trúc nằm tại [docs/BaoCao.md](./docs/BaoCao.md) và [docs/architecture.mmd](./docs/architecture.mmd). Bản thảo có mục thông tin sinh viên cần điền và nhắc bổ sung ảnh demo trước khi nộp.
