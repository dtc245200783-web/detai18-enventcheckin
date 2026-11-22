# Đề tài 18 - Hệ thống đăng ký sự kiện và check-in

Hệ thống mẫu dùng **.NET 10, ASP.NET Core Minimal API, SQLite, RabbitMQ Topic Exchange và SignalR**. Có ba tiến trình độc lập:

- **EventApi**: quản lý sự kiện, người tham dự, lượt đăng ký/check-in trong SQLite và publish thông điệp.
- **DashboardService**: nhận bản sao thông điệp qua `dashboard.queue`, cập nhật thống kê/nhật ký và đẩy realtime qua SignalR.
- **AuditWorker**: nhận cùng thông điệp qua `audit.queue` và lưu nhật ký độc lập vào SQLite (`data\audit.db`).

Hai queue được bind riêng vào `event.topic` với routing key `participant.*`; vì vậy mỗi subscriber nhận được mọi sự kiện, không chia nhau xử lý.

## Yêu cầu

- .NET SDK 10
- Docker Desktop đang chạy

## Chạy hệ thống

Từ thư mục gốc:

```powershell
docker compose up -d
```

RabbitMQ Management: <http://localhost:15672> (`guest` / `guest`).

Mở ba terminal tại thư mục gốc:

```powershell
dotnet run --project src\EventApi
dotnet run --project src\DashboardService
dotnet run --project src\AuditWorker
```

Dashboard: <http://localhost:5081>
OpenAPI: <http://localhost:5080/openapi/v1.json>

API và subscribers đọc cấu hình RabbitMQ từ `RabbitMQ:HostName`, `RabbitMQ:Port`, `RabbitMQ:UserName`, `RabbitMQ:Password` (có thể đặt bằng biến môi trường `RabbitMQ__HostName`, v.v.). Mặc định dùng `localhost:5672`, `guest` / `guest`.

## REST API

Các sự kiện mẫu được tạo khi EventApi chạy lần đầu. Có thể dùng trực tiếp các request trong [EventApi.http](./src/EventApi/EventApi.http).

| Method | Endpoint | Chức năng |
|---|---|---|
| GET | `/events` | Danh sách sự kiện và sức chứa còn lại |
| GET | `/events/{id}` | Chi tiết sự kiện |
| POST | `/events/{id}/registrations` | Đăng ký bằng họ tên/email |
| GET | `/registrations/{id}` | Xem thông tin lượt đăng ký |
| DELETE | `/registrations/{id}` | Hủy đăng ký |
| POST | `/registrations/{id}/checkin` | Check-in bằng mã đăng ký trong JSON body |
| GET | `/events/{id}/registrations` | Danh sách người tham dự, gồm trạng thái hủy/check-in |

Đăng ký:

```http
POST http://localhost:5080/events/1/registrations
Content-Type: application/json

{"participantName":"Nguyen Van An","email":"an@example.com"}
```

Check-in bằng mã trả về ở bước đăng ký:

```http
POST http://localhost:5080/registrations/1/checkin
Content-Type: application/json

{"registrationCode":"EV0123456789"}
```

Hệ thống kiểm tra email trùng không phân biệt hoa-thường trong cùng sự kiện, sức chứa, mã check-in, check-in lặp và hủy sau check-in. Hủy đăng ký giải phóng chỗ; người đã hủy có thể đăng ký lại.

## Pub/Sub và realtime

- Topic exchange: `event.topic`
- Routing keys: `participant.registered`, `participant.cancelled`, `participant.checkedin`
- Message chứa tên sự kiện `ParticipantRegistered`, `ParticipantCancelled` hoặc `ParticipantCheckedIn`, thông tin người tham dự và thời điểm UTC.
- `dashboard.queue` -> thống kê và SignalR hub `/dashboardHub`; endpoint trạng thái: `GET /stats`.
- `audit.queue` -> lưu lịch sử trong `data\audit.db` (tính từ thư mục làm việc) hoặc đường dẫn cấu hình `AuditDatabase:Path`.

## Cơ sở dữ liệu

- `EventApi`: `events.db`, gồm Events, Participants và Registrations với quan hệ khóa ngoại và chỉ mục duy nhất.
- `AuditWorker`: SQLite riêng gồm bảng `AuditLogs` với thời gian, loại sự kiện, thông tin người tham dự và payload gốc.

SQLite được tạo tự động khi mỗi dịch vụ khởi động lần đầu. Nếu đang dùng cơ sở dữ liệu cũ từ bản mẫu trước, hãy sao lưu rồi xóa `events.db` để tạo lại schema mới.
