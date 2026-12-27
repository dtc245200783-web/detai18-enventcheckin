# BÁO CÁO BÀI TẬP LỚN

## Phát triển ứng dụng phân tán - Đề tài 18

### Hệ thống đăng ký sự kiện và check-in

> Báo cáo kỹ thuật kèm ảnh demo. Cần bổ sung họ tên sinh viên và giảng viên trước khi nộp chính thức.

| Thông tin | Giá trị |
|---|---|
| Học phần | Phát triển ứng dụng phân tán |
| Đề tài | Hệ thống đăng ký sự kiện và check-in |
| Sinh viên | *(chưa cung cấp)* |
| Mã sinh viên | dtc245200783 |
| Lớp học phần | CNTT k23M |
| Giảng viên | *(chưa cung cấp)* |
| Năm học | 2026 |

## Tóm tắt

Đề tài xây dựng hệ thống đăng ký người tham dự sự kiện, quản lý sức chứa, hủy đăng ký và check-in. Hệ thống chia thành ba tiến trình .NET 10 độc lập: EventApi cung cấp REST API và lưu nghiệp vụ bằng SQLite; DashboardService cung cấp giao diện thống kê realtime bằng SignalR; AuditWorker lưu nhật ký sự kiện độc lập. RabbitMQ Topic Exchange phân phối bản sao sự kiện đến hai subscriber.

Các thành phần được cấu hình và đóng gói bằng Docker Compose. EventApi sử dụng transactional outbox để giữ sự kiện cần publish cùng transaction nghiệp vụ, sau đó thử gửi lại khi broker không khả dụng. Các subscriber dùng durable queue, manual acknowledgement và reconnect khi mất kết nối.

## 1. Bài toán và mục tiêu

Khi tổ chức sự kiện, ban tổ chức cần quản lý danh sách sự kiện, số chỗ còn lại, người đăng ký và trạng thái check-in. Nhiều thành phần cần cùng nhận thông tin cập nhật: API xử lý nghiệp vụ, Dashboard hiển thị thống kê và bộ phận kiểm toán lưu lịch sử.

Mục tiêu của hệ thống:

- Cung cấp REST API để xem sự kiện, đăng ký/hủy và check-in.
- Giữ tính nhất quán dữ liệu đăng ký, sức chứa và mã check-in.
- Phân phối sự kiện bất đồng bộ đến các subscriber độc lập.
- Cập nhật thống kê Dashboard theo thời gian thực.
- Lưu audit log tách biệt với cơ sở dữ liệu nghiệp vụ.
- Cho phép triển khai lại hệ thống bằng Docker Compose và duy trì dữ liệu qua named volumes.

## 2. Yêu cầu và công nghệ

| Hạng mục | Công nghệ/giải pháp |
|---|---|
| Ngôn ngữ và runtime | C#, .NET 10 |
| API | ASP.NET Core Minimal API |
| Dashboard | ASP.NET Core, SignalR, HTML/JavaScript |
| Message broker | RabbitMQ Topic Exchange |
| Email | SMTP; Mailpit làm hộp thư local khi demo |
| Lưu trữ nghiệp vụ | SQLite, Entity Framework Core |
| Lưu audit | SQLite, Microsoft.Data.Sqlite |
| Đóng gói | Dockerfile riêng cho từng service .NET |
| Điều phối local | Docker Compose, Docker network, named volumes |
| Logging | Logging provider mặc định của .NET |
| Kiểm tra API | Endpoint `/health`; OpenAPI trong Development |

## 3. Kiến trúc hệ thống

Sơ đồ triển khai và luồng giao tiếp:

```mermaid
flowchart LR
    Client["Browser / REST client"]
    API["EventApi\nMinimal API\nSQLite + outbox"]
    Broker["RabbitMQ\nTopic exchange: event.topic"]
    Dashboard["DashboardService\nHTTP stats + SignalR"]
    Audit["AuditWorker\nSQLite audit log"]
    EventDb[("events.db\nEvents, Participants,\nRegistrations, OutboxMessages")]
    AuditDb[("audit.db\nAuditLogs")]

    Client -->|"REST / HTTP"| API
    Client <-->|"SignalR /dashboardHub"| Dashboard
    API <-->|"EF Core / SQLite"| EventDb
    API -->|"Persistent publish\nparticipant.*"| Broker
    Broker -->|"dashboard.queue\nmanual ack"| Dashboard
    Broker -->|"audit.queue\nmanual ack"| Audit
    Dashboard -->|"GET /stats\nGET /health"| Client
    Audit -->|"Microsoft.Data.Sqlite"| AuditDb

    subgraph Docker["Docker Compose network"]
        API
        Broker
        Dashboard
        Audit
        EventDb
        AuditDb
    end
```

