const storeKeys = {
  events: "eventcheckin.prototype.events",
  registrations: "eventcheckin.prototype.registrations",
  accounts: "eventcheckin.prototype.accounts"
};

const demoAccounts = [
  { id: "demo-participant", name: "Nguyễn Minh Anh", email: "participant@demo.local", password: "demo123", role: "participant" },
  { id: "demo-admin", name: "Quản trị viên", email: "admin@demo.local", password: "demo123", role: "admin" },
  { id: "demo-staff", name: "Lê Hải Nam", email: "staff@demo.local", password: "demo123", role: "staff" }
];

const initialEvents = [
  {
    id: "EV-2027-001",
    name: "Ngày hội công nghệ sáng tạo",
    category: "Công nghệ",
    date: "2027-03-14",
    time: "08:00",
    location: "Trung tâm Hội nghị Riverside",
    capacity: 240,
    description: "Một ngày gặp gỡ cộng đồng công nghệ với các phiên chia sẻ về sản phẩm số, AI và khởi nghiệp.",
    status: "open"
  },
  {
    id: "EV-2027-002",
    name: "Workshop thiết kế sản phẩm số",
    category: "Workshop",
    date: "2027-03-21",
    time: "13:30",
    location: "Không gian sáng tạo The Hatch",
    capacity: 80,
    description: "Thực hành khám phá vấn đề, tạo prototype và kiểm thử trải nghiệm người dùng.",
    status: "open"
  },
  {
    id: "EV-2027-003",
    name: "Đêm nhạc bên sông",
    category: "Âm nhạc",
    date: "2027-04-02",
    time: "19:00",
    location: "Công viên Bến Bạch Đằng",
    capacity: 500,
    description: "Không gian âm nhạc ngoài trời với các nghệ sĩ trẻ và khu vực giao lưu cộng đồng.",
    status: "open"
  },
  {
    id: "EV-2027-004",
    name: "Ngày hội kết nối nghề nghiệp",
    category: "Cộng đồng",
    date: "2027-04-15",
    time: "09:00",
    location: "Sảnh A, Campus Innovation",
    capacity: 160,
    description: "Kết nối sinh viên, nhà tuyển dụng và các nhóm dự án trong một ngày hội nghề nghiệp.",
    status: "open"
  }
];

const initialRegistrations = [
  { id: "REG-1001", eventId: "EV-2027-001", userId: "demo-participant", name: "Nguyễn Minh Anh", email: "participant@demo.local", code: "EV8F9C27AB1", status: "confirmed", checkedIn: false, createdAt: "2026-12-12T08:30:00.000Z" },
  { id: "REG-1002", eventId: "EV-2027-002", userId: "person-02", name: "Trần Gia Bảo", email: "bao@example.com", code: "EV12D9A21CD", status: "confirmed", checkedIn: true, checkedInAt: "2026-12-18T09:10:00.000Z", createdAt: "2026-12-11T10:00:00.000Z" },
  { id: "REG-1003", eventId: "EV-2027-003", userId: "person-03", name: "Phạm Khánh Linh", email: "linh@example.com", code: "EV93AA821EF", status: "confirmed", checkedIn: false, createdAt: "2026-12-17T14:20:00.000Z" },
  { id: "REG-1004", eventId: "EV-2027-004", userId: "person-04", name: "Võ Nhật Hạ", email: "ha@example.com", code: "EV51B8D10CC", status: "cancelled", checkedIn: false, createdAt: "2026-12-16T11:15:00.000Z" },
  { id: "REG-1005", eventId: "EV-2027-004", userId: "person-05", name: "Đặng Hoàng Phúc", email: "phuc@example.com", code: "EV33B2C48FA", status: "pending", checkedIn: false, createdAt: "2026-12-19T08:40:00.000Z" }
];

const navigation = {
  participant: [
    ["home", "Trang chủ", "⌂"],
    ["events", "Sự kiện", "◫"],
    ["tickets", "Vé của tôi", "▤"],
    ["history", "Lịch sử đăng ký", "◷"],
    ["profile", "Hồ sơ cá nhân", "◎"]
  ],
  admin: [
    ["admin", "Dashboard", "⌂"],
    ["eventsAdmin", "Quản lý sự kiện", "◫"],
    ["attendees", "Người tham gia", "♙"],
    ["registrationsAdmin", "Đăng ký", "▤"],
    ["checkins", "Theo dõi check-in", "✓"],
    ["staff", "Quản lý nhân viên", "♧"],
    ["reports", "Thống kê & báo cáo", "▥"],
    ["settings", "Cài đặt hệ thống", "⚙"]
  ],
  staff: [
    ["desk", "Quầy check-in", "⌖"],
    ["checked", "Danh sách đã đến", "✓"],
    ["historyStaff", "Lịch sử check-in", "◷"]
  ]
};

const roleNames = { participant: "Người tham gia", admin: "Quản trị viên", staff: "Nhân viên check-in" };
const modal = document.getElementById("modal");
const toastBox = document.getElementById("toast");
const app = document.getElementById("app");
let events = loadStore(storeKeys.events, initialEvents);
let registrations = loadStore(storeKeys.registrations, initialRegistrations);
let accounts = loadStore(storeKeys.accounts, demoAccounts);
let settings = loadStore("eventcheckin.prototype.settings", {
  systemName: "EventCheckin",
  defaultCapacity: 100,
  registrationsEnabled: true,
  emailNotifications: true
});
let page = "login";
let loginMode = "login";
let selectedEventId = events[0]?.id;
let pendingCheckinId = null;
let toastTimer;
let cameraStream = null;
let cameraFrame = 0;

function loadStore(key, fallback) {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : structuredClone(fallback);
}

function saveStore() {
  localStorage.setItem(storeKeys.events, JSON.stringify(events));
  localStorage.setItem(storeKeys.registrations, JSON.stringify(registrations));
  localStorage.setItem(storeKeys.accounts, JSON.stringify(accounts));
  localStorage.setItem("eventcheckin.prototype.settings", JSON.stringify(settings));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[character]);
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
}

function formatDate(value, options = { day: "2-digit", month: "short", year: "numeric" }) {
  if (!value) return "Chưa cập nhật";
  return new Intl.DateTimeFormat("vi-VN", options).format(new Date(value));
}

