# Kiến trúc kỹ thuật và dữ liệu — WaveHouse

**Mốc tổng hợp:** 30/11/2026. Tài liệu này dựa trên README cũ, một **snapshot Backend D.2**, các gói bản vá Mobile E.4.x và log do người triển khai cung cấp. Snapshot **không thay thế** mã nguồn repository hiện hành.

## 1. Bức tranh tổng quan

Hệ thống gồm bốn thành phần giao tiếp theo mô hình Client–Server:

| Thành phần | Công nghệ | Trách nhiệm chính |
|---|---|---|
| Web Admin | React, Vite, TypeScript | Quản trị và thao tác nghiệp vụ bằng trình duyệt |
| Mobile | React Native, Expo/Expo Router, TypeScript | Công việc hiện trường, Camera/Evidence, tác nghiệp theo vai trò |
| Backend | Node.js, Express, TypeScript, Prisma | Xác thực, kiểm soát quyền, quy tắc nghiệp vụ, REST API và cập nhật dữ liệu |
| AI Service | Python, FastAPI, Gemini, RAG/thuật toán theo định hướng | Phân tích, gợi ý, dự báo; không tự thực hiện quyết định nghiệp vụ có hậu quả |
| Database | PostgreSQL; môi trường đang sử dụng Aiven | Lưu trữ dữ liệu nghiệp vụ tập trung và lịch sử |

Web và Mobile **không được** kết nối trực tiếp PostgreSQL. Nguồn thẩm quyền cho phân quyền, trạng thái chứng từ và cập nhật tồn kho là Backend.

```mermaid
flowchart LR
    User[Người dùng] --> Web[Web Admin]
    User --> Mobile[Mobile Expo]
    Web -->|Auth + REST| API[Backend Express]
    Mobile -->|Auth + REST| API
    API -->|Prisma Client| DB[(PostgreSQL)]
    API -.->|Lời gọi có kiểm soát| AI[FastAPI / Gemini / RAG]
    API -->|Nhật ký nghiệp vụ| DB
```

## 2. Cấu trúc mã nguồn

```text
WaveHouseManagement/
├── backend/
│   ├── src/
│   │   ├── app.ts               # Khai báo Express, middleware, routes
│   │   ├── server.ts            # Điểm khởi động server
│   │   ├── routes/             # API endpoints
│   │   ├── controllers/        # Tiếp nhận yêu cầu
│   │   ├── services/           # Logic nghiệp vụ
│   │   ├── middleware/         # Auth, kiểm tra quyền, xử lý lỗi
│   │   └── generated/prisma/   # Prisma Client được generate
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   └── docs/
├── web/
├── mobile-app/
│   └── src/
│       ├── app/               # Expo Router
│       ├── auth/
│       ├── navigation/
│       ├── design/doclap/
│       └── field/             # Màn hình nghiệp vụ và Camera
├── ai-service/
└── docs/handover/              # Bộ tài liệu bàn giao này
```

**Lưu ý:** Cấu trúc có thể thay đổi theo bản repository thực tế; ví dụ `generated/prisma` là output của generator trong snapshot, không chỉnh sửa trực tiếp.

## 3. PostgreSQL và Prisma

Trong snapshot Backend được cung cấp, `schema.prisma` sử dụng:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
  moduleFormat = "cjs"
  importFileExtension = ""
}