Mã nguồn sơ đồ Mermaid: [architecture.mmd](./architecture.mmd).

### 3.1. Các thành phần

**EventApi**

- Là ASP.NET Core Minimal API, lắng nghe cổng 8080 trong container và cổng 5080 trên máy host theo mặc định.
- Quản lý Events, Participants và Registrations trong `events.db`.
- Thực thi kiểm tra sức chứa, email trùng trong cùng sự kiện, trạng thái hủy và check-in.
- Ghi message RabbitMQ và email đăng ký vào các outbox trong cùng transaction nghiệp vụ.
- Outbox publisher gửi message lên RabbitMQ và cập nhật trạng thái đã publish khi broker xác nhận.
- Email outbox gửi mã đăng ký qua SMTP; lỗi gửi được ghi log và thử lại.

**RabbitMQ**

- Cung cấp durable topic exchange `event.topic`.
- Các routing key: `participant.registered`, `participant.cancelled`, `participant.checkedin`.
- Hai queue `dashboard.queue` và `audit.queue` bind `participant.*`; mỗi subscriber nhận bản sao độc lập, không chia nhau xử lý.
- Queue durable và message persistent giúp giữ message khi subscriber tạm dừng.

**DashboardService**

- Cung cấp giao diện web, `GET /stats`, `GET /health` và SignalR hub `/dashboardHub`.
- Nhận message từ `dashboard.queue`, cập nhật thống kê trong bộ nhớ và phát `EventUpdated` đến client SignalR.
- Consumer chỉ acknowledge sau khi xử lý thành công; khi gặp lỗi, message được nack và requeue.
- Trang `/` là prototype UX Participant/Admin/Staff, dùng tài khoản demo và `localStorage`; các thao tác prototype không ghi vào database nghiệp vụ. Dashboard SignalR gốc được giữ tại `/realtime.html`.

**AuditWorker**

- Là Worker Service độc lập, nhận message từ `audit.queue`.
- Ghi thời gian, loại sự kiện, thông tin người tham dự và payload gốc vào `audit.db`.
- Acknowledge sau khi lưu thành công; lỗi lưu được ghi log và message được requeue.

## 4. Thiết kế dữ liệu

### 4.1. Cơ sở dữ liệu nghiệp vụ

`events.db` gồm:

- `Events`: tên, địa điểm, thời gian bắt đầu, sức chứa.
- `Participants`: họ tên, email và email chuẩn hóa.
- `Registrations`: liên kết sự kiện/người tham dự, mã đăng ký, trạng thái hủy và check-in.
- `OutboxMessages`: routing key, payload, thời điểm tạo và thời điểm publish.
- `EmailOutboxMessages`: người nhận, tiêu đề, nội dung, thời điểm tạo và thời điểm gửi.

Các unique index giúp ngăn email chuẩn hóa trùng và nhiều registration cho cùng cặp sự kiện/người tham dự. Registration được tái sử dụng khi người tham dự đăng ký lại sau khi đã hủy.

### 4.2. Cơ sở dữ liệu audit

`audit.db` là database độc lập do AuditWorker quản lý, chứa bảng `AuditLogs` và payload gốc nhận từ broker. Việc tách database giúp minh họa subscriber có vòng đời và lưu trữ riêng.

### 4.3. Lưu trữ trong Docker

Docker Compose gắn named volumes cho RabbitMQ, EventApi và AuditWorker. Dữ liệu tồn tại sau khi container được tạo lại. Lệnh `docker compose down -v` sẽ xóa các volume và không nên dùng nếu cần giữ dữ liệu.