function dateParts(value) {
  const date = new Date(`${value}T00:00:00`);
  return {
    day: new Intl.DateTimeFormat("vi-VN", { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat("vi-VN", { month: "short" }).format(date).replace(".", "")
  };
}

function activeForEvent(eventId) {
  return registrations.filter(registration => registration.eventId === eventId && registration.status !== "cancelled");
}

function checkedInForEvent(eventId) {
  return activeForEvent(eventId).filter(registration => registration.checkedIn);
}

function eventById(eventId) {
  return events.find(event => event.id === eventId);
}

function currentUser() {
  const userId = sessionStorage.getItem("eventcheckin.prototype.user");
  return accounts.find(account => account.id === userId);
}

function defaultPage(role) {
  return role === "participant" ? "home" : role === "admin" ? "admin" : "desk";
}

function toast(message) {
  toastBox.textContent = message;
  toastBox.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove("show"), 2700);
}

function stopCamera() {
  if (cameraFrame) cancelAnimationFrame(cameraFrame);
  cameraFrame = 0;
  cameraStream?.getTracks().forEach(track => track.stop());
  cameraStream = null;
  const video = document.getElementById("qr-video");
  if (video) video.srcObject = null;
}

function renderLogin() {
  const signingUp = loginMode === "signup";
  app.innerHTML = `
    <main class="login-page">
      <section class="login-art">
        <a class="brand" href="/" aria-label="EventCheckin">
          <span class="brand-mark">E</span>
          <span><span class="brand-name">${escapeHtml(settings.systemName.toLowerCase())}</span><span class="brand-caption">Gặp gỡ. Kết nối. Tham gia.</span></span>
        </a>
        <div class="login-art-copy">
          <div class="eyebrow">Mỗi sự kiện, một kết nối mới</div>
          <h1>Những trải nghiệm đáng nhớ bắt đầu từ đây.</h1>
          <p>Khám phá sự kiện thú vị, giữ vé của bạn gọn gàng và để mọi khâu check-in diễn ra thật nhẹ nhàng.</p>
        </div>
        <div class="login-footer">${escapeHtml(settings.systemName.toUpperCase())} · BẢN GIAO DIỆN DEMO</div>
      </section>
      <section class="login-content">
        <div class="eyebrow">${signingUp ? "Bắt đầu hành trình" : "Chào mừng trở lại"}</div>
        <h2>${signingUp ? "Tạo tài khoản demo" : "Đăng nhập EventCheckin"}</h2>
        <p>${signingUp ? "Tạo hồ sơ người tham gia để lưu các sự kiện đã đăng ký." : "Đăng nhập bằng tài khoản demo hoặc chọn nhanh một vai trò bên dưới."}</p>
        <form class="login-form" id="${signingUp ? "signup-form" : "login-form"}">
          ${signingUp ? `<div class="field"><label for="signup-name">Họ và tên</label><input class="form-control" id="signup-name" name="name" required autocomplete="name" placeholder="Tên của bạn"></div>` : ""}
          <div class="field"><label for="login-email">Email</label><input class="form-control" id="login-email" name="email" type="email" required autocomplete="email" placeholder="you@example.com" ${signingUp ? "" : "value=\"participant@demo.local\""}></div>
          <div class="field"><label for="login-password">Mật khẩu demo</label><input class="form-control" id="login-password" name="password" type="password" required autocomplete="${signingUp ? "new-password" : "current-password"}" placeholder="Tối thiểu 6 ký tự" ${signingUp ? "" : "value=\"demo123\""}></div>
          <button class="btn btn-accent" type="submit">${signingUp ? "Tạo tài khoản" : "Đăng nhập"} <span aria-hidden="true">→</span></button>
        </form>
        ${signingUp ? "" : `<div class="login-divider">Hoặc thử nhanh</div>
        <div class="demo-logins">
          <button class="demo-login" type="button" data-action="demo-login" data-role="participant">Người tham gia<br><span class="muted">participant</span></button>
          <button class="demo-login" type="button" data-action="demo-login" data-role="admin">Quản trị viên<br><span class="muted">admin</span></button>
          <button class="demo-login" type="button" data-action="demo-login" data-role="staff">Nhân viên<br><span class="muted">staff</span></button>
        </div>`}
        <div class="login-switch">${signingUp ? "Đã có tài khoản demo?" : "Bạn là người tham gia mới?"}
          <button type="button" data-action="${signingUp ? "show-login" : "show-signup"}">${signingUp ? "Đăng nhập" : "Tạo hồ sơ demo"}</button>
        </div>
        <div class="access-note">Prototype giao diện: tài khoản và dữ liệu lưu trên trình duyệt này, không phải hệ thống xác thực thật. Mật khẩu demo chung: <strong>demo123</strong>.</div>
      </section>
    </main>`;
}

function renderShell(user) {
  const items = navigation[user.role] ?? navigation.participant;
  if (!items.some(item => item[0] === page)) page = defaultPage(user.role);
  const activeItem = items.find(item => item[0] === page);
  const initials = user.name.trim().split(/\s+/).slice(-2).map(part => part[0]).join("").toUpperCase();
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" href="#" data-action="navigate" data-page="${defaultPage(user.role)}">
          <span class="brand-mark">E</span>
          <span><span class="brand-name">${escapeHtml(settings.systemName.toLowerCase())}</span><span class="brand-caption">Quản lý sự kiện dễ dàng</span></span>
        </a>
        <div class="side-label">${escapeHtml(roleNames[user.role])}</div>
        <nav class="nav-list" aria-label="Điều hướng chính">${renderNavItems(items)}</nav>
        <div class="sidebar-bottom">
          <div class="prototype-note"><strong>Chế độ prototype</strong><span>Dữ liệu mẫu được lưu cục bộ trên trình duyệt. Không dùng tài khoản demo cho dữ liệu thật.</span></div>
          <div class="side-account">
            <div class="avatar">${escapeHtml(initials)}</div>
            <div class="side-account-copy"><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(roleNames[user.role])}</span></div>
            <button class="icon-button" type="button" title="Đăng xuất" aria-label="Đăng xuất" data-action="logout">↪</button>
          </div>
        </div>
      </aside>
      <div class="main-area">
        <header class="topbar">
          <div class="crumb">${escapeHtml(settings.systemName)} <span aria-hidden="true">/</span> <strong>${escapeHtml(activeItem?.[1] ?? "")}</strong></div>
          <div class="top-actions">
            ${user.role === "admin" ? `<a class="live-link" href="/realtime.html" target="_blank" rel="noreferrer">Dashboard realtime ↗</a>` : ""}
            <span class="prototype-badge">● BẢN DEMO CỤC BỘ</span>
            <div class="user-chip"><div class="avatar">${escapeHtml(initials)}</div><span class="user-chip-name">${escapeHtml(user.name)}</span></div>
            <button class="icon-button" type="button" title="Đăng xuất" aria-label="Đăng xuất" data-action="logout">↪</button>
          </div>
        </header>
        <nav class="mobile-menu" aria-label="Điều hướng nhanh">${renderNavItems(items)}</nav>
        <main class="content" id="page-content">${renderPage(user)}</main>
      </div>
    </div>`;
}

function renderNavItems(items) {
  return items.map(([key, label, icon]) => `
    <button class="nav-link ${page === key ? "active" : ""}" type="button" data-action="navigate" data-page="${key}">
      <span class="nav-icon" aria-hidden="true">${icon}</span><span>${label}</span>
    </button>`).join("");
}

function pageHeading(title, subtitle, action = "") {
  return `<div class="page-heading"><div><div class="eyebrow">EventCheckin · Prototype</div><h1>${title}</h1><p class="subheading">${subtitle}</p></div>${action}</div>`;
}

function statCard(label, value, foot, tone = "") {
  return `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon ${tone}" aria-hidden="true">✦</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></article>`;
}

function renderPage(user) {
  const views = {
    home: renderParticipantHome,
    events: renderParticipantEvents,
    tickets: renderParticipantTickets,
    history: renderParticipantHistory,
    profile: renderProfile,
    admin: renderAdminOverview,
    eventsAdmin: renderAdminEvents,
    attendees: renderAdminAttendees,
    registrationsAdmin: renderAdminRegistrations,
    checkins: renderAdminCheckins,
    staff: renderAdminStaff,
    reports: renderAdminReports,
    settings: renderAdminSettings,
    desk: renderStaffDesk,
    checked: renderStaffChecked,
    historyStaff: renderStaffHistory
  };
  return (views[page] ?? renderParticipantHome)(user);
}

function eventCard(event) {
  const parts = dateParts(event.date);
  const booked = activeForEvent(event.id).length;
  const remaining = Math.max(0, Number(event.capacity) - booked);
  return `
    <article class="event-card filter-card" data-category="${escapeHtml(event.category)}" data-search-text="${escapeHtml(`${event.name} ${event.category} ${event.location}`.toLowerCase())}">
      <div class="event-cover tone-${(events.indexOf(event) % 4) + 1}"><span class="cover-tag">${escapeHtml(event.category)}</span></div>
      <div class="event-card-body">
        <h3>${escapeHtml(event.name)}</h3>
        <div class="event-meta"><span>◷ ${escapeHtml(parts.day)} ${escapeHtml(parts.month)} · ${escapeHtml(event.time)}</span><span>⌖ ${escapeHtml(event.location)}</span></div>
        <div class="event-card-footer"><span class="capacity"><strong>${remaining}</strong> chỗ còn lại</span>
          <button class="btn btn-light btn-small" type="button" data-action="view-event" data-id="${escapeHtml(event.id)}">Chi tiết</button></div>
      </div>
    </article>`;
}