datasource db {
  provider = "postgresql"
}
```

Điều này có nghĩa `prisma generate` xuất client vào `backend/src/generated/prisma/`. Sau khi schema thay đổi hoặc code trên máy mới chưa generate, cần chạy generator **đúng phiên bản đã khóa trong project**. `prisma generate` **không** thực hiện migration database.

### 3.1. Các nhóm model xuất hiện trong snapshot

| Nhóm | Model tiêu biểu | Ghi chú |
|---|---|---|
| Danh mục | `Ingredient`, `Product`, `ProductVariant`, `Recipe`, `RecipeIngredient` | Danh mục nguyên liệu, sản phẩm và công thức |
| Tổ chức và người dùng | `Area`, `Branch`, `User` | Phạm vi khu vực/quầy và người dùng |
| Lịch làm việc | `StaffAvailability`, `ShiftAssignment`, `ScheduleChangeLog` | Có model trong snapshot; chưa đồng nghĩa E2E đã nghiệm thu |
| Tồn kho | `InventoryBalance`, `InventoryMovement`, `ShiftStockCount`, `ShiftStockCountItem` | Lưu số dư và chuyển động tồn |
| Nhập và chuyển kho | `GoodsReceipt`, `GoodsReceiptItem`, `StockDocument`, `StockDocumentItem`, `TransferReceipt`, `TransferReceiptItem` | Trạng thái và chứng từ |
| Bán hàng/đối soát | `SalesReport`, `SalesReportRevision`, `SalesReportLine`, `SalesPayment`, `SalesExpense`, `CashReconciliation`, `SalesReportEvent` | Báo cáo theo ca và lịch sử |
| Kho trung tâm | `Warehouse`, `WarehouseWorkerAssignment`, `WarehouseInventoryBalance`, `WarehouseInventoryMovement`, `WarehouseReceipt` | Tách kho khỏi quầy |
| Sản xuất | `ProductionBatch`, `ProductionBatchInput`, `ProductionBatchOutput` | Hướng tới pha chế/sơ chế tại kho |
| Giao hàng | `DeliveryTrip`, `DeliveryStop`, `DeliveryStopItem`, `DeliveryDiscrepancy` | Chuyến giao, điểm dừng và sai lệch |
| Điều phối/điều chỉnh | `RestockPlan`, `RestockPlanLine`, `RestockPlanEvent`, `DeliveryRecoveryAdjustment`, `StockWriteOff` | Yêu cầu, phê duyệt, lịch sử và điều chỉnh |

Snapshot có các migration về khu vực, lịch, kho trung tâm và phân phối vào **26/11/2026**. Bản Camera/Evidence sau đó bổ sung schema/migration riêng; **không dùng snapshot cũ để suy luận trạng thái Aiven mới nhất**.

### 3.2. Quy tắc thiết kế dữ liệu

1. Chứng từ quan trọng phải truy vết người thực hiện, thời gian, đối tượng và trạng thái.
2. Số lượng tồn kho không được sửa trực tiếp ngoài quy trình nghiệp vụ; cần ghi nhận phát sinh làm thay đổi tồn.
3. Nhập, xuất, điều chuyển và nhận hàng cần nhất quán qua transaction khi thực thi.
4. Thông tin quầy/khu vực/lịch cũ trong báo cáo phải được bảo toàn khi tổ chức thay đổi.
5. Sử dụng chính sách quyền của Backend để kiểm tra phạm vi bản ghi; việc ẩn nút trên Mobile là chưa đủ.
6. AI chỉ sinh đề xuất; thực thi qua Backend cần quyền và phê duyệt hợp lệ.
7. Tránh làm mất dữ liệu bằng `migrate reset`, `db push` hoặc thay đổi schema ngoài quy trình.

## 4. Luồng xác thực và phân quyền

- API Auth như `/api/auth/login`, `/api/auth/me` được dùng trong các phép thử hiện có.
- `GET /api/auth/me` không có token trả `401` là tín hiệu bình thường.
- Vai trò nghiệp vụ gồm ADMIN, quản lý khu vực, nhân viên bán hàng, kho/giao hàng; tên role kỹ thuật trong repository cần đọc từ `UserRole` và các auth guard.
- `BRANCH_MANAGER` là nhãn kỹ thuật đã từng được dùng cho vai trò **Quản lý khu vực**. Không tự cho rằng nó chỉ được quản lý một quầy.
- Một nhân viên được phép thao tác đúng quầy/ca/phạm vi được phân công; cần có test giữa hai account QA không cùng phạm vi.

## 5. Camera, dấu ảnh và Evidence

Sau các phase D.1–D.5 và E.4.7–E.4.9, luồng thiết kế gồm:

1. Người dùng mở Camera trung tâm hoặc Camera từ một nghiệp vụ.
2. Ứng dụng lấy quyền Camera, quyền vị trí theo yêu cầu của nghiệp vụ.
3. Khung hình hiển thị đồng hồ, template và logo; khi chụp, dấu thời gian/vị trí được **đóng trực tiếp vào pixel ảnh JPEG**.
4. Người dùng có thể xem trước/lưu ảnh nháp, và lưu bản JPEG có dấu vào **Photos/album** nếu đã cấp quyền.
5. Việc **gửi Evidence lên Backend là thao tác riêng**, không đồng nghĩa với lưu album.
6. API Evidence phân biệt danh sách, lấy ảnh và verify, được bảo vệ bằng lớp xác thực.

**Giới hạn bằng chứng:** Hash `MATCH` đối chiếu nội dung file đang lưu với hash máy chủ; không xác minh độc lập tọa độ/giờ trên thiết bị. Cần thử các trường hợp GPS từ chối, GPS cũ, upload thất bại và quyền truy cập ảnh thuộc phiếu khác.

## 6. Giao diện và hệ thống thiết kế

Các quyết định UI đã được chốt trong các vòng tinh chỉnh:

- Nền chính **trắng**; ô thao tác sử dụng màu thương hiệu thay vì đều trắng.
- Thanh điều hướng dưới có **5 mục**: Trang chủ, Công việc, Camera, Lịch sử, Tài khoản.
- Camera nằm giữa, lớn và nổi bật hơn các tab còn lại.
- Safe area theo iPhone, không chồng lên Dynamic Island/status bar.
- Trong Công việc, phần **Công việc chính** và **Đề Xuất** dùng lưới 3 cột cân đối, icon và chữ thẳng trục.
- Các lưới ảnh cần giữ khoảng cách lề trái/phải cân nhau.

Thay đổi UI mới phải thử lại iOS và tránh hiển thị hai header/ hai bottom navigation chồng nhau.

## 7. Giới hạn về môi trường hiện có

- Backend local khi kiểm thử dùng `127.0.0.1:5001`; code trong snapshot có default `5000` nếu không set `PORT`.
- Web local từng dùng `3000`, Expo Metro dùng `8081`.
- CORS Web Expo phải dùng đúng origin đang phát sinh request.
- Cloudflare Quick Tunnel là công cụ demo không có bảo đảm uptime. Khi domain đổi, `.env.local` của Mobile phải trỏ sang HTTPS endpoint **đã kiểm tra**.
- Prisma config đã có biện pháp ngăn dùng sai database trong một số luồng QA. **Không bypass guard** để chạy lệnh database thuận tiện hơn.

## 8. Điều gì phải kiểm tra lại khi nhận code?

- `git`/version, `package.json`, `prisma/schema.prisma` và danh sách migrations hiện hành.
- API route hiện hành (không dựa hoàn toàn vào route được ghi trong tài liệu cũ).
- Cấu hình `PORT`, `CORS_ORIGIN`, `DATABASE_URL` và quyền tài khoản; không in secrets.
- Đối chiếu database target và kế hoạch backup trước bất kỳ thay đổi có ghi.
- Build/lint/typecheck và báo cáo QA mới nhất.

Liên kết: [README](../../README.md) · [Nghiệp vụ](BUSINESS_RULES.md) · [QA](QA_HANDOVER.md) · [Bảo mật](SECURITY_AND_DATABASE.md).