## 5. API và quy tắc nghiệp vụ

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/events` | Danh sách sự kiện và số chỗ còn lại |
| GET | `/events/{id}` | Chi tiết sự kiện |
| POST | `/events/{id}/registrations` | Tạo đăng ký bằng họ tên/email |
| GET | `/registrations/{id}` | Xem đăng ký |
| DELETE | `/registrations/{id}` | Hủy đăng ký |
| POST | `/registrations/{id}/checkin` | Check-in bằng mã đăng ký |
| GET | `/events/{id}/registrations` | Danh sách registration của sự kiện |
| GET | `/health` | Kiểm tra EventApi đang hoạt động |
| GET | `/stats` | Thống kê của DashboardService |
| GET | `/health` | Kiểm tra DashboardService đang hoạt động |

Quy tắc chính:

- Không cho đăng ký nếu sự kiện đã hết chỗ hoặc email đã có registration đang hoạt động.
- Sau khi đăng ký, mã đăng ký được gửi qua email; trong Compose, email được xem tại giao diện Mailpit trên cổng 8025.
- Email được chuẩn hóa để so sánh không phân biệt hoa/thường.
- Mỗi registration có mã check-in riêng.
- Không cho check-in registration đã hủy hoặc đã check-in; không cho hủy sau check-in.
- Hủy registration giải phóng chỗ; người tham dự có thể đăng ký lại.

Các request mẫu được lưu trong [EventApi.http](../src/EventApi/EventApi.http).

## 6. Giao tiếp phân tán và khả năng phục hồi

### 6.1. Luồng publish

1. EventApi xử lý yêu cầu đăng ký, hủy hoặc check-in.
2. Thay đổi nghiệp vụ và outbox record được lưu trong cùng transaction SQLite.
3. Background service đọc các outbox record chưa publish.
4. Publisher khai báo exchange/queue/binding nếu cần, gửi persistent message với publisher confirms.
5. Khi broker xác nhận publish, outbox record được đánh dấu đã gửi.
6. Nếu kết nối hoặc publish lỗi, outbox vẫn được giữ và worker thử lại.

Transactional outbox tránh tình huống dữ liệu nghiệp vụ đã commit nhưng message bị mất do broker tạm thời không sẵn sàng. Cơ chế này có thể gửi lại một message nếu tiến trình dừng sau khi broker nhận message nhưng trước khi cập nhật `PublishedAt`; do đó hệ thống hướng tới giao nhận ít nhất một lần, không tuyên bố exactly-once.

Email đăng ký cũng được ghi vào `EmailOutboxMessages` cùng transaction với registration. Worker SMTP gửi các email đang chờ và cập nhật `SentAt` sau khi SMTP chấp nhận thư; lỗi được ghi log và thử lại. Với Docker Compose, Mailpit nhận email thử nghiệm và hiển thị chúng tại <http://localhost:8025>, không chuyển tiếp ra ngoài.

### 6.2. Luồng consume

1. Mỗi service khai báo durable queue và bind vào topic exchange.
2. Consumer nhận message với manual acknowledgement.
3. Acknowledge sau khi xử lý thành công.
4. Khi lỗi xử lý, consumer ghi log và nack với requeue.
5. Khi mất kết nối RabbitMQ, service ghi log, tạo lại connection/channel và đăng ký consumer sau khoảng chờ retry.
6. Docker Compose dùng `restart: unless-stopped`; lúc khởi động ban đầu, các service phụ thuộc vào trạng thái healthy của RabbitMQ.

## 7. Cấu hình và triển khai

### 7.1. Cấu hình

- Mỗi service có `appsettings.json` làm cấu hình local mặc định.
- Biến môi trường override cấu hình .NET, ví dụ `RabbitMQ__HostName`, `ConnectionStrings__Events` và `AuditDatabase__Path`.
- Docker Compose dùng service name `rabbitmq` bên trong network; không dùng `localhost` để các container gọi nhau.
- `.env.example` minh họa các cổng và thông tin RabbitMQ cho môi trường phát triển. Cần thay mật khẩu trước khi sử dụng ngoài môi trường local.

### 7.2. Chạy bằng Docker

```powershell
Copy-Item .env.example .env
docker compose up --build -d
docker compose ps
docker compose logs -f event-api dashboard-service audit-worker
```

Mặc định:

- API: <http://localhost:5080>
- Dashboard: <http://localhost:5081>
- Hộp thư thử nghiệm Mailpit: <http://localhost:8025>
- RabbitMQ Management: <http://localhost:15672>
- OpenAPI: <http://localhost:5080/openapi/v1.json>

Chi tiết cài đặt nằm trong [README.md](../README.md).

### 7.3. Chạy trực tiếp bằng .NET SDK

Khởi động RabbitMQ trước, sau đó chạy riêng từng service:

```powershell
dotnet run --project src\EventApi
dotnet run --project src\DashboardService
dotnet run --project src\AuditWorker
```

## 8. Logging, kiểm thử và kết quả

Các service ghi log các mốc khởi động, đăng ký consumer, publish outbox, lưu audit và lỗi kết nối/xử lý. Có thể theo dõi log container bằng `docker compose logs`.

Các kiểm tra đã thực hiện trong quá trình hoàn thiện mã nguồn:

- `dotnet build EventCheckin.slnx --no-restore`: thành công, không warning/error.
- `docker compose config -q`: cấu hình Compose hợp lệ.
- API `/health` trả HTTP 200.
- Đã thử tạo và hủy registration khi RabbitMQ ngừng hoạt động; request nghiệp vụ vẫn thành công và sự kiện nằm trong outbox.
- Sau khi RabbitMQ hoạt động lại, hai message đang chờ được publish và thấy trong `dashboard.queue`/`audit.queue`.

**Kết quả chạy Docker Compose:** các container khởi động, RabbitMQ đạt trạng thái healthy, EventApi và Dashboard trả HTTP 200 ở endpoint `/health`. Luồng đăng ký và check-in cập nhật thống kê Dashboard; AuditWorker ghi log đã lưu cả hai sự kiện. Email đăng ký được ghi vào email outbox; khi chạy Compose, có thể xem email tại Mailpit trên cổng 8025. Khi dừng RabbitMQ, tạo đăng ký rồi khởi động broker lại, subscriber kết nối lại và Dashboard nhận sự kiện đang chờ.

### 8.1. Ảnh demo

Dashboard nhận hai sự kiện đăng ký và check-in realtime qua RabbitMQ/SignalR:

![Dashboard realtime sau đăng ký và check-in](./dashboard-demo.png)

Mailpit hiển thị email gửi mã đăng ký cho người tham dự:

![Email chứa mã đăng ký trong Mailpit](./email-demo.png)

Các ảnh được chụp từ lần chạy Docker Compose với dữ liệu demo `Demo Attendee`. Trước khi nộp chính thức, cần thay thông tin demo nếu yêu cầu học phần không cho phép dùng dữ liệu minh họa và bổ sung họ tên sinh viên/giảng viên còn thiếu. Windows Application Control trước đây đã chặn chạy trực tiếp một số DLL .NET; triển khai Docker Compose đã được kiểm tra thay thế.

### 8.2. Giao diện prototype Participant/Admin/Staff

Prototype có các luồng khám phá và đăng ký sự kiện, quản lý sự kiện và đăng ký, thống kê/báo cáo, cùng quầy check-in tra cứu mã và ngăn check-in trùng. Ba vai trò dùng tài khoản demo; dữ liệu giao diện chỉ lưu trong `localStorage`, không thay thế xác thực hoặc dữ liệu của EventApi.

**Người tham gia — trang chủ và sự kiện nổi bật:**

![Giao diện prototype người tham gia](./prototype-participant.png)

**Quản trị viên — dashboard, thống kê và đăng ký gần đây:**

![Giao diện prototype quản trị viên](./prototype-admin.png)

**Nhân viên — chọn sự kiện và quầy quét/tra cứu vé:**

![Giao diện prototype nhân viên check-in](./prototype-staff-checkin.png)

## 9. Đánh giá và hướng phát triển

### Ưu điểm

- Các tiến trình được tách độc lập và giao tiếp qua REST, RabbitMQ và SignalR.
- Outbox giúp không mất message khi broker tạm thời dừng.
- Durable queue, persistent message, manual acknowledgement và reconnect hỗ trợ phục hồi hợp lý.
- Cấu hình phụ thuộc môi trường được tách khỏi source code; dữ liệu có named volumes.
- Dashboard và AuditWorker nhận bản sao message độc lập qua hai queue riêng.

### Hạn chế và cải tiến

- Thống kê Dashboard hiện lưu trong bộ nhớ; restart Dashboard sẽ khởi tạo lại thống kê, dù message chưa acknowledge vẫn có thể được broker giao lại.
- Consumer hoạt động theo ít nhất một lần; cần bổ sung idempotency key và kiểm soát duplicate nếu cần đảm bảo xử lý lặp an toàn.
- SQLite phù hợp demo/lớp học và tải nhỏ; triển khai nhiều bản EventApi cần cân nhắc database server và concurrency/distributed locking.
- Có thể bổ sung dead-letter queue, retry có backoff, correlation ID, health check phụ thuộc broker/database, authentication/authorization và test tự động.
- Dashboard/API hiện dùng CORS mở cho demo; cần giới hạn origin trước khi triển khai thật.

## 10. Repository và sản phẩm nộp

Mã nguồn và lịch sử commit được lưu trong repository GitHub của đề tài. Trước ngày nộp, cần bảo đảm phiên bản trên máy khớp với commit đã push, đồng thời bổ sung ảnh minh họa và thông tin sinh viên vào bản báo cáo.