function renderParticipantHome(user) {
  const mine = registrations.filter(item => item.userId === user.id && item.status !== "cancelled");
  const featured = events.find(event => event.status === "open") ?? events[0];
  const nextEvents = events.filter(event => event.status === "open").slice(0, 3);
  const featuredParts = featured ? dateParts(featured.date) : { day: "", month: "" };
  return `
    <section class="hero">
      <div class="hero-copy"><div class="eyebrow">Lịch của bạn đang chờ một dấu mốc</div>
        <h1>Chào ${escapeHtml(user.name.split(" ").slice(-1)[0])}, hôm nay mình đi đâu?</h1>
        <p>Tìm một sự kiện hợp gu, đăng ký trong vài bước và giữ vé ngay trong tài khoản của bạn.</p>
        <button class="btn btn-accent" type="button" data-action="navigate" data-page="events">Khám phá sự kiện <span aria-hidden="true">→</span></button>
      </div>
      ${featured ? `<div class="hero-art" aria-hidden="true"><div class="hero-sun"></div><div class="hero-orbit"></div><div class="hero-card">
        <div class="hero-card-top"><span>EVENT SPOTLIGHT</span><span>✦</span></div>
        <div class="hero-card-date">${escapeHtml(featuredParts.day)} ${escapeHtml(featuredParts.month)} · ${escapeHtml(featured.time)}</div>
        <strong>${escapeHtml(featured.name)}</strong>
        <div class="hero-card-bottom"><span>${escapeHtml(featured.category)}</span><span>${activeForEvent(featured.id).length}/${featured.capacity} chỗ</span></div>
      </div></div>` : ""}
    </section>
    <div class="section-head"><h2>Không gian của bạn</h2><button class="text-link" type="button" data-action="navigate" data-page="tickets">Xem vé của tôi →</button></div>
    <section class="stats-grid">
      ${statCard("Vé đang có", mine.length, "Sự kiện bạn đã xác nhận", "mint")}
      ${statCard("Đã check-in", mine.filter(item => item.checkedIn).length, "Dấu mốc bạn đã tham gia", "blue")}
      ${statCard("Sắp diễn ra", mine.filter(item => !item.checkedIn).length, "Đừng quên lịch hẹn nhé", "amber")}
      ${statCard("Sự kiện mở", events.filter(event => event.status === "open").length, "Có thể đăng ký ngay", "coral")}
    </section>
    <div class="section-head"><h2>Sự kiện nổi bật</h2><button class="text-link" type="button" data-action="navigate" data-page="events">Tất cả sự kiện →</button></div>
    <section class="event-grid">${nextEvents.map(eventCard).join("") || `<div class="empty-state">Hiện chưa có sự kiện mở đăng ký.</div>`}</section>`;
}

function renderParticipantEvents() {
  const openEvents = events.filter(event => event.status === "open");
  return `${pageHeading("Tìm sự kiện của bạn", "Những trải nghiệm mới, được chọn lọc cho lịch trình sắp tới.")}
    <div class="toolbar" style="margin-bottom:16px"><label class="search-wrap"><span class="search-symbol" aria-hidden="true">⌕</span><input class="search-field" type="search" placeholder="Tìm tên, chủ đề hoặc địa điểm..." data-filter-input></label>
      <select class="select-field" data-category-filter><option value="">Tất cả chủ đề</option>${[...new Set(openEvents.map(event => event.category))].map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join("")}</select>
      <span class="subheading">${openEvents.length} sự kiện đang mở</span>
    </div>
    <section class="event-grid" id="event-results">${openEvents.map(eventCard).join("") || `<div class="empty-state">Chưa có sự kiện phù hợp.</div>`}</section>`;
}

function renderParticipantTickets(user) {
  const mine = registrations.filter(item => item.userId === user.id && item.status !== "cancelled");
  return `${pageHeading("Vé tham gia", "Mã vé luôn sẵn sàng để bạn check-in tại sự kiện.")}
    ${mine.length ? `<section class="dashboard-columns">${mine.map(registration => ticketCard(registration)).join("")}</section>` : emptyPanel("Chưa có vé nào", "Đăng ký một sự kiện để vé xuất hiện tại đây.", "events")}`;
}

function ticketCard(registration) {
  const event = eventById(registration.eventId);
  if (!event) return "";
  const parts = dateParts(event.date);
  return `<article class="ticket">
    <div class="ticket-top"><div class="ticket-brand"><span>EventCheckin · Admit one</span><span>${registration.checkedIn ? `<span class="status">Đã tham gia</span>` : `<span class="status pending">Chưa check-in</span>`}</span></div>
      <div class="eyebrow" style="margin-top:18px">${escapeHtml(event.category)}</div><h2>${escapeHtml(event.name)}</h2><p class="subheading">${escapeHtml(parts.day)} ${escapeHtml(parts.month)} ${escapeHtml(event.date.slice(0, 4))} · ${escapeHtml(event.time)} · ${escapeHtml(event.location)}</p>
    </div>
    <div class="ticket-bottom">
      <div><div class="ticket-code"><span>MÃ ĐĂNG KÝ / CHECK-IN</span><strong>${escapeHtml(registration.code)}</strong></div>
        <div class="ticket-actions"><button class="btn btn-light btn-small" type="button" data-action="copy-code" data-code="${escapeHtml(registration.code)}">Sao chép mã</button>
          <button class="btn btn-light btn-small" type="button" data-action="print-ticket" data-id="${escapeHtml(registration.id)}">In vé</button></div></div>
      <div class="ticket-person"><div><span>Người tham gia</span><strong>${escapeHtml(registration.name)}</strong></div><div><span>Email</span><strong>${escapeHtml(registration.email)}</strong></div><div><span>Mã vé</span><strong>${escapeHtml(registration.id)}</strong></div><div><span>Trạng thái</span><strong>${registration.checkedIn ? "Đã check-in" : "Đã xác nhận"}</strong></div></div>
    </div>
  </article>`;
}

function renderParticipantHistory(user) {
  const mine = registrations.filter(item => item.userId === user.id);
  return `${pageHeading("Lịch sử đăng ký", "Theo dõi các sự kiện đã đăng ký, đã tham gia hoặc đã hủy.")}
    ${mine.length ? `<div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Sự kiện</th><th>Mã đăng ký</th><th>Ngày đăng ký</th><th>Trạng thái</th><th>Check-in</th><th></th></tr></thead><tbody>${mine.map(registrationRow).join("")}</tbody></table></div></div>` : emptyPanel("Chưa có lịch sử", "Các lượt đăng ký của bạn sẽ được lưu tại đây.", "events")}`;
}

function registrationRow(registration, admin = false) {
  const event = eventById(registration.eventId);
  const statusLabel = registration.status === "cancelled" ? "Đã hủy" : registration.status === "pending" ? "Chờ xác nhận" : "Đã xác nhận";
  const statusClass = registration.status === "cancelled" ? "cancelled" : registration.status === "pending" ? "pending" : "";
  const actions = registration.status === "cancelled" ? "" : admin
    ? `${registration.status === "pending" ? `<button class="btn btn-light btn-small" type="button" data-action="confirm-registration" data-id="${escapeHtml(registration.id)}">Xác nhận</button> ` : ""}<button class="btn btn-danger btn-small" type="button" data-action="cancel-admin-registration" data-id="${escapeHtml(registration.id)}">Hủy</button>`
    : `<button class="btn btn-light btn-small" type="button" data-action="view-ticket" data-id="${escapeHtml(registration.id)}">Xem vé</button>${registration.checkedIn ? "" : ` <button class="btn btn-danger btn-small" type="button" data-action="cancel-registration" data-id="${escapeHtml(registration.id)}">Hủy</button>`}`;
  return `<tr class="filter-row"><td><strong>${escapeHtml(event?.name ?? "Sự kiện đã xóa")}</strong><span class="table-sub">${escapeHtml(event?.location ?? "")}</span></td>
    ${admin ? `<td><strong>${escapeHtml(registration.name)}</strong><span class="table-sub">${escapeHtml(registration.email)}</span></td>` : ""}
    <td>${escapeHtml(registration.code)}</td><td>${formatDate(registration.createdAt)}</td><td><span class="status ${statusClass}">${statusLabel}</span></td>
    <td><span class="status ${registration.checkedIn ? "" : "neutral"}">${registration.checkedIn ? "Đã check-in" : "Chưa đến"}</span></td><td>${actions}</td></tr>`;
}

function renderProfile(user) {
  return `${pageHeading("Hồ sơ cá nhân", "Cập nhật thông tin liên hệ dùng cho vé tham gia.")}
    <div class="panel" style="max-width:760px"><div class="panel-head"><div><h2>Thông tin của bạn</h2><p>Trong prototype, dữ liệu được lưu trên trình duyệt hiện tại.</p></div><div class="avatar">${escapeHtml(user.name.slice(0, 1))}</div></div>
      <form id="profile-form" class="form-grid">
        <div class="field"><label for="profile-name">Họ và tên</label><input class="form-control" id="profile-name" name="name" required value="${escapeHtml(user.name)}"></div>
        <div class="field"><label for="profile-email">Email</label><input class="form-control" id="profile-email" name="email" type="email" required value="${escapeHtml(user.email)}"></div>
        <div class="field full"><span class="helper">Vai trò: ${escapeHtml(roleNames[user.role])}. Vai trò demo không thể tự thay đổi.</span></div>
        <div class="field full"><button class="btn btn-accent" type="submit">Lưu hồ sơ</button></div>
      </form>
    </div>`;
}

function emptyPanel(title, message, targetPage) {
  return `<div class="panel empty-state"><span class="empty-mark">✦</span><h3>${title}</h3><p>${message}</p>${targetPage ? `<button class="btn btn-accent btn-small" type="button" data-action="navigate" data-page="${targetPage}">Khám phá sự kiện</button>` : ""}</div>`;
}

function renderAdminOverview() {
  const active = registrations.filter(registration => registration.status !== "cancelled");
  const checkins = active.filter(registration => registration.checkedIn).length;
  const percent = active.length ? Math.round(checkins / active.length * 100) : 0;
  const upcoming = [...events].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  return `${pageHeading("Tổng quan sự kiện", "Một góc nhìn nhanh về lịch sự kiện và trải nghiệm người tham gia.", `<button class="btn btn-accent" type="button" data-action="add-event">＋ Tạo sự kiện</button>`)}
    <section class="stats-grid">
      ${statCard("Tổng sự kiện", events.length, `${events.filter(event => event.status === "open").length} đang mở đăng ký`, "blue")}
      ${statCard("Người đăng ký", active.length, "Tổng lượt đăng ký còn hiệu lực", "mint")}
      ${statCard("Đã check-in", checkins, "Người tham gia đã có mặt", "amber")}
      ${statCard("Tỷ lệ tham dự", `${percent}%`, "Check-in trên lượt đăng ký hợp lệ", "coral")}
    </section>
    <section class="dashboard-columns">
      <div class="panel"><div class="panel-head"><div><h2>Lịch sự kiện</h2><p>Công suất đăng ký theo từng sự kiện</p></div><button class="text-link" type="button" data-action="navigate" data-page="eventsAdmin">Quản lý →</button></div>
        ${upcoming.map(event => {
          const count = activeForEvent(event.id).length;
          const percentFull = Math.min(100, Math.round(count / Math.max(1, event.capacity) * 100));
          const parts = dateParts(event.date);
          return `<div class="mini-event"><div class="mini-date"><strong>${escapeHtml(parts.day)}</strong><span>${escapeHtml(parts.month)}</span></div><div class="mini-event-copy"><strong>${escapeHtml(event.name)}</strong><span>${escapeHtml(event.location)} · ${count}/${event.capacity} đã đăng ký</span><div class="progress mt-16"><span style="width:${percentFull}%"></span></div></div></div>`;
        }).join("")}
      </div>
      <div class="panel"><div class="panel-head"><div><h2>Điểm danh</h2><p>Trạng thái tham dự toàn hệ thống</p></div></div>
        <div class="stat-value">${percent}%</div><p class="subheading">${checkins} đã đến trên ${active.length} lượt đăng ký.</p>
        <div class="progress mt-16"><span style="width:${percent}%"></span></div>
        <div class="event-detail-grid"><div class="detail-box"><span>Đã check-in</span><strong>${checkins}</strong></div><div class="detail-box"><span>Chưa đến</span><strong>${active.length - checkins}</strong></div></div>
        <button class="btn btn-light btn-small" type="button" data-action="navigate" data-page="checkins">Xem danh sách check-in</button>
      </div>
    </section>
    <div class="section-head"><h2>Đăng ký gần đây</h2><button class="text-link" type="button" data-action="navigate" data-page="registrationsAdmin">Quản lý đăng ký →</button></div>
    <div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Sự kiện</th><th>Người tham gia</th><th>Mã đăng ký</th><th>Ngày đăng ký</th><th>Trạng thái</th><th>Check-in</th><th></th></tr></thead><tbody>${[...registrations].slice(-5).reverse().map(item => registrationRow(item, true)).join("")}</tbody></table></div></div>`;
}

function renderAdminEvents() {
  const action = `<button class="btn btn-accent" type="button" data-action="add-event">＋ Tạo sự kiện</button>`;
  return `${pageHeading("Quản lý sự kiện", "Tạo và cập nhật lịch sự kiện trong dữ liệu prototype.", action)}
    <div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Sự kiện</th><th>Thời gian</th><th>Địa điểm</th><th>Đăng ký</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${events.map(event => `<tr><td><strong>${escapeHtml(event.name)}</strong><span class="table-sub">${escapeHtml(event.category)} · ${escapeHtml(event.id)}</span></td>
      <td>${escapeHtml(formatDate(event.date))}<span class="table-sub">${escapeHtml(event.time)}</span></td><td>${escapeHtml(event.location)}</td>
      <td>${activeForEvent(event.id).length} / ${escapeHtml(event.capacity)}</td><td><span class="status">${event.status === "open" ? "Đang mở" : "Đã đóng"}</span></td>
      <td><button class="btn btn-light btn-small" type="button" data-action="edit-event" data-id="${escapeHtml(event.id)}">Sửa</button> <button class="btn btn-danger btn-small" type="button" data-action="delete-event" data-id="${escapeHtml(event.id)}">Xóa</button></td></tr>`).join("")}
    </tbody></table></div></div>`;
}

function renderAdminAttendees() {
  const attendees = registrations.filter(item => item.status !== "cancelled");
  return `${pageHeading("Người tham gia", "Tra cứu danh sách người đăng ký và trạng thái check-in.")}
    <div class="toolbar" style="margin-bottom:15px"><label class="search-wrap"><span class="search-symbol" aria-hidden="true">⌕</span><input class="search-field" type="search" placeholder="Tìm tên, email hoặc mã vé..." data-filter-input></label><select class="select-field" data-status-filter><option value="">Mọi trạng thái</option><option value="checked">Đã check-in</option><option value="waiting">Chưa check-in</option></select></div>
    ${attendees.length ? `<div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Người tham gia</th><th>Sự kiện</th><th>Mã vé</th><th>Đăng ký</th><th>Check-in</th></tr></thead><tbody>
      ${attendees.map(item => `<tr class="filter-row" data-search-text="${escapeHtml(`${item.name} ${item.email} ${item.code}`.toLowerCase())}" data-checkin="${item.checkedIn ? "checked" : "waiting"}"><td><strong>${escapeHtml(item.name)}</strong><span class="table-sub">${escapeHtml(item.email)}</span></td><td>${escapeHtml(eventById(item.eventId)?.name ?? "Sự kiện")}</td><td>${escapeHtml(item.code)}</td><td><span class="status">${item.status === "pending" ? "Chờ xác nhận" : "Đã xác nhận"}</span></td><td><span class="status ${item.checkedIn ? "" : "neutral"}">${item.checkedIn ? "Đã đến" : "Chưa đến"}</span></td></tr>`).join("")}
    </tbody></table></div></div>` : emptyPanel("Chưa có người tham gia", "Các lượt đăng ký sẽ xuất hiện tại đây.")}`;
}

function renderAdminRegistrations() {
  return `${pageHeading("Quản lý đăng ký", "Xác nhận, theo dõi hoặc hủy lượt đăng ký theo quy định sự kiện.")}
    <div class="toolbar" style="margin-bottom:15px"><label class="search-wrap"><span class="search-symbol" aria-hidden="true">⌕</span><input class="search-field" type="search" placeholder="Tìm người, sự kiện hoặc mã..." data-filter-input></label></div>
    <div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Sự kiện</th><th>Người tham gia</th><th>Mã đăng ký</th><th>Ngày đăng ký</th><th>Trạng thái</th><th>Check-in</th><th></th></tr></thead><tbody>
      ${registrations.map(item => `<tr class="filter-row" data-search-text="${escapeHtml(`${item.name} ${item.email} ${item.code} ${eventById(item.eventId)?.name ?? ""}`.toLowerCase())}">${registrationRow(item, true).replace("<tr class=\"filter-row\">", "").replace("</tr>", "")}</tr>`).join("")}
    </tbody></table></div></div>`;
}

function renderAdminCheckins() {
  const checked = registrations.filter(item => item.checkedIn);
  return `${pageHeading("Theo dõi check-in", "Danh sách người đã đến và tỷ lệ tham dự của từng sự kiện.")}
    <div class="stats-grid">${events.slice(0, 4).map(event => {
      const count = checkedInForEvent(event.id).length;
      return statCard(event.name, count, `${activeForEvent(event.id).length} lượt đăng ký`, "mint");
    }).join("")}</div>
    <div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Người tham gia</th><th>Sự kiện</th><th>Mã vé</th><th>Thời gian check-in</th><th>Trạng thái</th></tr></thead><tbody>
    ${checked.length ? checked.map(item => `<tr><td><strong>${escapeHtml(item.name)}</strong><span class="table-sub">${escapeHtml(item.email)}</span></td><td>${escapeHtml(eventById(item.eventId)?.name ?? "Sự kiện")}</td><td>${escapeHtml(item.code)}</td><td>${item.checkedInAt ? formatDate(item.checkedInAt, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Đã xác nhận"}</td><td><span class="status">Đã tham gia</span></td></tr>`).join("") : `<tr><td colspan="5" class="empty-state">Chưa có lượt check-in.</td></tr>`}
    </tbody></table></div></div>`;
}

function renderAdminStaff() {
  const staffAccounts = accounts.filter(account => account.role === "staff");
  return `${pageHeading("Quản lý nhân viên", "Tạo tài khoản demo cho nhân viên phụ trách check-in.")}
    <section class="dashboard-columns">
      <div class="panel"><div class="panel-head"><div><h2>Nhân viên hiện có</h2><p>Tài khoản demo chỉ lưu trong trình duyệt này.</p></div></div><div class="staff-list">
      ${staffAccounts.map(account => `<div class="staff-item"><div class="avatar">${escapeHtml(account.name.slice(0, 1))}</div><div class="staff-item-copy"><strong>${escapeHtml(account.name)}</strong><span>${escapeHtml(account.email)}</span></div><span class="status">Đang hoạt động</span></div>`).join("") || `<p class="subheading">Chưa có tài khoản nhân viên.</p>`}
      </div></div>
      <div class="panel"><div class="panel-head"><div><h2>Thêm nhân viên demo</h2><p>Mật khẩu mẫu được đặt là <strong>demo123</strong>.</p></div></div>
        <form id="staff-form" class="form-grid"><div class="field full"><label for="staff-name">Họ và tên</label><input class="form-control" id="staff-name" name="name" required></div><div class="field full"><label for="staff-email">Email</label><input class="form-control" id="staff-email" name="email" type="email" required></div><div class="field full"><button class="btn btn-accent" type="submit">＋ Tạo tài khoản demo</button></div></form>
      </div>
    </section>`;
}

function renderAdminReports() {
  const total = registrations.filter(item => item.status !== "cancelled").length;
  const checked = registrations.filter(item => item.status !== "cancelled" && item.checkedIn).length;
  const attendance = total ? Math.round(checked / total * 100) : 0;
  return `${pageHeading("Thống kê & báo cáo", "Theo dõi sức chứa, lượt đăng ký và tỷ lệ tham dự.", `<div class="report-actions"><button class="btn btn-light" type="button" data-action="export-report">Tải CSV</button><button class="btn btn-accent" type="button" data-action="print-report">In / lưu PDF</button></div>`)}
    <section class="stats-grid">
      ${statCard("Sự kiện", events.length, "Tất cả sự kiện demo", "blue")}
      ${statCard("Đăng ký hợp lệ", total, "Không tính lượt đã hủy", "mint")}
      ${statCard("Đã check-in", checked, "Có mặt tại sự kiện", "amber")}
      ${statCard("Tỷ lệ tham dự", `${attendance}%`, "Đã check-in / đăng ký hợp lệ", "coral")}
    </section>
    <div class="panel"><div class="panel-head"><div><h2>Hiệu quả theo sự kiện</h2><p>Số người đến trên tổng số đăng ký còn hiệu lực.</p></div></div>
    ${events.map(event => {
      const totalForEvent = activeForEvent(event.id).length;
      const arrived = checkedInForEvent(event.id).length;
      const rate = totalForEvent ? Math.round(arrived / totalForEvent * 100) : 0;
      return `<div class="bar-row"><span>${escapeHtml(event.name)}</span><div class="progress"><span style="width:${rate}%"></span></div><strong>${arrived}/${totalForEvent}</strong></div>`;
    }).join("")}</div>
    <p class="helper mt-16">CSV tải xuống được mở bằng Excel. Chức năng PDF dùng hộp thoại in của trình duyệt.</p>`;
}

function renderAdminSettings() {
  return `${pageHeading("Cài đặt hệ thống", "Tùy chỉnh nội dung và hành vi của bản prototype.")}
    <div class="panel" style="max-width:780px"><div class="panel-head"><div><h2>Cấu hình chung</h2><p>Các thay đổi chỉ được lưu trong trình duyệt hiện tại.</p></div></div>
      <form id="settings-form" class="form-grid">
        <div class="field"><label for="system-name">Tên hệ thống</label><input class="form-control" id="system-name" name="systemName" required value="${escapeHtml(settings.systemName)}"></div>
        <div class="field"><label for="default-capacity">Sức chứa mặc định</label><input class="form-control" id="default-capacity" name="defaultCapacity" type="number" min="1" required value="${escapeHtml(settings.defaultCapacity)}"></div>
        <div class="field full"><label><input type="checkbox" name="registrationsEnabled" ${settings.registrationsEnabled ? "checked" : ""}> Cho phép đăng ký sự kiện mới</label></div>
        <div class="field full"><label><input type="checkbox" name="emailNotifications" ${settings.emailNotifications ? "checked" : ""}> Bật thông báo email trong trải nghiệm demo</label></div>
        <div class="field full"><button class="btn btn-accent" type="submit">Lưu cài đặt</button></div>
      </form>
      <div class="access-note">Thông tin tài khoản và phân quyền ở đây chỉ phục vụ trình diễn. Không có xác thực phía máy chủ hay bảo vệ dữ liệu production.</div>
    </div>`;
}

function renderStaffDesk() {
  const selectedEvent = eventById(selectedEventId) ?? events[0];
  const result = window.staffResult;
  const matched = result?.registrationId ? registrations.find(item => item.id === result.registrationId) : null;
  return `${pageHeading("Quầy check-in", "Chọn sự kiện, quét QR hoặc nhập mã vé để xác thực người tham gia.")}
    <div class="toolbar" style="margin-bottom:16px"><label class="field" style="min-width:270px"><span class="helper">SỰ KIỆN ĐANG PHỤ TRÁCH</span><select class="select-field" data-event-select>${events.map(event => `<option value="${escapeHtml(event.id)}" ${event.id === selectedEvent?.id ? "selected" : ""}>${escapeHtml(event.name)}</option>`).join("")}</select></label>
      <span class="status">${selectedEvent ? activeForEvent(selectedEvent.id).length : 0} vé hợp lệ</span></div>
    <section class="scan-layout">
      <div class="scan-card"><div class="panel-head"><div><h2>Quét vé tham gia</h2><p>Đưa mã QR vào khung hình hoặc dùng máy quét gửi mã vào ô nhập.</p></div></div>
        <div class="scan-stage" id="scan-stage"><div class="scan-placeholder"><div class="scan-frame"></div><span>Khung quét mã QR</span></div><video class="scan-video hidden" id="qr-video" muted playsinline></video></div>
        <div class="toolbar"><button class="btn btn-light" type="button" data-action="start-camera">⌖ Bật camera</button><button class="btn btn-light" type="button" data-action="stop-camera">Dừng camera</button><span class="helper">Camera cần được cấp quyền trong trình duyệt.</span></div>
        <form id="checkin-search" class="mt-16"><div class="field"><label for="registration-code">Mã đăng ký</label><div class="toolbar"><input class="form-control" id="registration-code" name="code" autocomplete="off" placeholder="Ví dụ: EV8F9C27AB1" style="flex:1" required><button class="btn btn-accent" type="submit">Kiểm tra mã</button></div></div></form>
        ${result ? `<div class="result-box ${result.valid || result.completed ? "valid" : "invalid"}"><strong>${result.completed ? "Check-in hoàn tất" : result.valid ? "Vé hợp lệ" : "Không thể check-in"}</strong>${escapeHtml(result.message)}${matched ? `<br>${escapeHtml(matched.name)} · ${escapeHtml(matched.email)}` : ""}</div>` : `<div class="result-box">Kết quả xác thực sẽ hiển thị tại đây trước khi nhân viên xác nhận.</div>`}
        ${result?.valid && matched ? `<button class="btn btn-accent mt-16" type="button" data-action="confirm-checkin" data-id="${escapeHtml(matched.id)}">Xác nhận check-in</button>` : ""}
      </div>
      <aside class="scan-card"><div class="panel-head"><div><h2>Trong sự kiện</h2><p>${escapeHtml(selectedEvent?.name ?? "Chưa chọn sự kiện")}</p></div></div>
        ${statCard("Đã có mặt", selectedEvent ? checkedInForEvent(selectedEvent.id).length : 0, `${selectedEvent ? activeForEvent(selectedEvent.id).length : 0} lượt đăng ký hợp lệ`, "mint")}
        <div class="section-head"><h3>Mới check-in</h3><button class="text-link" type="button" data-action="navigate" data-page="checked">Xem tất cả</button></div>
        ${selectedEvent ? registrations.filter(item => item.eventId === selectedEvent.id && item.checkedIn).slice(-4).reverse().map(item => `<div class="mini-event"><div class="avatar">${escapeHtml(item.name.slice(0, 1))}</div><div class="mini-event-copy"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.code)} · Đã đến</span></div><span class="status">✓</span></div>`).join("") || `<p class="subheading">Chưa có lượt check-in.</p>` : ""}
      </aside>
    </section>`;
}

function renderStaffChecked() {
  const checked = registrations.filter(item => item.checkedIn && item.status !== "cancelled");
  return `${pageHeading("Danh sách đã đến", "Theo dõi người tham gia đã check-in trong các sự kiện.")}
    <div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Người tham gia</th><th>Sự kiện</th><th>Mã vé</th><th>Thời gian</th><th>Trạng thái</th></tr></thead><tbody>
      ${checked.length ? checked.map(item => `<tr><td><strong>${escapeHtml(item.name)}</strong><span class="table-sub">${escapeHtml(item.email)}</span></td><td>${escapeHtml(eventById(item.eventId)?.name ?? "Sự kiện")}</td><td>${escapeHtml(item.code)}</td><td>${item.checkedInAt ? formatDate(item.checkedInAt, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Đã xác nhận"}</td><td><span class="status">Đã check-in</span></td></tr>`).join("") : `<tr><td colspan="5" class="empty-state">Chưa có ai check-in.</td></tr>`}
    </tbody></table></div></div>`;
}

function renderStaffHistory() {
  const history = registrations.filter(item => item.checkedInAt).sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
  return `${pageHeading("Lịch sử check-in", "Nhật ký các lượt check-in đã xác nhận trong bản demo.")}
    <div class="panel table-panel"><div class="table-scroll"><table><thead><tr><th>Thời gian</th><th>Người tham gia</th><th>Sự kiện</th><th>Mã vé</th></tr></thead><tbody>
      ${history.length ? history.map(item => `<tr><td>${formatDate(item.checkedInAt, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</td><td><strong>${escapeHtml(item.name)}</strong><span class="table-sub">${escapeHtml(item.email)}</span></td><td>${escapeHtml(eventById(item.eventId)?.name ?? "Sự kiện")}</td><td>${escapeHtml(item.code)}</td></tr>`).join("") : `<tr><td colspan="4" class="empty-state">Chưa có lịch sử check-in.</td></tr>`}
    </tbody></table></div></div>`;
}

function showEventDialog(eventId) {
  const event = eventById(eventId);
  if (!event) return;
  const parts = dateParts(event.date);
  const booked = activeForEvent(event.id).length;
  modal.innerHTML = `<div class="modal-head"><div><div class="eyebrow">${escapeHtml(event.category)}</div><h2>${escapeHtml(event.name)}</h2></div><button class="modal-close" type="button" aria-label="Đóng" data-action="close-modal">×</button></div>
    <div class="modal-body"><p class="subheading">${escapeHtml(event.description)}</p>
      <div class="event-detail-grid"><div class="detail-box"><span>Thời gian</span><strong>${escapeHtml(parts.day)} ${escapeHtml(parts.month)} ${escapeHtml(event.date.slice(0, 4))} · ${escapeHtml(event.time)}</strong></div><div class="detail-box"><span>Địa điểm</span><strong>${escapeHtml(event.location)}</strong></div><div class="detail-box"><span>Sức chứa</span><strong>${booked}/${escapeHtml(event.capacity)} người</strong></div><div class="detail-box"><span>Chỗ còn lại</span><strong>${Math.max(0, Number(event.capacity) - booked)}</strong></div></div>
      <div class="modal-actions"><button class="btn btn-light" type="button" data-action="close-modal">Đóng</button><button class="btn btn-accent" type="button" data-action="register-event" data-id="${escapeHtml(event.id)}">Đăng ký sự kiện</button></div>
    </div>`;
  modal.showModal();
}

function showRegistrationDialog(eventId) {
  const event = eventById(eventId);
  const user = currentUser();
  if (!event || !user) return;
  if (!settings.registrationsEnabled) {
    toast("Đăng ký sự kiện hiện đang tạm khóa.");
    return;
  }
  const existing = registrations.find(item => item.userId === user.id && item.eventId === eventId && item.status !== "cancelled");
  if (existing) {
    modal.close();
    showTicketDialog(existing.id);
    return;
  }
  if (activeForEvent(eventId).length >= Number(event.capacity)) {
    toast("Sự kiện đã hết chỗ.");
    return;
  }
  modal.innerHTML = `<div class="modal-head"><div><div class="eyebrow">Xác nhận tham gia</div><h2>Đăng ký sự kiện</h2></div><button class="modal-close" type="button" aria-label="Đóng" data-action="close-modal">×</button></div>
    <div class="modal-body"><p class="subheading">${escapeHtml(event.name)} · ${escapeHtml(formatDate(event.date))}</p>
      <form id="register-event-form" data-event-id="${escapeHtml(event.id)}" class="form-grid mt-16">
        <div class="field full"><label for="attendee-name">Họ và tên</label><input class="form-control" id="attendee-name" name="name" required value="${escapeHtml(user.name)}"></div>
        <div class="field full"><label for="attendee-email">Email nhận vé</label><input class="form-control" id="attendee-email" name="email" type="email" required value="${escapeHtml(user.email)}"></div>
        <div class="field full"><span class="helper">Bản demo sẽ tạo mã vé trong trình duyệt; không gửi email thật.</span></div>
        <div class="field full"><div class="modal-actions"><button class="btn btn-light" type="button" data-action="close-modal">Để sau</button><button class="btn btn-accent" type="submit">Xác nhận đăng ký</button></div></div>
      </form>
    </div>`;
  modal.showModal();
}

function showTicketDialog(registrationId) {
  const registration = registrations.find(item => item.id === registrationId);
  const event = registration && eventById(registration.eventId);
  if (!registration || !event) return;
  const parts = dateParts(event.date);
  modal.innerHTML = `<div class="modal-head"><div><div class="eyebrow">Vé tham gia</div><h2>${escapeHtml(event.name)}</h2></div><button class="modal-close" type="button" aria-label="Đóng" data-action="close-modal">×</button></div>
    <div class="modal-body"><div class="ticket-code"><span>MÃ ĐĂNG KÝ DÙNG ĐỂ CHECK-IN</span><strong>${escapeHtml(registration.code)}</strong></div>
      <div class="event-detail-grid"><div class="detail-box"><span>Người tham gia</span><strong>${escapeHtml(registration.name)}</strong></div><div class="detail-box"><span>Thời gian</span><strong>${escapeHtml(parts.day)} ${escapeHtml(parts.month)} · ${escapeHtml(event.time)}</strong></div><div class="detail-box"><span>Địa điểm</span><strong>${escapeHtml(event.location)}</strong></div><div class="detail-box"><span>Trạng thái</span><strong>${registration.checkedIn ? "Đã check-in" : "Đã xác nhận"}</strong></div></div>
      <div class="modal-actions"><button class="btn btn-light" type="button" data-action="copy-code" data-code="${escapeHtml(registration.code)}">Sao chép mã</button><button class="btn btn-accent" type="button" data-action="close-modal">Hoàn tất</button></div>
    </div>`;
  modal.showModal();
}

function showEventForm(eventId) {
  const event = eventById(eventId);
  const editing = Boolean(event);
  const item = event ?? { name: "", category: "Công nghệ", date: "", time: "09:00", location: "", capacity: settings.defaultCapacity, description: "" };
  modal.innerHTML = `<div class="modal-head"><div><div class="eyebrow">Quản lý sự kiện · Prototype</div><h2>${editing ? "Cập nhật sự kiện" : "Tạo sự kiện mới"}</h2></div><button class="modal-close" type="button" aria-label="Đóng" data-action="close-modal">×</button></div>
    <div class="modal-body"><form id="event-form" data-event-id="${escapeHtml(event?.id ?? "")}" class="form-grid">
      <div class="field full"><label for="event-name">Tên sự kiện</label><input class="form-control" id="event-name" name="name" required value="${escapeHtml(item.name)}"></div>
      <div class="field"><label for="event-category">Chủ đề</label><select class="form-control" id="event-category" name="category"><option ${item.category === "Công nghệ" ? "selected" : ""}>Công nghệ</option><option ${item.category === "Workshop" ? "selected" : ""}>Workshop</option><option ${item.category === "Âm nhạc" ? "selected" : ""}>Âm nhạc</option><option ${item.category === "Cộng đồng" ? "selected" : ""}>Cộng đồng</option></select></div>
      <div class="field"><label for="event-capacity">Sức chứa</label><input class="form-control" id="event-capacity" name="capacity" type="number" min="1" required value="${escapeHtml(item.capacity)}"></div>
      <div class="field"><label for="event-date">Ngày</label><input class="form-control" id="event-date" name="date" type="date" required value="${escapeHtml(item.date)}"></div>
      <div class="field"><label for="event-time">Giờ bắt đầu</label><input class="form-control" id="event-time" name="time" type="time" required value="${escapeHtml(item.time)}"></div>
      <div class="field full"><label for="event-location">Địa điểm</label><input class="form-control" id="event-location" name="location" required value="${escapeHtml(item.location)}"></div>
      <div class="field full"><label for="event-description">Nội dung</label><textarea class="form-control" id="event-description" name="description" required>${escapeHtml(item.description)}</textarea></div>
      <div class="field full"><div class="modal-actions"><button class="btn btn-light" type="button" data-action="close-modal">Hủy</button><button class="btn btn-accent" type="submit">${editing ? "Lưu thay đổi" : "Tạo sự kiện"}</button></div></div>
    </form></div>`;
  modal.showModal();
}

function validateCode(code) {
  const normalized = code.trim().toUpperCase();
  const registration = registrations.find(item => item.eventId === selectedEventId && item.code.toUpperCase() === normalized);
  pendingCheckinId = null;
  if (!registration) {
    window.staffResult = { valid: false, message: "Không tìm thấy mã đăng ký trong sự kiện đang chọn." };
  } else if (registration.status === "cancelled") {
    window.staffResult = { valid: false, registrationId: registration.id, message: "Lượt đăng ký này đã bị hủy." };
  } else if (registration.checkedIn) {
    window.staffResult = { valid: false, registrationId: registration.id, message: "Vé này đã được check-in. Không thể sử dụng lại." };
  } else {
    window.staffResult = { valid: true, registrationId: registration.id, message: "Đăng ký hợp lệ. Xác nhận khi người tham gia có mặt." };
    pendingCheckinId = registration.id;
  }
  render();
}

function confirmCheckin(registrationId) {
  const registration = registrations.find(item => item.id === registrationId);
  if (!registration || registration.status === "cancelled" || registration.checkedIn || registration.eventId !== selectedEventId) {
    window.staffResult = { valid: false, message: "Vé không hợp lệ hoặc đã được sử dụng." };
    pendingCheckinId = null;
    render();
    return;
  }
  registration.checkedIn = true;
  registration.checkedInAt = new Date().toISOString();
  saveStore();
  window.staffResult = { completed: true, registrationId: registration.id, message: "Đã ghi nhận người tham gia có mặt." };
  pendingCheckinId = null;
  render();
  toast("Đã xác nhận check-in.");
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia || !("BarcodeDetector" in window)) {
    toast("Thiết bị chưa hỗ trợ quét QR trực tiếp. Hãy dùng máy quét mã hoặc nhập mã vé.");
    return;
  }
  try {
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const video = document.getElementById("qr-video");
    if (!video) {
      stopCamera();
      return;
    }
    video.srcObject = cameraStream;
    video.classList.remove("hidden");
    document.querySelector(".scan-placeholder")?.classList.add("hidden");
    await video.play();
    const scan = async () => {
      if (!cameraStream || !video.isConnected) return;
      try {
        const results = await detector.detect(video);
        if (results[0]?.rawValue) {
          const codeField = document.getElementById("registration-code");
          if (codeField) codeField.value = results[0].rawValue;
          stopCamera();
          validateCode(results[0].rawValue);
          return;
        }
      } catch {
        stopCamera();
        toast("Không đọc được mã QR. Hãy thử lại hoặc nhập mã vé.");
        return;
      }
      cameraFrame = requestAnimationFrame(scan);
    };
    scan();
  } catch (error) {
    stopCamera();
    toast(`Không thể mở camera: ${error.message || "hãy kiểm tra quyền truy cập."}`);
  }
}

function exportCsv() {
  const rows = [["Sự kiện", "Người tham gia", "Email", "Mã đăng ký", "Trạng thái", "Check-in", "Thời gian đăng ký"]];
  registrations.forEach(registration => rows.push([
    eventById(registration.eventId)?.name ?? "",
    registration.name,
    registration.email,
    registration.code,
    registration.status,
    registration.checkedIn ? "Đã check-in" : "Chưa check-in",
    registration.createdAt
  ]));
  const csv = "\uFEFF" + rows.map(row => row.map(value => `"${String(value).replace(/"/g, "\"\"")}"`).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "eventcheckin-report.csv";
  link.click();
  URL.revokeObjectURL(link.href);
  toast("Đã tải báo cáo CSV có thể mở bằng Excel.");
}

function applyFilters() {
  const search = document.querySelector("[data-filter-input]")?.value.trim().toLowerCase() ?? "";
  const category = document.querySelector("[data-category-filter]")?.value ?? "";
  const status = document.querySelector("[data-status-filter]")?.value ?? "";
  document.querySelectorAll(".filter-card").forEach(card => {
    const searchMatch = !search || card.dataset.searchText?.includes(search);
    const categoryMatch = !category || card.dataset.category === category;
    card.classList.toggle("hidden", !searchMatch || !categoryMatch);
  });
  document.querySelectorAll(".filter-row").forEach(row => {
    const searchMatch = !search || row.dataset.searchText?.includes(search) || row.textContent.toLowerCase().includes(search);
    const statusMatch = !status || row.dataset.checkin === status;
    row.classList.toggle("hidden", !searchMatch || !statusMatch);
  });
}

function render() {
  stopCamera();
  const user = currentUser();
  if (!user) {
    renderLogin();
    return;
  }
  renderShell(user);
}

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "navigate") {
    page = button.dataset.page;
    window.staffResult = null;
    pendingCheckinId = null;
    render();
  } else if (action === "demo-login") {
    const account = accounts.find(item => item.role === button.dataset.role);
    if (account) {
      sessionStorage.setItem("eventcheckin.prototype.user", account.id);
      page = defaultPage(account.role);
      render();
    }
  } else if (action === "logout") {
    sessionStorage.removeItem("eventcheckin.prototype.user");
    page = "login";
    render();
  } else if (action === "show-signup") {
    loginMode = "signup";
    renderLogin();
  } else if (action === "show-login") {
    loginMode = "login";
    renderLogin();
  } else if (action === "view-event") {
    showEventDialog(id);
  } else if (action === "register-event") {
    modal.close();
    showRegistrationDialog(id);
  } else if (action === "view-ticket") {
    showTicketDialog(id);
  } else if (action === "close-modal") {
    modal.close();
  } else if (action === "copy-code") {
    try {
      await navigator.clipboard.writeText(button.dataset.code);
      toast("Đã sao chép mã đăng ký.");
    } catch {
      toast(`Mã đăng ký: ${button.dataset.code}`);
    }
  } else if (action === "print-ticket") {
    showTicketDialog(id);
    setTimeout(() => window.print(), 100);
  } else if (action === "cancel-registration" || action === "cancel-admin-registration") {
    const registration = registrations.find(item => item.id === id);
    if (!registration || registration.checkedIn) {
      toast("Không thể hủy lượt đăng ký đã check-in.");
      return;
    }
    registration.status = "cancelled";
    saveStore();
    render();
    toast("Đã hủy lượt đăng ký trong dữ liệu demo.");
  } else if (action === "add-event") {
    showEventForm();
  } else if (action === "edit-event") {
    showEventForm(id);
  } else if (action === "delete-event") {
    const hasRegistrations = registrations.some(item => item.eventId === id && item.status !== "cancelled");
    if (hasRegistrations) {
      toast("Không thể xóa sự kiện còn lượt đăng ký hợp lệ.");
      return;
    }
    events = events.filter(item => item.id !== id);
    saveStore();
    render();
    toast("Đã xóa sự kiện demo.");
  } else if (action === "confirm-registration") {
    const registration = registrations.find(item => item.id === id);
    if (registration && registration.status === "pending") registration.status = "confirmed";
    saveStore();
    render();
    toast("Đã xác nhận đăng ký.");
  } else if (action === "validate-code") {
    const code = document.getElementById("registration-code")?.value ?? "";
    validateCode(code);
  } else if (action === "confirm-checkin") {
    confirmCheckin(id);
  } else if (action === "start-camera") {
    await startCamera();
  } else if (action === "stop-camera") {
    stopCamera();
    document.querySelector(".scan-placeholder")?.classList.remove("hidden");
    document.getElementById("qr-video")?.classList.add("hidden");
  } else if (action === "export-report") {
    exportCsv();
  } else if (action === "print-report") {
    window.print();
  }
});

document.addEventListener("submit", event => {
  const form = event.target;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form).entries());

  if (form.id === "login-form") {
    const account = accounts.find(item => item.email.toLowerCase() === values.email.toLowerCase() && item.password === values.password);
    if (!account) {
      toast("Email hoặc mật khẩu demo chưa đúng.");
      return;
    }
    sessionStorage.setItem("eventcheckin.prototype.user", account.id);
    page = defaultPage(account.role);
    render();
  } else if (form.id === "signup-form") {
    const email = values.email.trim().toLowerCase();
    if (accounts.some(item => item.email.toLowerCase() === email)) {
      toast("Email này đã có tài khoản demo.");
      return;
    }
    if (values.password.length < 6) {
      toast("Mật khẩu demo cần ít nhất 6 ký tự.");
      return;
    }
    const account = { id: newId("USER"), name: values.name.trim(), email, password: values.password, role: "participant" };
    accounts.push(account);
    saveStore();
    sessionStorage.setItem("eventcheckin.prototype.user", account.id);
    page = "home";
    render();
    toast("Đã tạo hồ sơ demo người tham gia.");
  } else if (form.id === "register-event-form") {
    const user = currentUser();
    const eventId = form.dataset.eventId;
    if (!settings.registrationsEnabled) {
      toast("Đăng ký sự kiện hiện đang tạm khóa.");
      return;
    }
    if (!user || registrations.some(item => item.userId === user.id && item.eventId === eventId && item.status !== "cancelled")) {
      toast("Bạn đã có một lượt đăng ký hợp lệ cho sự kiện này.");
      return;
    }
    if (activeForEvent(eventId).length >= Number(eventById(eventId)?.capacity ?? 0)) {
      toast("Sự kiện đã hết chỗ.");
      return;
    }
    const registration = {
      id: newId("REG"),
      eventId,
      userId: user.id,
      name: values.name.trim(),
      email: values.email.trim(),
      code: `EV${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
      status: "confirmed",
      checkedIn: false,
      createdAt: new Date().toISOString()
    };
    registrations.push(registration);
    saveStore();
    modal.close();
    page = "tickets";
    render();
    showTicketDialog(registration.id);
    toast("Đăng ký thành công. Mã vé đã được tạo trong bản demo.");
  } else if (form.id === "profile-form") {
    const user = currentUser();
    const account = accounts.find(item => item.id === user?.id);
    if (account) {
      account.name = values.name.trim();
      account.email = values.email.trim();
      saveStore();
      render();
      toast("Đã cập nhật hồ sơ demo.");
    }
  } else if (form.id === "event-form") {
    const eventId = form.dataset.eventId;
    const item = eventId ? eventById(eventId) : null;
    const saved = {
      id: item?.id ?? newId("EV"),
      name: values.name.trim(),
      category: values.category,
      date: values.date,
      time: values.time,
      location: values.location.trim(),
      capacity: Number(values.capacity),
      description: values.description.trim(),
      status: "open"
    };
    if (item) Object.assign(item, saved);
    else events.push(saved);
    saveStore();
    modal.close();
    render();
    toast(item ? "Đã cập nhật sự kiện demo." : "Đã tạo sự kiện demo.");
  } else if (form.id === "staff-form") {
    const email = values.email.trim().toLowerCase();
    if (accounts.some(item => item.email.toLowerCase() === email)) {
      toast("Email này đã được sử dụng.");
      return;
    }
    accounts.push({ id: newId("STAFF"), name: values.name.trim(), email, password: "demo123", role: "staff" });
    saveStore();
    render();
    toast("Đã tạo nhân viên demo. Mật khẩu mẫu: demo123.");
  } else if (form.id === "settings-form") {
    settings = {
      systemName: values.systemName.trim(),
      defaultCapacity: Number(values.defaultCapacity),
      registrationsEnabled: form.elements.registrationsEnabled.checked,
      emailNotifications: form.elements.emailNotifications.checked
    };
    saveStore();
    render();
    toast("Đã lưu cài đặt prototype.");
  } else if (form.id === "checkin-search") {
    validateCode(values.code);
  }
});

document.addEventListener("input", event => {
  if (event.target.matches("[data-filter-input]")) applyFilters();
});

document.addEventListener("change", event => {
  if (event.target.matches("[data-category-filter], [data-status-filter]")) applyFilters();
  if (event.target.matches("[data-event-select]")) {
    selectedEventId = event.target.value;
    window.staffResult = null;
    render();
  }
});

modal.addEventListener("click", event => {
  if (event.target === modal) modal.close();
});

render();
