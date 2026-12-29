# WaveHouse Management System — V2.1.1

**Hệ thống quản lý vận hành kho và chuỗi điểm bán ĐỘC LẬP CÀ PHÊ**  
Đồ án chuyên ngành · Web quản trị + Android nội bộ + Backend + PostgreSQL + AI hỗ trợ quyết định.

> **Cập nhật:** 29/12/2026 (ICT, UTC+7).  
> **Checkpoint hiện tại:** R8.2 — Android APK V2.1.1 đã build thành công; đã tải bộ cài. Chưa có xác nhận cài đặt và QA bản V2.1.1 trên điện thoại thật. R8.3 OTA đã qua kiểm tra tương thích, chưa publish; R8.4 GitHub Auto Update và R8.5 nghiệm thu cuối chưa hoàn thành.  
> **Baseline phát hành đã xác minh từ metadata EAS:** `c3ec4338b8b3352e72bf134cf142024fb51cbd4b`. Đây không phải cam kết rằng HEAD Git hoặc deployment đang chạy vẫn là SHA này.  
> **Nguồn:** README bàn giao đến 14/12/2026, snapshot mã nguồn/bản vá và nhật ký do chủ dự án cung cấp đến 29/12/2026. Không có quyền truy cập trực tiếp máy phát triển, GitHub private, Render, Vercel, Expo hay Aiven để kiểm tra trạng thái live khi soạn tài liệu.

**Người mới hoặc AI tiếp nhận: đọc mục 1, 2, 12 và 15 trước.** Không bắt đầu lại dự án, không lặp migration, không thay đổi giao diện điều hướng đã được chủ dự án chấp thuận.

## Mục lục

1. [Checkpoint và việc cần làm ngay](#1-checkpoint-và-việc-cần-làm-ngay)
2. [Nguyên tắc phát triển và giới hạn phạm vi](#2-nguyên-tắc-phát-triển-và-giới-hạn-phạm-vi)
3. [Mục tiêu, nghiệp vụ và phân quyền](#3-mục-tiêu-nghiệp-vụ-và-phân-quyền)
4. [Kiến trúc và bản đồ mã nguồn](#4-kiến-trúc-và-bản-đồ-mã-nguồn)
5. [Môi trường phát triển và cấu hình](#5-môi-trường-phát-triển-và-cấu-hình)
6. [Database, migration và dữ liệu DEMO](#6-database-migration-và-dữ-liệu-demo)
7. [Secure Capture và Evidence](#7-secure-capture-và-evidence)
8. [AI Forecasting và Adaptive Learning](#8-ai-forecasting-và-adaptive-learning)
9. [R7 — Giá vốn và chi phí](#9-r7--giá-vốn-và-chi-phí)
10. [Giao diện, avatar và quản trị tài khoản](#10-giao-diện-avatar-và-quản-trị-tài-khoản)
11. [Git, deployment và khắc phục sự cố](#11-git-deployment-và-khắc-phục-sự-cố)
12. [Android Release và OTA](#12-android-release-và-ota)
13. [QA, bảo mật và tiêu chí nghiệm thu](#13-qa-bảo-mật-và-tiêu-chí-nghiệm-thu)
14. [Roadmap, giới hạn và lịch sử phát triển](#14-roadmap-giới-hạn-và-lịch-sử-phát-triển)
15. [Hướng dẫn tiếp nhận dành cho Developer và AI](#15-hướng-dẫn-tiếp-nhận-dành-cho-developer-và-ai)

## 1. Checkpoint và việc cần làm ngay

### 1.1. Địa chỉ hệ thống

| Thành phần | Địa chỉ / thông tin |
|---|---|
| GitHub | https://github.com/xuanhiepwork/wavehouseManagement |
| Web Production | https://wavehouse-web-iota.vercel.app/ |
| Backend Production | https://wavehousemanagement.onrender.com/ |
| Mobile API base | https://wavehousemanagement.onrender.com/api |
| Render Dashboard | https://dashboard.render.com/web/srv-dc76vrsipgvc73fh8m00 |
| Vercel Dashboard | https://vercel.com/dashboard |
| Aiven Console | https://console.aiven.io/ |
| Expo Project | https://expo.dev/accounts/doclapgroup/projects/wavehouse |
| APK V2.1.1 — trang tải | https://expo.dev/accounts/doclapgroup/projects/wavehouse/builds/35efd19a-4d2a-42ef-9f9a-5dcefff058b9 |
| Expo Updates | https://expo.dev/accounts/doclapgroup/projects/wavehouse/updates |
| Repo local (máy phát triển cũ) | `D:\code\DoAn\WaveHouseManagement` |

Các URL là cấu hình/checkpoint đã ghi nhận, không bảo đảm uptime. Dashboard quản trị có thể yêu cầu tài khoản được cấp quyền. Không đưa link log có chữ ký tạm thời, secret hoặc tài khoản cá nhân vào tài liệu.

### 1.2. Trạng thái thực tế của bản phát hành

| Hạng mục | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| Web/Backend V2.1 | Đã triển khai; login phục hồi | Chủ dự án xác nhận đăng nhập Web và Mobile thành công sau sự cố Aiven; Website QA 9/9 PASS ở checkpoint trước R7 |
| PostgreSQL | PASS migration | 64 bảng `public`, 24 migrations thành công; avatar ACL `t/t/t/f`; 18 tài khoản, 5 chi nhánh, 450 báo cáo, 447 đã duyệt giữ nguyên tại lần kiểm tra |
| R1–R4 | IMPLEMENTED | URL, Camera phiên nghiệp vụ, Mobile và Web review; cần nghiệm thu Camera/GPS trên bản APK hiện tại |
| R5.1–R5.5B1 | IMPLEMENTED / offline QA | Planner, ngân sách, feedback, retrain, report viewer; không đồng nghĩa AI service đang hoạt động production |
| R5.5B2 | PASS — DEMO training | Hai lần huấn luyện từ schema DEMO Aiven, mỗi lần 60 chuỗi; chưa đủ dữ liệu nghiệp vụ hợp lệ để học thực tế |
| Biểu đồ cột / avatar | IMPLEMENTED | Logic biểu đồ 4/4 PASS; migration avatar PASS; Website QA đã được chủ dự án báo PASS trước R7 |
| Admin Rename / R7 | Đã commit và tích hợp release | `282fc79` + commit cấu hình Vitest + merge `c3ec433`; chủ dự án báo local QA xong, chưa có log tổng hợp R7/Production QA riêng để kiểm chứng độc lập |
| R8.1 | Git release checkpoint | Chủ dự án báo hoàn thành; EAS metadata xác nhận SHA release. Cần đối chiếu Render/Vercel SHA hiện tại |
| R8.2 | BUILD PASS | EAS `FINISHED`, version 2.1.1, versionCode 3; Expo Doctor 20/20, Mobile 491/491, typecheck PASS tại preflight |
| R8.2 — thiết bị thật | PENDING | Chủ dự án đã tải APK; chưa báo cài đè/đăng nhập V2.1.1 hoặc QA 10/10 |
| R8.3 | PREFLIGHT PASS | Channel production Active; runtime fingerprint trùng APK, chưa publish OTA hoặc xác minh thiết bị nhận OTA |
| R8.4 / R8.5 | PENDING | GitHub Auto Update và Final QA chưa hoàn thành |
| R6 — Weather API | DEFERRED | Chủ dự án yêu cầu bỏ khỏi scope phát hành; không triển khai lúc này |
| iOS | DEFERRED | Chỉ Android APK và Web trong scope hiện tại |

**Quy ước:** `IMPLEMENTED` = có mã; `PASS` = đạt kiểm thử cụ thể có bằng chứng; `USER-REPORTED` = chủ dự án xác nhận, chưa có log độc lập; `NOT_RUN` = chưa chạy; `NOT_VERIFIED` = chưa đủ bằng chứng; `BLOCKED` = có điều kiện chặn; `DEFERRED` = hoãn có chủ đích. Không suy diễn PASS của một bước thành nghiệm thu toàn hệ thống.

### 1.3. Thứ tự tiếp tục

- [x] Build APK V2.1.1 và kiểm tra fingerprint tương thích OTA.
- [x] Tải APK (chủ dự án xác nhận đã tải).
- [ ] Cài đè APK V2.1.1 trên Android thật; chạy checklist Mobile ở mục 13.
- [ ] QA Web sau release R7/Admin Rename, xác minh Render/Vercel đang chạy đúng SHA.
- [ ] Phát hành OTA đầu tiên từ đúng source đã build; kiểm chứng update ID/lượt chạy trên điện thoại.
- [ ] Cấu hình GitHub Auto Update có guard runtime, quota, quyền và approval (R8.4).
- [ ] Final QA, bảo mật, backup/restore, phân phối nội bộ và bàn giao (R8.5).

Không build lại APK chỉ để kiểm tra OTA. Không chạy lại các seed/migration đã thành công. Nếu có lỗi mới, xác định đúng lớp gây lỗi trước khi sửa.

## 2. Nguyên tắc phát triển và giới hạn phạm vi

Đây là các quyết định của chủ dự án có hiệu lực cho các lần phát triển tiếp theo:

- **Không thay đổi Sidebar Web/Mobile, Header, Navigation, bố cục, màu sắc, kích thước, icon, tên/thứ tự/nhóm menu hoặc quyền hiển thị hiện tại.** Chỉ sửa khi chủ dự án yêu cầu rõ. Tích hợp chức năng vào trang đang có; xin phê duyệt trước khi thêm menu. Không áp dụng lại đề xuất thiết kế Sidebar cũ trong README lịch sử.
- Tiếp tục phát triển trên `test`; `main` dành cho Production. Không tự tạo branch phát triển mới, tự commit/push/merge/deploy, publish OTA hoặc migration khi chưa được yêu cầu. Backup branch cục bộ trước release được phép theo quy trình đã duyệt.
- Ưu tiên patch có guard hash/preflight/backup, PowerShell chạy được trên Windows, QA theo đợt; tái sử dụng code, không rewrite toàn bộ. Không yêu cầu Codex hay connector GitHub để tiếp tục.
- **Chỉ QA Mobile trên điện thoại Android thật, không Emulator.** Phân phối APK nội bộ, không bắt buộc Expo Go/Metro khi dùng bản release. iOS, Google Play/App Store và PWA thay thế app chưa thuộc scope.
- Weather API hoãn. Không mua domain, nâng gói hosting hay mua AI API chỉ để hoàn thiện đợt này. Mục tiêu không phát sinh thêm chi phí; kiểm tra quota/điều khoản thật trước mỗi deploy/build/update, không khẳng định dịch vụ miễn phí mãi mãi hoặc phù hợp thương mại.
- PostgreSQL Native cho QA local, không dựng MongoDB/Docker QA cũ; giữ Docker Backend trên Render. Database Aiven là dữ liệu đang phục vụ hệ thống, không phải sandbox.
- Không sửa hoặc xóa dữ liệu nghiệp vụ để làm đẹp demo; tách rõ dữ liệu thật, DEMO và số liệu ước tính. AI chỉ tư vấn, người có quyền phê duyệt nghiệp vụ.
- Không lặp lại kiểm thử cũ chỉ vì README nhắc tới; xác định commit, source diff và phạm vi ảnh hưởng. Không bỏ qua test chặn release, không sửa kết quả kiểm thử thành PASS.

## 3. Mục tiêu, nghiệp vụ và phân quyền

### 3.1. Phạm vi hệ thống

WaveHouse quản lý chuỗi quầy takeaway/cửa hàng và kho bếp trung tâm: nguyên liệu, sản phẩm/size, công thức, nhập/xuất, tồn, kiểm kê; tổ chức, nhân sự, lịch rảnh, phân công và công bố ca; bán hàng theo ca, đối soát, giao nhận, xử lý sai lệch; ảnh minh chứng; AI dự báo, phương án phân phối, ngân sách và báo cáo giá vốn ước tính.

```mermaid
flowchart LR
  A[Nhập nguyên liệu] --> B[Kho trung tâm]
  B --> C[Mẻ sản xuất]
  B --> D[Kế hoạch phân phối]
  C --> D
  D --> E[Chuyến giao và thực nhận]
  E --> F[Tồn điểm bán]
  F --> G[Bán hàng theo ca]
  G --> H[Báo cáo và xét duyệt]
  F --> I[Kiểm kê và điều chỉnh]
  H --> J[AI / báo cáo quản trị]
  I --> J
```

Sơ đồ mô tả nghiệp vụ, **không ngụ ý bán hàng tự động trừ tồn** hoặc dữ liệu AI là tiêu hao vật lý. Duy trì sổ movement, transaction và trạng thái chứng từ; không trừ tồn hai lần. Chỉ chứng từ được duyệt/ghi sổ đúng trạng thái mới ảnh hưởng nghiệp vụ tương ứng.

### 3.2. Sáu vị trí nghiệp vụ

Mô hình hiện có kết hợp `UserRole`, `WorkKind`, `areaId`, `branchId` thay vì sáu enum `UserRole` mới. Đối chiếu `backend/prisma/schema.prisma` và `backend/src/services/workforce-policy.ts` trước mọi sửa đổi.

| Vị trí | UserRole | WorkKind | Phạm vi chính |
|---|---|---|---|
| Nhân viên quầy (`COUNTER_STAFF`) | STAFF | SALES | Khu vực, điểm bán được phân công theo ca |
| Nhân viên cửa hàng (`STORE_STAFF`) | STAFF | STORE | Cửa hàng được gán |
| Nhân viên vận hành (`OPERATIONS_STAFF`) | STAFF | KITCHEN_DELIVERY | Kho, bếp, giao hàng theo nhiệm vụ/quyền |
| Quản lý khu vực (`AREA_MANAGER`) | BRANCH_MANAGER | SALES | Khu vực được gán |
| Quản lý tổng (`GENERAL_MANAGER`) | BRANCH_MANAGER | GENERAL_MANAGER | Toàn chuỗi; profile hợp lệ không gán khu vực/chi nhánh |
| Quản trị viên (`ADMIN`) | ADMIN | SALES | Toàn hệ thống, quản trị tài khoản/cấu hình |

Quản lý tổng không đồng nghĩa Admin. Không tự nâng quyền do scope toàn chuỗi. Marketing/Kế toán chưa triển khai. Profile không hợp lệ phải fail closed, không cấp quyền mặc định.

### 3.3. Ma trận nghiệp vụ (tóm tắt, không thay thế policy)

| Nghiệp vụ | Quầy | Cửa hàng | Vận hành | QL khu vực | QL tổng | Admin |
|---|---|---|---|---|---|---|
| Lịch rảnh | Bản thân | Bản thân | Bản thân, lịch riêng | — | — | — |
| Phân ca/công bố | — | — | — | Khu vực bán hàng | Toàn chuỗi | Toàn chuỗi |
| Báo cáo bán hàng | Theo ca/scope | Cửa hàng | — | Khu vực | Toàn chuỗi | Toàn chuỗi |
| Kiểm kê | Theo quyền/scope | Cửa hàng | Theo nhiệm vụ kho | Khu vực | Theo quyền | Theo quyền |
| Kho bếp/giao hàng | Không mặc định | Không mặc định | Theo nhiệm vụ | Theo quyền | Theo quyền | Theo quyền |
| Phê duyệt/đối soát | — | — | Không mặc định | Theo quyền khu vực | Theo quyền | Theo quyền |
| Quản trị tài khoản/avatar | — | — | — | — | — | Có |
| Báo cáo R7 / feedback AI | — | — | — | — | — | Có |

`—` = không cấp mặc định. Quyền xem không đồng nghĩa quyền ghi/phê duyệt. Với G6 (sai lệch giao nhận), G7 (thu hồi/đối soát), G8 (hủy hàng), kiểm tra chính xác actor, scope, trạng thái, người tạo/nhận/duyệt độc lập theo service. Web tạo yêu cầu G7/G8; Mobile xem/duyệt theo quyền hiện có, chưa mở rộng tạo yêu cầu mới. Không dùng client role/ID tự khai để cấp quyền; bảo vệ danh sách, truy cập ID trực tiếp, export, ảnh và thao tác ghi tại Backend.

### 3.4. Lịch làm việc

- Nhân viên đăng ký lịch rảnh tuần sau vào thứ Năm, tối thiểu 4 buổi khác nhau. Lịch rảnh không phải cam kết được phân đủ 4 ca.
- Tuần và ngày nghiệp vụ theo `Asia/Ho_Chi_Minh`. Xác minh cửa sổ thời gian từ policy hiện hành; không hard-code các hạn giờ từng được đề xuất nhưng chưa duyệt.
- Quầy đang hoạt động: 1–3 nhân viên/quầy/ca khi công bố; lịch nháp có thể chưa đủ người. Không áp giới hạn này cho cửa hàng nếu policy không quy định.
- Không trùng thời gian, không ngoài scope, kiểm tra tài khoản hoạt động. Giới hạn đồng thời thực thi ở Backend/transaction, không chỉ dropdown.
- Tách lịch bán hàng và vận hành (bếp, kho, giao hàng). Lịch đã công bố khác lịch nháp; sửa lịch chính thức cần lý do/audit, hiện scope đã thống nhất chỉ điều chỉnh ngày tương lai. Không tự mở ngoại lệ trong ngày.
- Ghi UTC cho timestamps, hiển thị giờ Việt Nam; `businessDate` là ngày nghiệp vụ, không đơn giản cắt ngày UTC đối với thời gian địa phương.

## 4. Kiến trúc và bản đồ mã nguồn

```mermaid
flowchart TD
  W[Web React / Vite - Vercel] -->|Same-origin /api rewrite| B[Express API - Render Docker]
  M[Android Expo APK] -->|HTTPS /api| B
  B -->|PrismaPg / TLS| D[(Aiven PostgreSQL)]
  B -.->|Internal AI API khi cấu hình| AI[FastAPI / Ridge]
  D -.->|Export được cấp quyền / offline| T[Training và evaluation]
  T -.->|Artifact ứng viên; review trước activation| AI
  GH[GitHub main] --> W
  GH --> B
  GH -.->|Release có kiểm soát| E[EAS Build / Update]
  E --> M
```

Web và Mobile dùng chung API, tài khoản, phân quyền, DB. Không kết nối PostgreSQL từ client. AI service chưa có bằng chứng deploy online đầy đủ; đường localhost của máy phát triển không truy cập được từ Render.

| Thư mục / file | Trách nhiệm |
|---|---|
| `backend/src/server.ts`, `app.ts` | Khởi động, middleware, đăng ký router; kết nối DB trước `listen` |
| `backend/src/config/postgres.ts`, `db/prisma.ts` | Chọn DB, TLS CA, kiểm tra role/database/UTC/readiness |
| `backend/prisma/schema.prisma`, `migrations/` | Schema và lịch sử migration thực tế |
| `backend/src/routes/`, `services/`, `utils/` | API, business rules, auth/RBAC, validation, SQL |
| `backend/test/`, `backend/scripts/` | Unit/route tests, QA/smoke tools |
| `web/src/workspace/` | Giao diện quản trị, dashboard, catalog, scheduling, management |
| `web/src/workspace/ai4/` | AI Advisory/AdaptivePlan/feedback/report/cost reference |
| `web/vercel.json` | Vercel rewrite API + SPA routing |
| `mobile-app/src/app/`, `src/navigation/` | Expo Router, điều hướng và role guard |
| `mobile-app/src/design/doclap/` | UI thương hiệu, AccountAvatar, BrandAccountScreen |
| `mobile-app/src/field/` | Tác nghiệp, kho, lịch, giao nhận, camera, evidence |
| `mobile-app/app.json`, `eas.json`, `assets/` | Native identity, icon, version, EAS, OTA config |
| `ai-service/app/data/`, `app/ml/`, `app/api/` | Chuẩn hóa export, features/model, training/evaluation, API nội bộ |
| `docs/handover/` | Tài liệu chuyên sâu/historical QA (kiểm tra tồn tại) |

### 4.1. Công nghệ và hợp đồng API

Node.js 24 (máy cũ v24.12.0), Express 5, TypeScript, Prisma 7.10.1 + `@prisma/adapter-pg`, PostgreSQL; React/Vite, React Native/Expo SDK 58, Expo Router; Python/FastAPI/Pydantic và Ridge Regression. Version thực tế lấy từ lockfile/package.json và môi trường, không nâng đồng loạt theo thông báo CLI.

Các route đã quan sát trong source/patch tham chiếu (tham số chi tiết đọc router và client tương ứng):

| API | Mục đích |
|---|---|
| `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/change-password` | Xác thực và phiên |
| `GET /api/auth/me/avatar` | Ảnh của chính tài khoản có phiên hợp lệ |
| `GET/PATCH /api/users/:id/avatar` | Admin đọc/cập nhật avatar người khác |
| `/api/ingredients`, `/api/products`, `/api/recipes` | Danh mục |
| `/api/users`, `/api/areas`, `/api/operational-branches` | Quản lý tổ chức/nhân sự theo quyền |
| `/api/scheduling`, `/api/sales-reports`, `/api/dashboard/summary` | Lịch, báo cáo, tổng quan |
| `/api/inventory`, `/api/kitchen`, `/api/kitchen-planning`, `/api/distribution` | Kho và điều phối |
| `/api/transfer-receipts`, `/api/delivery-discrepancies`, `/api/delivery-reconciliation`, `/api/stock-writeoffs`, `/api/stock-audit` | Thực nhận, G6/G7/G8, audit |
| `/api/evidence`, `/api/capture-sessions` | Evidence và Secure Capture (mục 7) |
| `/api/restock-planning/recommendations`, `/api/restock-planning/ai-evidence`, `/api/restock-planning/ai-training-export` | Dự báo, minh chứng lịch sử và xuất dữ liệu AI |
| `/api/ai-feedback`, `/api/ai-demo/forecast` | Phản hồi và demo AI có điều kiện |
| `GET /api/dashboard/cost-overview` | R7 — Admin-only, read-only |

Swagger `/api-docs` và `/api-docs.json` có trong snapshot. Cần kiểm tra routing/feature flags thực tế trước khi dùng. Không lấy danh sách này làm đặc tả request body hoàn chỉnh; không tự thêm route trùng hoặc giả định mọi API public. Các session auth trong snapshot được quản lý phía Backend bằng map trong bộ nhớ; restart có thể làm mất phiên, cần xác minh nếu triển khai nhiều instance.

## 5. Môi trường phát triển và cấu hình

### 5.1. Chuẩn bị

Windows PowerShell, Git, Node/npm, Python runtime hiện có, PostgreSQL Native 18.7 (máy cũ: `D:\tools\postgresql18\pgsql\bin`), EAS CLI đang dùng. Android SDK/ADB tùy chọn để kiểm tra **thiết bị thật**. QA local sử dụng DB độc lập, không dùng Docker QA hoặc Aiven write. Dùng lockfile và môi trường ảo đã có; không tự nâng npm/Expo/EAS/Prisma khi chưa cần.

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement" # đổi theo máy thực tế
git branch --show-current
git rev-parse HEAD
git status --short
git diff --stat
node --version
npm --version
```

Kiểm tra `package.json` từng module, `.env.example` nếu có, các README con và script QA trước khi chạy. Không in `Get-Content .env`, DATABASE_URL, token hay secret. Không dùng credential từng xuất hiện trong chat/log làm nguồn cấu hình.

### 5.2. Biến môi trường

| Biến | Vị trí / giá trị hoặc mục đích |
|---|---|
| `NODE_ENV` | Render `production`; local/test theo runner |
| `HOST`, `PORT` | Render `0.0.0.0`, `5000`; local loopback, từng dùng 5001 |
| `CORS_ORIGIN` | Render `https://wavehouse-web-iota.vercel.app`; local khớp origin Vite thực tế |
| `DATABASE_URL` | Secret Backend; production `wavehouse_app` tại Aiven, `wavehouse_dev`, `sslmode=require` theo validation code |
| `AIVEN_CA_PEM` | Secret/config Render chứa CA PEM đúng service; runtime xác minh TLS |
| `AIVEN_CA_PATH` | Đường dẫn CA khi runtime hỗ trợ; xác minh trước dùng |
| `CATALOG_POSTGRES_TARGET` | Local/aiven theo `postgres.ts`; không bật Aiven trong QA local |
| `AIVEN_DB_PASSWORD` | Secret cho cấu hình dev chọn Aiven; không commit |
| `TEST_DATABASE_URL` | QA local riêng, không trỏ production |
| `POSTGRES_READ_ONLY` | `true` cho probe chỉ đọc; không bật toàn runtime vận hành nếu cần ghi |
| `AIVEN_ADMIN_DB_PASSWORD` | Chỉ DBA chạy migration được duyệt; không dùng trong Backend runtime |
| `WAVEHOUSE_CAPTURE_V21` | `1` bật Secure Capture; mặc định không tự bật nếu chưa phê duyệt |
| `WAVEHOUSE_AI_FEEDBACK` | `1` bật API feedback; kiểm tra trạng thái deploy |
| `WAVEHOUSE_AI_DEMO_ENABLED`, `WAVEHOUSE_AI_DEMO_FIXTURE` | Demo local theo guard; không dùng để giả lập production |
| `WAVEHOUSE_AI3_SHARED_KEY`, `WAVEHOUSE_AI3_MODEL_ARTIFACT` | Secret và đường dẫn artifact AI server; xác minh cấu hình URL phía Backend từ source |
| `EXPO_PUBLIC_API_BASE_URL` | Mobile/EAS production `https://wavehousemanagement.onrender.com/api` |

Backend có thể đọc `.env.local`, `.env`, `.env.postgres` theo code và thứ tự ưu tiên hiện hành; kiểm tra nguồn override trước debug. Web production dùng `/api` cùng origin qua rewrite, không tự thêm URL Render trực tiếp hoặc lặp `/api`. `EXPO_PUBLIC_*` được đóng vào bundle, tuyệt đối không chứa secrets.

### 5.3. Chạy local (sau khi đã cấu hình DB QA đúng)

Mỗi module một terminal. Các lệnh sau không tạo DB, không migrate Aiven. Local DB phải được khởi tạo bằng runner/schema đã kiểm tra; snapshot QA từng sử dụng `127.0.0.1:5433`, `wavehouse_test`, `wavehouse_dev`, `wavehouse_shadow` trong cluster cô lập. Cùng tên `wavehouse_dev` không có nghĩa là cùng database cloud.

```powershell
# Backend
Set-Location "D:\code\DoAn\WaveHouseManagement\backend"
npm ci
npm run prisma:validate
npm run build
npm run dev
```

```powershell
# Web
Set-Location "D:\code\DoAn\WaveHouseManagement\web"
npm ci
npm run dev
```

Mở URL Vite in ra (cũ thường `http://localhost:3000`). Dùng `npm ci` khi thiết lập mới/lockfile đổi; không cài lại nếu dependencies còn đúng. Backend `npm run build` gồm Prisma generate offline và `tsc`; không cần DB migration để generate.

```powershell
# Mobile development (Android thật; chỉ khi cần sửa source)
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
npm ci
npm run typecheck
npm test
npx expo start --lan
```

Điện thoại và máy dev phải truy cập được API dev được phê duyệt; loopback điện thoại không phải loopback PC. Nếu dùng USB/ADB reverse, cấu hình cổng chính xác và QA cô lập. Expo Go chỉ phù hợp nếu native modules tương thích; dùng bản build độc lập cho acceptance. Không dùng nhiều host flags Expo đồng thời; Metro/tunnel không cần cho APK release. Không mở Emulator.

```powershell
# AI local (dùng runtime đã cài dependencies đúng với source)
Set-Location "D:\code\DoAn\WaveHouseManagement\ai-service"
$python = ".\.venv\runtime\Scripts\python.exe"
& $python -m uvicorn app.main:app --host 127.0.0.1 --port 8010
```

Kiểm tra README/requirements và các biến AI trước khi chạy; cổng 8010 là cấu hình local từng dùng. Dockerfile AI có cổng riêng; không suy ra đã có AI hosting. Không khởi động AI bằng artifact DEMO với nhãn production.

## 6. Database, migration và dữ liệu DEMO

### 6.1. Cấu hình và quyền

- Aiven PostgreSQL, database `wavehouse_dev`, schema nghiệp vụ `public`; host đã xác minh trong log là `do-an-he-thong-quan-ly-kho-do-an-2026.b.aivencloud.com`, port `24631`. Lấy endpoint hiện tại từ Aiven Console khi tiếp nhận, không hard-code IP.
- `wavehouse_app`: role runtime, không superuser/createdb/createrole/replication/bypassrls. `avnadmin`: DBA/migration chỉ dùng khi được duyệt. Không cấp Admin DB cho ứng dụng.
- Prisma runtime dùng CA với `rejectUnauthorized: true`, xác minh `current_database`, `current_user`, `session_user`, TLS và role isolation; V2.1 đặt timezone UTC qua startup options.
- Một số probe `psql` cũ sử dụng `verify-ca` do lỗi `verify-full` với IP SAN; `verify-ca` xác minh CA nhưng không xác minh hostname như `verify-full`. Không áp dụng việc hạ kiểm tra hostname vào Node production; ưu tiên Node pg TLS nghiêm ngặt như runtime. Không sử dụng `sslmode=disable` hay `rejectUnauthorized:false`.

### 6.2. Migration checkpoint

| Mốc | Bảng public | Migrations | Thay đổi |
|---|---:|---:|---|
| V2 trước Secure Capture | 58 | 21 | Workforce, lịch, audit và nghiệp vụ cũ |
| V2.1 Camera + AI feedback | 63 | 23 | 4 bảng capture và 1 bảng feedback |
| V2.1.1 Avatar | 64 | 24 | `user_avatars` |

Migration V2 đã ghi nhận: `20261203090000_workforce_profiles`, `20261203140000_schedule_publication`, `20261203160000_schedule_amendment_audit`. Ba migration mới nhất:

- `20261214140000_capture_sessions`: `capture_fences`, `capture_windows`, `capture_sessions`, `capture_reviews`.
- `20261227100000_ai_feedback`: `ai_plan_feedback`.
- `20261228183000_user_avatars`: `user_avatars` (additive, avatar tùy chọn).

Log ngày 28/12 xác nhận `AVATAR_PRODUCTION_MIGRATION=PASS`, `SCHEMA=64|24`, Prisma `Database schema is up to date!`, counts nghiệp vụ trước/sau `18|5|450|447`. Runtime app được cấp SELECT cho 5 bảng capture/feedback, INSERT/UPDATE sessions + feedback, INSERT reviews theo migration rollout; xác minh ACL thực tế nếu cần cấu hình fence/window hoặc mở rộng chức năng. `user_avatars` cấp SELECT/INSERT/UPDATE, không DELETE (`t|t|t|f`). R7 và Admin Rename không yêu cầu migration mới. Không thay migration đã apply hoặc sửa `_prisma_migrations` bằng tay.

### 6.3. Kiểm tra và backup

Nguồn sự thật: schema + migration trong Git và metadata PostgreSQL tại thời điểm kiểm tra. Dùng user được cấp quyền, chỉ đọc; ví dụ SQL đếm bảng và migration:

```sql
SELECT current_database(), current_user, current_setting('TimeZone');
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
SELECT COUNT(*) FROM public._prisma_migrations
WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;
SELECT migration_name FROM public._prisma_migrations
WHERE finished_at IS NULL AND rolled_back_at IS NULL;
```

Số bảng nhìn thấy phụ thuộc quyền role; lịch sử từng có `wavehouse_app` thấy 56 bảng trong khi DBA thấy 58, không suy ra mất bảng. Với admin migration đã duyệt, sử dụng `backend/prisma.config.aiven.ts`, secret nhập riêng và Prisma CLI theo lockfile. Kiểm tra đúng endpoint, pending migration, checksum/drift, ACL, transaction, tương thích client và kế hoạch rollback. Không chạy lệnh deploy trong quá trình đọc README.

Bản sao lưu được ghi nhận (máy cũ, không lưu trong Git):

| Backup | Kiểm tra ghi nhận |
|---|---|
| `WaveHouse-Demo-Final-20261213-133526/wavehouse_dev.dump` | 641682 bytes, `pg_restore --list` PASS |
| `WaveHouse-V21-PreMigration-20261228-173816/wavehouse_dev.dump` | SHA-256 khớp tại preflight migration |
| `WaveHouse-V211-Backup-20261228-191727/wavehouse_dev.dump` | SHA-256 khớp tại preflight avatar; backup trước avatar và trước các schema AI DEMO mới |

Đường dẫn gốc dưới Documents của người phát triển. File dump/list/hash PASS không chứng minh restore đầy đủ. Cần tạo backup mới và thử phục hồi trên DB riêng trước lần migration/đợt vận hành quan trọng tiếp theo. Không commit dump, ảnh hoặc dữ liệu cá nhân. Không dùng `migrate reset`, `db push`, `DROP`, `TRUNCATE`, seed lại hay restore đè production để xử lý lỗi.

### 6.4. Dữ liệu nghiệp vụ DEMO trong public

Snapshot đã ghi nhận: 18 tài khoản, 5 điểm bán, 3 khu vực, 1 kho trung tâm, 22 nguyên liệu, 10 sản phẩm, 24 variants, 12 công thức DEMO active/86 dòng định lượng. Không coi đây là số liệu live hiện tại.

| Chi nhánh | Địa điểm | Mã UUID dùng trong audit AI |
|---|---|---|
| HS-1 | 117/1 Hoàng Sa | `31f52b08-76af-479a-8672-936e1334df7f` |
| HS-2 | 312/4 Hoàng Sa | `06a870dd-49f5-4ac9-9d09-02ce4cd445f6` |
| NTHX | Ngã Tư Hàng Xanh | `7eea65fa-fd2d-4d04-833e-3e00fcc2e3b4` |
| PVT-1 | 134 Phan Văn Trị | `99c2ddde-cc81-4674-b14d-ae39bca60f7c` |
| PVT-2 | 450 Phan Văn Trị | `976ca7d9-fd5a-4b30-83fb-0c8fb06f8603` |

Kho GV1; định danh/loại điểm bán và phân vùng phải đối chiếu API/DB hiện tại, không tự đoán tọa độ hoặc tự gán lại chi nhánh. UUID trên phục vụ duy trì mapping, không phải thông tin xác thực.

Dữ liệu bán hàng DEMO 10/11–09/12/2026: 450 báo cáo (5 × 30 × 3 ca), 447 APPROVED, 1 DRAFT, 1 SUBMITTED, 1 RETURNED; 5.358 dòng đã duyệt, 45.268 ly, doanh thu giả lập 1.124.083.000 VND. 3 báo cáo chưa duyệt được giữ nguyên. Có 5 phiếu kiểm kê DEMO đã duyệt, 139 movements và 71 số dư chi nhánh từng đối chiếu; kho trung tâm có 3 phiếu nhập đã ghi sổ, 9 mẻ sản xuất, 2 chuyến hoàn tất (5 điểm/chuyến), 17 số dư từng đối chiếu. Không có bằng chứng ghi nhận tiêu hao nguyên liệu vật lý theo công thức cho các báo cáo DEMO này. Không tự động trừ thêm tồn, tự phê duyệt report cũ hoặc gán chứng cứ công thức giả.

### 6.5. Hai schema DEMO AI độc lập

Đã seed và train thành công cả hai đợt ngày 28/12/2026 bằng `avnadmin`. Các bảng không nằm trong `public`, không thuộc 24 migrations, không làm tăng doanh thu/tồn kho chính thức và không cấp truy cập cho `wavehouse_app` theo script seed.

| Schema | Khoảng ngày | Báo cáo | Dòng bán | Mẫu nhu cầu | Chuỗi ứng viên |
|---|---|---:|---:|---:|---:|
| `ai_demo_r55b2_v1.training_lines` | 29/09–27/12/2026 | 1350 | 4050 | 5400 | 60 |
| `ai_demo_r55b2_20261110.training_lines` | 10/11/2026–07/02/2027 | 1350 | 4050 | 5400 | 60 |

Bộ thứ hai là bộ tham chiếu DEMO chính. Mỗi bộ 5 branch giả, 3 ca/ngày, 3 sản phẩm DEMO, 4 nguyên liệu/đơn vị; 12 chuỗi/branch, 90 ngày. Tổng hai lần chạy 120 ứng viên, **không phải 120 mô hình production đang hoạt động**. Dữ liệu mang nhãn `SYNTHETIC_DEMO_ONLY`. Không gộp hai khoảng chồng lấn để train như 180 ngày độc lập. Bộ thứ hai dùng đồng hồ mô phỏng `2027-02-08T01:00:00+07:00`; có ngày tương lai so với thời điểm thực thi. Không coi đây là dự báo đã được kiểm chứng bằng dữ liệu tương lai thật.

Các gói `WaveHouse-R55B2-Aiven-DEMO.zip` và `WaveHouse-R55B2-Aiven-DEMO-20261110.zip` chứa `Seed-WaveHouse-AI-DEMO.sql`, `Train-WaveHouse-AI-DEMO.py`, README và self-test. **Đã chạy seed, không chạy lại.** Nếu cần tái kiểm thử, dùng công cụ train đọc schema sẵn có, tạo thư mục report mới ngoài repo. Không xóa schema khi chưa xác minh backup và được duyệt. Không dùng tài khoản `avnadmin` làm credential AI online.

## 7. Secure Capture và Evidence

### 7.1. R2–R4: workflow phiên chụp

6 loại phiên nghiệp vụ dùng chung, không phải 6 màn camera độc lập:

| Loại | Mục đích |
|---|---|
| `ARRIVAL` | Ghi nhận thời gian đến |
| `CHECK_IN` | Check-in điểm bán |
| `STOP_ACCEPTING_CUSTOMERS` | Ngưng nhận khách |
| `END_SHIFT_ICE` | Ảnh thùng đá cuối buổi |
| `CLEANUP` | Ảnh sau vệ sinh |
| `CHECK_OUT` | Kết thúc/rời điểm bán |

Không áp mọi phiên bắt buộc cho mọi ca/vai trò; dùng cửa sổ capture đã cấu hình và phân công hiện hành. `capture_fences` chứa geofence; `capture_windows` gắn assignment/version/type; `capture_sessions` lưu phiên, token hash, timestamps, device facts, photo bytes/hash; `capture_reviews` lưu quyết định ngoại lệ. Không tự tạo tọa độ từ địa chỉ, không tự cấp quyền ghi fence/window cho runtime nếu chưa có API và quy trình cấu hình phù hợp.

Luồng: auth + scope + assignment → Server phát challenge một lần → GPS foreground mới + camera trực tiếp → gửi ảnh/metadata/challenge qua HTTPS → Backend xác minh và tiêu thụ phiên trong transaction → ghi trạng thái → quản lý review đúng quyền. Phiên hết hạn, lặp ảnh/challenge, sai phân công hoặc không đủ điều kiện không được tự PASS.

### 7.2. Tham số và giới hạn

- Challenge 120 giây; GPS freshness 30 giây; accuracy tối đa 50 m; bán kính tham chiếu 100 m, điều kiện bảo thủ `distance + accuracy <= radius`. Kiểm tra config fence/window và policy hiện tại trước khi đổi.
- Timestamp Server, device capture time và GPS timestamp lưu phân biệt; UTC transport, nghiệp vụ theo giờ Việt Nam.
- Chụp trực tiếp, không dùng album cho phiên xác minh; không theo dõi vị trí nền. Tín hiệu mock không có thì `UNKNOWN`, không mặc định an toàn.
- Trạng thái thực tế cần đối chiếu enum; code R2 dùng `ISSUED`, `PASS_CHECKS`, `PENDING_REVIEW`, `REJECTED` và quyết định review như `ACCEPTED`. Không đổi tên thành VERIFIED tùy ý.
- SHA-256 chứng minh bytes khớp hash, không chứng minh ảnh nguyên gốc, GPS thật, sạch sẽ hoặc thời điểm shutter tuyệt đối. Không tuyên bố chống gian lận 100%. Play Integrity, liveness/face recognition và tracking nền ngoài scope.
- Ảnh/GPS chỉ dùng đúng nghiệp vụ, không công khai URL, không log raw token/ảnh, giới hạn truy cập và thời hạn lưu theo chính sách được duyệt.

### 7.3. API và file liên quan

`backend/src/routes/capture-sessions.routes.ts` — `GET/POST /api/capture-sessions`, `POST /api/capture-sessions/:id/complete`, `GET .../:id/image`, `POST .../:id/review`; feature flag `WAVEHOUSE_CAPTURE_V21=1`. Đọc request schema, size limits, authorization và trạng thái từ router. `backend/src/services/evidence.service.ts` và API Evidence cũ vẫn dùng cho nghiệp vụ hiện có.

Mobile `src/field/timestamp/` và luồng Camera/phiên chụp; Web `CaptureReviewPanel` trong `SchedulingPage` (R4), không thêm menu. R2 có migration và QA local, R3 bổ sung Mobile tests, R4 hiển thị device facts/review. Kiểm tra quyền và feature flag live, fence/window thật, đầy đủ ảnh/phiên trước khi công nhận QA trên điện thoại V2.1.1. Không dùng SQL tạo ảnh hoặc phiên giả để đánh PASS.

## 8. AI Forecasting và Adaptive Learning

### 8.1. Mục tiêu và các thành phần

AI hỗ trợ dự báo nhu cầu nguyên liệu theo chi nhánh, ca, ngày, đơn vị; tư vấn lượng giao và chi phí theo tồn kho, mục tiêu/ngân sách. Không tự phê duyệt, ghi movement, thay đổi lịch hoặc tự kích hoạt model. Phân biệt ML thực sự với rule-based fallback, dữ liệu giả lập và phản hồi thủ công.

```mermaid
flowchart LR
  A[Approved sales revisions + historical recipe evidence] --> B[AI1: export / preparation]
  B --> C[AI2: features / Ridge registry]
  C --> D[AI3: authenticated inference]
  D --> E[Planner: base / reserve / budget]
  F[B7 rule fallback] --> E
  E --> G[Admin decision and feedback]
  G --> H[Offline audit / evaluation]
  B --> H
  H --> I[Candidate artifact + review]
  I -.->|Only after independent validation and approval| D
```

| Thành phần | Mã nguồn / quy tắc |
|---|---|
| B7 | Baseline nghiệp vụ dự báo/đề xuất dự phòng; giữ khi ML không có dữ liệu hoặc không khả dụng |
| AI1 | `backend/src/services/ai/export.service.ts`, `ai-service/app/data/preparation.py`: báo cáo approved, revision đầy đủ, minh chứng công thức lịch sử, observed slots |
| AI2 | `ai-service/app/ml/dataset.py` và model/registry liên quan: chuỗi branch/ingredient/unit/shift, Ridge Regression |
| AI3 | `ai-service/app/api/internal.py`: internal status/forecast, shared key, model artifact và provenance |
| R5.1 | Adaptive plan BASE/RESERVE, forecast trừ tồn theo ràng buộc B7; reserve 10% trong bản triển khai; đơn vị piece làm tròn theo policy |
| R5.2 | Đơn giá VND nhập thủ công, tổng chi phí và so sánh ngân sách; không phải thuật toán tối ưu tuyến giao |
| R5.3 | Feedback có xác thực, snapshot tư vấn, lựa chọn/kết quả thủ công; không tự coi feedback là nhãn huấn luyện |
| R5.4 | `app/ml/r54_retrain.py`: tái huấn luyện offline, holdout theo thời gian, candidate registry và metrics |
| R5.5A | `app/ml/r55_feedback_cycle.py`: liên kết audit phản hồi với dữ liệu độc lập, kiểm tra inference/rollback giả lập |
| R5.5B1 | `app/ml/r55_readiness.py`, `EvaluationReportPanel.tsx`, `evaluation-report.ts`, `AIAdvisoryPage.tsx`: readiness và đọc report JSON local |
| R5.5B2 | `Run-WaveHouse-R55B2.py` audit qua API và hai bộ DEMO Aiven độc lập |
| R7 | Điền đơn giá tham chiếu cho ô còn trống, không thay đổi forecast/model |

### 8.2. Dữ liệu, features và quy trình mô hình

- Training target là nhu cầu nguyên liệu **lý thuyết** từ số ly đã duyệt × định lượng công thức có bằng chứng lịch sử. Không dùng tồn kho, số lượng giao, feedback tự khai hoặc công thức active hiện tại làm nhãn tiêu hao vật lý lịch sử.
- `GET /api/restock-planning/ai-training-export?branchId=<uuid>&from=YYYY-MM-DD&to=YYYY-MM-DD` là export Admin có xác thực, response `{data}`, private/no-store. Snapshot giới hạn khoảng ngày chênh tối đa 180 ngày, 700 báo cáo; kiểm tra code nếu cần mở rộng, không lách bằng cách làm mất trạng thái hoặc nguồn dữ liệu.
- `ai-evidence` và endpoint attest dùng để kiểm chứng tham chiếu lịch sử; chỉ attest khi có chứng cứ thật. Không tự điền reference cho báo cáo cũ, không đổi nhãn synthetic thành operational.
- Chuỗi `SeriesKey`: branchId + ingredientId + unit + shift. `VERIFIED_HISTORICAL_THEORETICAL`, coverage đầy đủ, revision approved và thông tin `availableAt` đúng cutoff mới đủ điều kiện. Không biến ngày thiếu thành zero; zero phải có căn cứ quan sát.
- FeatureSettings đã ghi nhận: lag 1/7/14, rolling 7/28, tối thiểu một lịch sử prior, 23 đặc trưng; Ridge alpha 8, chuẩn hóa, `log1p` target / `expm1` và clamp theo implementation. Dùng thời điểm dữ liệu sẵn có, không nhìn trước holdout. Registry `AI2_RIDGE_V1` có modelVersion/hash và trainedAt; mapping UUID thật không thay bằng mã DEMO.
- AI3 nội bộ `/internal/ai/v1/status`, `/internal/ai/v1/forecast`, `X-WaveHouse-AI-Key` (shared key đủ độ dài theo code), model artifact giới hạn 12 MiB trong implementation đã quan sát. Artifact được cache theo runtime; cần kế hoạch reload/restart khi được duyệt. Không public secret/port nội bộ, không gửi key qua redirect sang host khác.
- `/api/ai-demo/forecast` chỉ local: guard `WAVEHOUSE_AI_DEMO_ENABLED=1`, `NODE_ENV` khác production và `HOST=127.0.0.1`. Không tháo guard để trình diễn online.

### 8.3. Feedback và đánh giá candidate

`ai_plan_feedback`: quyết định BASE/RESERVE theo branch/businessDate/shift, source branch khác destination, snapshot và lý do, người tạo/thời gian, outcome sau ngày nghiệp vụ. R5.3 giữ một quyết định theo unique key, outcome ghi một lần, không sửa tùy ý. Endpoint Admin-only: `GET/POST /api/ai-feedback`, `POST /api/ai-feedback/:id/outcome`, flag `WAVEHOUSE_AI_FEEDBACK=1`.

Snapshot từ client: `CLIENT_ADVISORY_UNVERIFIED`; outcome thủ công: `MANUAL_UNVERIFIED`; `trainingEligible=false`. Chỉ audit/đối chiếu với nguồn độc lập. Không tự chuyển feedback thành training data vì giá trị trùng nhu cầu lý thuyết.

R5.4 dùng holdout mặc định 8 ngày mẫu cuối; mỗi chuỗi tối thiểu 24 ngày train, 8 ngày test. Kiểm tra model cũ/new trên cùng tập test, cùng mapping và provenance, model cũ train trước holdout. Đánh giá MAE/RMSE/WAPE; WAPE không xác định khi tổng target tuyệt đối bằng 0. Candidate chỉ đề nghị review nếu WAPE giảm, MAE/RMSE không xấu hơn và coverage tương thích. Không có model cũ so sánh phù hợp thì không khuyến nghị thay; không tinh chỉnh lặp trên holdout rồi gọi đó là independent test. `production_ready=false` cho candidate chưa phê duyệt.

Ví dụ lệnh offline sau khi đã có export hợp lệ và đã cài runtime (đổi đường dẫn, đặt output ngoài repo, không gửi token trong JSON):

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\ai-service"
$python = ".\.venv\runtime\Scripts\python.exe"
& $python -m app.ml.r55_readiness --export "D:\QA\ai1.json" --output "D:\QA\readiness-new.json"
& $python -m app.ml.r54_retrain --export "D:\QA\ai1.json" --data-kind AUTHORIZED_AI1_EXPORT --output "D:\QA\retrain-new"
```

Chỉ dùng `AUTHORIZED_AI1_EXPORT` khi đúng nguồn; tham số operator không chứng minh provenance. DEMO dùng `SYNTHETIC_DEMO_ONLY`. Đọc `--help` và README của module nếu cần `--old-registry`, `--old-kind`, `--holdout-start`, `--feedback`. R5.5B1 Web đọc `cycle-report.json` bằng file picker local, không upload/activate/persist model; không chọn registry JSON thay report.

### 8.4. Bằng chứng huấn luyện và mức độ sẵn sàng

**Thử nghiệm cũ (synthetic 180 ngày):** 6.480 dòng, 72 mô hình, 23 features, 1.872 predictions trên 26 ngày holdout. WAPE g 9,90% vs baseline 19,56%; ml 11,36% vs 19,71%; piece 9,65% vs 19,48%. Đây là so sánh trong fixture synthetic, không phải B7 thực tế hoặc độ chính xác production. Registry chỉ bao phủ branch giả, không dùng để tự thay model thật.

**R5.4 synthetic regression:** 80 ngày, một chuỗi, 71 train + 8 holdout (sau tạo lịch sử), candidate MAE 11,0058 g vs model cũ 195,3777 g, WAPE 3,52% vs 62,52%; fixture được xây dựng có thay đổi nhu cầu rõ rệt. Không quảng cáo đây là mức cải thiện kinh doanh thật. R5.5A/B1 đã có offline tests; chưa xác minh active model replacement trên Production.

**R5.5B2 audit dữ liệu `public`, 30/10–27/12/2026:** login Admin PASS, API export 5/5, 450 reports, 447 approved, 5.358 lines approved, 0 historical recipe reference/eligible observations/candidate. Tất cả trả `INSUFFICIENT_ELIGIBLE_HISTORY`. Audit hoàn thành đúng thiết kế; không phải lỗi model hay mất dữ liệu. Feedback audit và old model comparison `NOT_RUN`.

| Chi nhánh | Reports | Approved | Lines thiếu recipe reference | Eligible |
|---|---:|---:|---:|---:|
| HS-1 | 90 | 88 | 1056 | 0 |
| HS-2 | 90 | 89 | 1068 | 0 |
| NTHX | 90 | 90 | 1077 | 0 |
| PVT-1 | 90 | 90 | 1080 | 0 |
| PVT-2 | 90 | 90 | 1077 | 0 |
| Tổng | 450 | 447 | 5358 | 0 |

**R5.5B2 DEMO Aiven:** hai lần chạy từ schema cô lập ở mục 6.5 đều `DEMO_TRAINING=PASS` / `R55B2_DEMO_TRAINING=PASS`. Bộ 10/11/2026–07/02/2027: 5/5 branch, mỗi branch 270 reports, 1080 eligible observations, 12 candidate series; tổng 60. Holdout start `2027-01-31`. Phân chia mô phỏng: 10/11 khởi tạo lịch sử, 11/11–30/01 train (81 ngày), 31/01–07/02 test (8 ngày). Đây là 90 ngày **mô phỏng**, không phải lịch sử thật đầy đủ. Summary không cung cấp toàn bộ MAE/RMSE/WAPE; đọc report chi tiết mới được báo độ chính xác.

Các report directory trên máy cũ (dưới Documents):

| Tên | Nội dung |
|---|---|
| `WaveHouse-R55B2-20261228-212118/summary.json` | Audit public 5 chi nhánh; không đủ history |
| `WaveHouse-AI-DEMO-20261228-214551/summary.json` | DEMO đợt 1, holdout 20/12/2026 |
| `WaveHouse-AI-DEMO-20261228-214943/summary.json` | DEMO chính, holdout 31/01/2027 |

Kết quả cuối: `production_ready=false`, `active_model_changed=false`, `physical_consumption_verified=false`, `production_business_writes=NONE`. Chưa liên kết DEMO UUID vào chi nhánh thật, chưa nghiệm thu feedback thực tế, chưa chứng minh AI online production. Giữ B7 fallback nếu ML không khả dụng, không gán sai nguồn dự báo. Khi vận hành, tích lũy report approved + recipe reference có bằng chứng, kiểm tra dữ liệu theo từng chuỗi, thu phản hồi được phép, chạy lại evaluation trên holdout mới, review độc lập rồi mới kích hoạt artifact. Không cần chặn release Android/Web chỉ vì chưa có đủ dữ liệu thật, nhưng phải trình bày giới hạn này rõ ràng.

## 9. R7 — Giá vốn và chi phí

R7 triển khai báo cáo quản trị **chỉ đọc**, không thêm schema/migration/dependency. API `GET /api/dashboard/cost-overview` chỉ Admin, dùng bộ lọc dashboard hiện hành và `Cache-Control: private, no-store`. `backend/src/services/cost-overview.service.ts` truy vấn một snapshot bằng PostgreSQL numeric; `CostOverview.tsx` tích hợp trong `AreaDashboard.tsx`; `reference-prices.ts` và `AdaptivePlanPanel.tsx` điền giá AI.

### 9.1. Phương pháp hiện thực

| Chỉ số | Nguồn / phép tính |
|---|---|
| Giá tham chiếu nguyên liệu | Weighted mean `Σ(quantity × unit_cost) / Σ(quantity)` từ chứng từ nhập trực tiếp `POSTED`, số lượng và giá dương, tính đến thời điểm truy vấn |
| Chi phí mẻ | Tổng số lượng input × giá mua trực tiếp đủ điều kiện |
| Đơn giá output | Chi phí input / số lượng output; chỉ mẻ một output, một cấp, đủ giá |
| Giá vốn theo size | Công thức active hiện tại: `Σ(recipe ingredient quantity × reference price)` |
| Doanh thu theo kỳ | Approved sales reports, approved/current/submitted revision khớp và approved timestamp; lấy `net_expected` theo contract |
| Giá vốn bán hàng ước tính | Số lượng dòng bán đã duyệt × giá công thức active hiện tại |
| Lợi nhuận gộp dự kiến | Revenue − estimated cost; margin chỉ khi mẫu số hợp lệ |
| Giá trị tồn ước tính | Recorded current balance × reference price; không phải tồn cuối kỳ lịch sử |
| AI budget | Điền giá tham chiếu vào ô trống đúng ingredient/unit, không ghi đè giá Admin nhập |

Nguồn chính: `goods_receipts`, `goods_receipt_items`, `warehouse_receipts`, `warehouse_receipt_items`, `production_batches` + inputs/outputs, `product_variants`, `recipe_ingredients`, `sales_reports` + revisions/lines, `inventory_balances`, `warehouse_inventory_balances`. Không coi transfer là purchase; loại trừ nguyên liệu đã sản xuất khỏi direct-price basis dùng định giá input để tránh vòng lặp. Supply tổng hợp purchase + eligible batch output; không phân bổ cost nhiều cấp/multi-output. Nếu thiếu hoặc không hợp lệ, trả `null`/chưa xác định, không mặc định 0. Giá nguyên liệu dùng tham chiếu toàn chuỗi hiện tại, không phải moving average ledger theo từng chi nhánh/ngày.

**R7 không phải hệ thống kế toán COGS/P&L:** không có valuation ledger lịch sử, không xác minh công thức historical cho báo cáo cũ, không phân bổ nhân công/mặt bằng/overhead, không tính lợi nhuận ròng. Filter thời gian áp cho báo cáo bán hàng và các tập dữ liệu tương ứng theo SQL; không suy ra tất cả giá/tồn đều as-of ngày kết thúc. Khi lọc branch, giá trị tồn kho trung tâm không cộng vào branch. Kiểm tra SQL/API trước khi thay đổi cách định giá hoặc hiển thị.

### 9.2. Test và release

- Patch `WaveHouse-V21-R7.zip` từ snapshot `6f8891c`, 11 file; Admin Rename riêng 3 file. Installer có guard/backup, không làm mất thay đổi ngoài scope. Đã commit 13 file R7 + rename tại `282fc79`, file thứ 14 `web/vitest.config.ts` commit bổ sung sau lỗi `REMAINING_UNCOMMITTED_FILES`.
- Test files: `backend/test/cost-overview.test.cjs`, `cost-overview-routes.test.cjs`, `web/src/workspace/dashboard/r7-reference.logic.test.ts`, `backend/scripts/smoke-cost-overview.cjs`.
- Kiểm thử patch từng có 3 query-contract + 3 logic scenarios PASS trên bản sao; chủ dự án báo local QA hoàn thành, chưa có raw log toàn bộ R7 và Production QA sau release để xác minh độc lập.
- Smoke Aiven dùng `R7_DB_PASSWORD` nhập qua secure prompt, chạy Node sau build, strict TLS + read-only; xóa/restore biến môi trường trong finally. Không dùng `avnadmin` cho smoke, không nhập password trong command arguments. Đối chiếu giá purchase/revenue với truy vấn độc lập, unknown propagation và Admin-only qua HTTP.
- Kiểm thử UI: chọn branch/date, empty/zero/missing price, nguyên liệu multi-output, tồn âm bất thường, VND/decimal chính xác, không hiển thị lợi nhuận khi cost chưa biết; đối chiếu dữ liệu DEMO có nhãn rõ và quyền tài khoản khác không xem R7 API.

## 10. Giao diện, avatar và quản trị tài khoản

### 10.1. UI hiện tại là baseline được bảo vệ

Web giao diện tiếng Việt, Sidebar Accordion một hệ thống theo role; giữ navigation, header, menu Catalog (Nguyên liệu/Sản phẩm/Công thức), tổ chức và cài đặt hiện hữu. Mobile giữ 5 tab **Trang chủ – Công việc – Camera – Lịch sử – Tài khoản**, nội dung theo vai trò; `mobile-app/src/navigation/role-policy.ts` là lớp UI guard, Backend là nguồn quyết định quyền. Không tạo menu giả, không tô số liệu giả khi loading/error. Design system cũ có burgundy `#5B070D`, accent `#D64027`, cream `#F0DCBC`, nền trắng; lấy token thực tế trong source hiện tại thay vì áp lại palette cũ. Chủ dự án hài lòng UI hiện tại; ưu tiên chỉnh riêng nội dung được yêu cầu, giữ responsive/accessibility.

### 10.2. Biểu đồ cột doanh thu

`RevenueColumnChart.tsx`, `RevenueColumnChart.css`, `revenue-column.logic.ts`, `revenue-column.logic.test.ts` trong `web/src/workspace/dashboard/`. 4/4 tests ngày 28/12: phân biệt thiếu ngày với doanh thu 0 đã duyệt, chung thang đo và zero baseline cho dương/âm, giữ biểu diễn tiền vượt Number safe integer, empty/negative-only range. Không đổi lại line chart hoặc tự điền ngày thiếu thành zero. `AreaDashboard.tsx` đã được tích hợp; R7 bổ sung báo cáo giá vốn mà không thay chart cũ.

### 10.3. Avatar do Admin quản lý

- Bảng `user_avatars`: `user_id` PK/FK users, `image_bytes` BYTEA nullable 1–49152 bytes, `updated_by_id`, `updated_at`. Không DELETE; xóa avatar qua null. Không đưa image blob vào JWT/session hay danh sách toàn bộ tài khoản.
- `backend/src/routes/avatar.routes.ts`, `services/avatar-image.ts`, auth/user routes. Admin GET/PATCH `/api/users/:id/avatar`, self GET `/api/auth/me/avatar`; kiểm tra UUID, role, tài khoản đích, request keys, JPEG 256×256 tối đa 48 KiB, private/no-store. Backend upsert, trả avatar data URL; không truy cập ảnh tùy ý qua URL public. Không tự nới parser/size/RBAC.
- Web `UserAvatar.tsx`, `management/UserAvatarEditor.tsx`, `UserManagement.tsx`, `WorkspaceApp.tsx`. Mobile `src/design/doclap/AccountAvatar.tsx`, `BrandAccountScreen.tsx` — avatar hình tròn ở Tài khoản. Fallback khi chưa có ảnh hoặc không tải được; không thay Sidebar layout.
- Avatar không ảnh hưởng login/password/role. Migration đã PASS, chưa cần migration mới. Khi đổi ảnh, kiểm tra self/admin fetch và refresh/login lại, không lộ ảnh giữa tài khoản.

### 10.4. Admin Rename

Yêu cầu mới: Admin sửa `displayName` của tài khoản khác, kể cả Admin khác. Không mở rộng quyền đổi email, role, mật khẩu, trạng thái hoặc scope của Admin khác; không mở thêm quyền self-rename từ patch này. Giữ cơ chế thu hồi phiên hiện hữu và yêu cầu đăng nhập lại khi cần đồng bộ tên. Không đổi user ID, avatar hay lịch sử nghiệp vụ.

File chính: `backend/src/routes/user.routes.ts`, `web/src/workspace/management/UserManagement.tsx`, `backend/test/admin-rename-user.test.cjs`. Patch đã được commit cùng R7. QA cần kiểm tra tên hợp lệ/không hợp lệ, trường cấm, nhân viên không có quyền, Admin khác vẫn được bảo vệ các trường khác, tên hiển thị sau refresh/login trên cả Web/Mobile. Không cần migration hoặc build APK riêng chỉ cho Backend/Web Rename nếu API client tương thích.

## 11. Git, deployment và khắc phục sự cố

### 11.1. Git baseline và phát triển

| Commit | Ý nghĩa |
|---|---|
| `9715f91` | Checkpoint cũ Vercel rewrite / PR #6 |
| `7a36a93` | Production trước merge R55B1; từng unreachable trong sự cố DB |
| `604a695` | test checkpoint tích hợp các cập nhật R5 |
| `33d0aa1` | Merge V2.1 qua R55B1; từng fail startup trong sự cố Aiven |
| `32edbc1ab0ff67afc9abf278fb78f0272e32b728` | OTA config V2.1.0 trên test |
| `6f8891c` | Avatar, biểu đồ cột, icon cập nhật; source snapshot R7 |
| `e38a1a6` | Backend baseline được dùng kiểm tra migration avatar |
| `282fc79` | R7 cost management + Admin Rename (13 files) |
| `c3ec4338b8b3352e72bf134cf142024fb51cbd4b` | Merge release V2.1.1, SHA EAS build chính thức |

Không mặc định SHA các nhánh hiện hành giống bảng trên. Lấy trạng thái mới, không reset về snapshot cũ:

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement"
git fetch origin
git status --short
git branch --show-current
git rev-parse HEAD
git log -5 --oneline
git log -3 --oneline origin/main
git diff --name-status origin/main...origin/test
```

Flow: làm việc `test` → review diff/secret scan → tests/build → stage danh sách file cụ thể (bao gồm config test khi có thay đổi) → commit/push test khi được duyệt → merge main có backup và kiểm tra lại → Render/Vercel deploy → smoke + QA. Không `git add .`, `git reset --hard`, `git clean -fd`, force push hay overwrite untracked. Không lấy ZIP cũ thay toàn repo; nếu hash guard fail, đọc file thực tế và merge có kiểm soát. `git archive HEAD` chỉ chứa file đã commit, không bao gồm working-tree changes. Xuất code cần giới hạn file và kiểm tra secrets, không dump/config thật/ảnh riêng tư.

### 11.2. Vercel

Checkpoint: Root Directory `web`, Vite, `npm run build`, output `dist`, Production Branch `main`. `web/vercel.json` rewrite `/api/:path*` → `https://wavehousemanagement.onrender.com/api/:path*` trước SPA fallback `/index.html`. Giữ same-origin; không sửa proxy/cors nếu chưa có lỗi tương ứng. Preview có thể dùng Backend production, nên không thử ghi tùy tiện.

R1 URL cleanup chỉ loại `utm_source=chatgpt.com`, giữ query nghiệp vụ, hash, path và domain; không thay domain, không thêm middleware trùng lặp, không xóa toàn bộ query. UTM do nguồn mở link có thể gắn, không phải một phần tên miền. Dùng URL sạch khi bàn giao.

### 11.3. Render

Checkpoint: Docker Root `backend`, Dockerfile `./Dockerfile`/context phù hợp, nhánh main, Node 24 Alpine, `npm run build` offline Prisma generate + TypeScript, runtime `node dist/server.js`; bind `0.0.0.0:5000`. Auto-deploy từ main theo cấu hình ghi nhận; kiểm tra dashboard SHA, build/runtime logs, environment và readiness sau push. Build success không đồng nghĩa server lắng nghe cổng; không tự chạy migrate trong startup chỉ để sửa lỗi DB.

### 11.4. Smoke test và lịch sử phục hồi Backend

Dùng API route đã xác minh, **không phụ thuộc `/health`** (chủ dự án yêu cầu dùng địa chỉ khác; source cũ có route nhưng runtime từng trả 502/429). Khi kiểm tra có thể dùng:

```powershell
curl.exe -i --connect-timeout 15 --max-time 90 "https://wavehousemanagement.onrender.com/api/auth/me"
curl.exe -i --connect-timeout 15 --max-time 90 "https://wavehouse-web-iota.vercel.app/api/auth/me"
```

Kỳ vọng với request không có token: HTTP 401 và JSON từ API. Không suy ra RBAC từng bản ghi hoặc login PASS. `curl` exit 0 không nghĩa HTTP thành công (429/502 vẫn có thể exit 0); đọc status/body đã che secrets. 404 route/proxy, 502 upstream, 429 rate limit, 000 timeout/DNS cần điều tra khác nhau. Không spam retry; đối chiếu logs và thử login thật khi API ổn định.

Sự cố 28/12 đã ghi nhận: Render build thành công nhưng runtime `Backend startup failed: configuration or database unavailable`, Web/Mobile login lỗi; DNS mặc định timeout, Google/Cloudflare public DNS và DoH trả NXDOMAIN cho hostname Aiven dù Console hiển thị cùng endpoint. Sau đó DNS/TCP phục hồi, Node pg strict TLS và Prisma runtime local PASS (UTC/read-only/role isolation), `psql verify-full` từng lỗi `certificate contains IP address with invalid length 16`. Chủ dự án xác nhận login Web/App thành công sau khôi phục. **Không còn coi DNS outage cũ là blocker hiện tại**, cũng không khẳng định đã biết chính xác nguyên nhân nội bộ Aiven/Render. Không tự sửa UTC patch vì cả kết nối Node/Prisma với UTC đã PASS.

Nếu tái diễn:

```powershell
$dbHost = "do-an-he-thong-quan-ly-kho-do-an-2026.b.aivencloud.com"
nslookup $dbHost 8.8.8.8
nslookup $dbHost 1.1.1.1
Resolve-DnsName $dbHost -Type A
Test-NetConnection $dbHost -Port 24631
```

So sánh host với Console; nếu public NXDOMAIN, xác minh phía nhà cung cấp, không hard-code IP, đổi mật khẩu hoặc sửa app để chữa DNS. Nếu DNS/TCP PASS, thử Node pg cùng CA/role bằng probe chỉ đọc, sau đó Prisma runtime; phân biệt auth, TLS, UTC, identity, config và migration. Nếu local PASS nhưng Render fail, kiểm tra logs/runtime config/deploy SHA trên Render; lỗi generic được sanitize, nếu cần bổ sung log chỉ stage + error code an toàn, không dump URL/stack chứa secret. Nếu login đã phục hồi, không tái chạy tất cả bước recovery.

## 12. Android Release và OTA

### 12.1. APK mới nhất đã build

| Thuộc tính | Giá trị |
|---|---|
| App name | Độc Lập Cà Phê |
| App version | `2.1.1` |
| Android versionCode | `3` |
| Android package | `vn.doclapcoffee.wavehouse` |
| Expo owner / slug | `doclapgroup` / `wavehouse` |
| EAS project ID | `7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839` |
| Expo SDK | `58.0.0` |
| Build profile | `internal`, Android APK, INTERNAL distribution |
| Build ID | `35efd19a-4d2a-42ef-9f9a-5dcefff058b9` |
| Build status | `FINISHED` theo log |
| Git commit | `c3ec4338b8b3352e72bf134cf142024fb51cbd4b` |
| Channel / branch | `production` / `production` |
| Runtime fingerprint | `9e03ee14c78e7dd0b0fec7da997fbe0ff4bc8395` |
| Signing | Keystore hiện có được tái sử dụng; chưa xác minh backup/cert fingerprint độc lập |
| Artifact expiry (metadata) | `2027-01-11T15:45:52.857Z` (11/01/2027 22:45 ICT); link có thể hết hạn/đổi |

**Trang tải Expo:** https://expo.dev/accounts/doclapgroup/projects/wavehouse/builds/35efd19a-4d2a-42ef-9f9a-5dcefff058b9  
**APK trực tiếp (theo log FINISHED):** https://expo.dev/artifacts/eas/2M4tNWgYFHyf5dTrqG2EP9TefUW9dkO7L1n7NWfifIQ.apk

APK khoảng 110 MB theo ảnh tải; chỉ Android, không cài iOS. Tải từ nguồn chính thức, cài đè nếu package/chữ ký tương thích và versionCode hợp lệ. Không gỡ bản cũ trước nếu cài lỗi; kiểm tra nguyên nhân, dữ liệu cache/phiên và quyền cài đặt. Tắt quyền cài ứng dụng ngoài nguồn khi không cần. Không bật Metro/Expo Go/máy dev để vận hành APK. Lưu APK và SHA-256 ở nơi phân phối nội bộ được duyệt trước hạn artifact, không commit APK/keystore; xác minh quy định phân phối Android hiện hành nếu mở rộng. Chưa có hash APK/cert được cung cấp, không tự ghi giả.

Lịch sử: V2.0.0 versionCode 1, build `f79cdecf-beb9-447a-99ee-c7205a94cb7e`; V2.1.0 versionCode 2, build `d4c37a73-21d8-465b-a140-5a41e9bea2d9`, fingerprint `534b354f771db8c4a1b83e695c6f0075ea2cba79`, cài đè và mở trên điện thoại thật PASS. Không dùng QA bản cũ chứng nhận V2.1.1.

### 12.2. Cấu hình hiện tại

`app.json`: `version: 2.1.1`, `android.versionCode: 3`, icon `./assets/doclap-logo-v21.png`, adaptive foreground `doclap-logo-v21-adaptive.png`, monochrome `doclap-logo-v21-monochrome.png`, background `#F8EACF`. Giữ tên tiếng Việt, package, signing key. `expo-updates` đã cài trong bước OTA trước; SDK/package versions lấy từ lockfile. `runtimeVersion.policy: fingerprint`, `updates.enabled: true`, `updates.url: https://u.expo.dev/7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839`, `checkAutomatically: ON_LOAD`, `fallbackToCacheTimeout: 0`. `eas.json` profile `internal` channel `production`, environment `production`, Android buildType `apk`; EAS production env có `EXPO_PUBLIC_API_BASE_URL` đúng API HTTPS.

Channel ID `01a2b414-e890-72ef-a8bf-a8c7525ca432`, Active, trỏ branch production; lần kiểm tra chưa có update group. `eas fingerprint:generate --platform android --environment production --non-interactive` đã cho hash trùng build. Không dùng `npx expo fingerprint:generate --platform` (từng không được CLI hỗ trợ). Không nâng global EAS CLI chỉ vì có cảnh báo phiên bản.

### 12.3. Xem build và preflight OTA

Không chạy build mới vì build hiện tại đã FINISHED. Khi cần đối chiếu, chạy:

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
eas build:view 35efd19a-4d2a-42ef-9f9a-5dcefff058b9 --json
eas channel:view production
eas fingerprint:generate --platform android --environment production --non-interactive
```

Không chia sẻ `logFiles` signed URL hoặc output chứa secret. Kiểm tra status FINISHED, build commit, app version, runtime, channel và artifact. Kiểm tra quota EAS Build/Update trước thao tác tốn tài nguyên; không tạo build trùng.

### 12.4. R8.3 — Phát hành OTA đầu tiên (chưa chạy)

Chỉ làm sau khi QA Android V2.1.1 thành công và được phê duyệt; kiểm tra Web/Backend không có lỗi chặn, EAS Update quota đủ. Bản OTA đầu tiên dùng đúng source đã build, không thêm UI marker tùy tiện. Script dưới **không được tự chạy khi chỉ đọc tài liệu**:

```powershell
& {
    $ErrorActionPreference = "Stop"
    Set-Location "D:\code\DoAn\WaveHouseManagement"
    if (git status --porcelain) { throw "WORKING_TREE_NOT_CLEAN" }
    $expected = "c3ec4338b8b3352e72bf134cf142024fb51cbd4b"
    if ((git rev-parse HEAD).Trim() -ne $expected) { throw "BUILD_COMMIT_MISMATCH" }
    Set-Location mobile-app
    eas build:view 35efd19a-4d2a-42ef-9f9a-5dcefff058b9 --json
    if ($LASTEXITCODE -ne 0) { throw "BUILD_STATUS_FAILED" }
    eas channel:view production
    if ($LASTEXITCODE -ne 0) { throw "CHANNEL_CHECK_FAILED" }
    eas fingerprint:generate --platform android --environment production --non-interactive
    if ($LASTEXITCODE -ne 0) { throw "FINGERPRINT_FAILED" }
    # Đối chiếu FINISHED, runtime hash, channel, quota và QA thiết bị trước xác nhận.
    $confirm = Read-Host "Nhap OTA-V211 sau khi da xac minh toan bo dieu kien"
    if ($confirm -cne "OTA-V211") { throw "OTA_CANCELLED" }
    eas update --channel production --platform android --environment production `
        --message "WaveHouse V2.1.1 - First OTA validation" --non-interactive
    if ($LASTEXITCODE -ne 0) { throw "OTA_PUBLISH_FAILED" }
    eas channel:view production
    if ($LASTEXITCODE -ne 0) { throw "CHANNEL_CHECK_FAILED" }
    Write-Host "OTA_PUBLISH=PASS; DEVICE_OTA_VERIFICATION=PENDING"
}
```

Guard commit cố định chỉ cho lần OTA đầu tiên. Nếu HEAD đã đổi (kể cả tài liệu), không reset/ghi đè; dùng source release đã xác minh theo quy trình được duyệt hoặc kiểm tra tương thích build mới. Lệnh fingerprint ở trên in kết quả để người chạy đối chiếu, không tự assert hash bằng parser; phải thấy đúng `9e03ee14c78e7dd0b0fec7da997fbe0ff4bc8395` và đúng channel trước khi nhập xác nhận.

Sau publish: ghi update group ID/runtime/commit và thời điểm. Đóng hoàn toàn app, mở khi có Internet để tải, đóng/mở lại sau khi tải xong; xác minh update ID/`expo-updates` logs hoặc lượt chạy update trên Expo Dashboard, test login và nghiệp vụ. UI giống bản APK không chứng minh đã nhận OTA. Nếu update sai/không nhận, kiểm tra channel/branch/runtime/network/update logs trước khi publish lại. Khi cần rollback, republish bản đã biết tốt hoặc rollback theo cơ chế EAS hỗ trợ, có phê duyệt, đúng runtime, rồi nghiệm thu điện thoại; không reset Database.

### 12.5. R8.4 — GitHub Auto Update (thiết kế, chưa triển khai)

Chưa có bằng chứng workflow automation đã tạo hoặc chạy. Mục tiêu: sau khi OTA đầu tiên được xác minh, tự phát hành Android OTA tương thích từ `main` với kiểm soát. Trước khi viết workflow, kiểm tra `.github/workflows`, EAS CLI/action/workflows hiện được hỗ trợ, điều khoản/quota, runtime baseline và quyền tài khoản. Ưu tiên chạy thử manual dispatch/approval rồi mới bật tự động trên push main.

Yêu cầu pipeline:

- Chỉ branch main đã được duyệt và thay đổi Mobile liên quan; working directory `mobile-app`, lockfile, environment `production`, channel `production`, Android only. Không phát hành preview/test hoặc commit docs-only không cần thiết.
- Checkout đúng SHA; `npm ci`, typecheck, mobile tests, export Android; pin dependencies/action phù hợp. Không bỏ qua test fail, không chạy migration Aiven trong workflow.
- Xác minh fingerprint khớp runtime APK đã được nghiệm thu, channel và backend contract. Nếu native/runtime thay đổi, dừng OTA và báo cần APK mới; không tự build trả phí hoặc ép runtime policy sang appVersion để lách.
- Dùng token Expo riêng có quyền tối thiểu dưới GitHub Actions secret `EXPO_TOKEN` (tên theo cấu hình khi triển khai); không in token, không lưu ở EXPO_PUBLIC_*, không lấy token từ chat. GitHub permissions tối thiểu, concurrency để tránh publish chồng lấn, approval khi cần.
- Quản lý version/update group/commit, log publish sạch, test nhận OTA trên điện thoại, rollback đúng runtime. Không tự mở rộng scope sang iOS hoặc Google Play.

**OTA không thay thế APK cho mọi thay đổi:** JS/UI/assets tương thích có thể update từ xa. Launcher icon, native dependency, permission/plugin/native config hoặc runtime fingerprint thay đổi thường cần APK mới, versionCode tăng và cùng signing identity. Không tăng versionCode cho OTA đơn thuần nếu không cần build native.

## 13. QA, bảo mật và tiêu chí nghiệm thu

### 13.1. Automated QA: các mốc có bằng chứng, không cộng dồn như số nghiệp vụ

| Checkpoint | Kết quả | Phạm vi/giới hạn |
|---|---|---|
| 05/12 — Part 5A | 23/23 gates; Backend 105, policy/RBAC 64, Web 436, Mobile 454 PASS | Source trước Completion A–D |
| 06/12 — Native | 21/21 migration SQL PASS | QA isolated, không phải Prisma metadata production |
| 10/12 — QA01 | Backend 109 + policy/route 57 + Web 436 + Mobile 465 = 1067 lượt PASS | Trước các repair/UI sau |
| QA03 | 54 PASS, 0 FAIL, 1 NOT_RUN | `THURSDAY_POSITIVE_REGISTRATION` cần kiểm thử vào cửa sổ hợp lệ |
| QA04A/B/C | 49 + 50 + 53 = 152 HTTP smoke PASS | Không thay UI/device/role acceptance |
| Mobile Role UI R1 | 475/475 PASS | Typecheck/Lint PASS; UI 6 vai trò vẫn cần thiết bị |
| R3/R4 và OTA | Mobile 491/491 PASS tại các mốc; Web 436/436 tại R4/R55B1 | Không lấy số cũ chứng nhận mọi file mới |
| R53 | 14 test bổ sung, Backend 114, Web 436 được báo PASS; SQL QA 23 migrations local | Feedback manual không phải training labels |
| R54/R55A/R55B1 | R54 10 tests, R55 20 tests PASS tại checkpoint; Web 436 và offline demo | Không chứng nhận live retrain/feedback |
| UI Finish 28/12 | Revenue 4/4, Mobile typecheck, Expo config PASS | Không thay full release QA |
| R5.5B2 | Public data audit + 2 × 60 candidate DEMO PASS | Chưa operational accuracy/activation |
| R8.1 | Commit/merge/push theo xác nhận chủ dự án; R7 local QA được báo xong | Thiếu raw logs tổng hợp R7/Production QA |
| R8.2 APK | Expo Doctor 20/20, typecheck, Mobile tests 491/491, EAS FINISHED | Chưa QA bản cài 2.1.1 trên điện thoại |

Lỗi lịch sử: EVID-02 từng bị ghi PASS dù HTTPS tunnel DNS failure, không dùng làm chứng cứ; QA03 từng Sales P2003 do fixture report/revision, được sửa và các smoke sau đã tiến triển; registration positive thứ Năm vẫn cần đối chiếu bằng chứng riêng. Không tự chuyển trạng thái chỉ vì các bản mới build thành công.

Các lệnh regression chuẩn, chạy trên branch/source đã xác minh và môi trường QA độc lập:

```powershell
# backend
npm run prisma:validate
npm test
# web
npm test
npm run build
npm run lint
# mobile-app
npm run typecheck
npm test
npm run lint
npx expo-doctor
```

Mỗi nhóm chạy ở thư mục tương ứng; kiểm tra scripts thực tế. Backend `npm test` đã gồm build và test-unit.cjs. PostgreSQL integration runners có thể ghi dữ liệu, chỉ chạy sau khi xác minh local/test DB riêng. AI chạy tests theo package/runtime/manifest hiện tại, không tạo venv mới nếu không cần. Không chạy `npm audit fix --force`/nâng SDK tự động để xử lý cảnh báo.

### 13.2. Website Production QA sau R7

Website 9/9 PASS trước R7 không chứng nhận R7/Admin Rename mới. Kiểm tra lại đúng SHA Render/Vercel; ghi ngày, role, môi trường, bằng chứng, các case chưa chạy. Chỉ dùng dữ liệu/QA account được phép nếu có thao tác ghi.

- [ ] Đăng nhập Admin, auth error và session hợp lý.
- [ ] Dashboard biểu đồ cột, date/branch filter, missing/zero.
- [ ] R7 cost/revenue/margin/stock/batches: đối chiếu nguồn, unknown không thành zero.
- [ ] AI điền giá tham chiếu đúng unit, không ghi đè giá thủ công; B7 khi ML không khả dụng.
- [ ] Admin sửa tên tài khoản khác (kể cả Admin khác), trường cấm được bảo vệ.
- [ ] Admin đổi/xóa avatar hợp lệ, tài khoản khác không tự đổi, self avatar đúng.
- [ ] Kho, bán hàng, lịch, G6/G7/G8 theo quyền không hồi quy.
- [ ] RBAC cross-area/direct ID, quyền R7/feedback/ảnh bị chặn đúng.
- [ ] Sidebar/Header/Navigation giữ nguyên; loading/error, mobile responsive phù hợp.

### 13.3. Android V2.1.1 — QA thiết bị thật hiện tại

Thiết bị từng dùng Redmi Note 11 Android 13/API33 ARM64; không mặc định chỉ hỗ trợ model này. Không Emulator. Kiểm tra APK độc lập, không cần Expo Go/Metro, trên Wi-Fi/mobile data hợp lệ.

- [ ] Cài đè APK 2.1.1/versionCode 3 lên bản cũ thành công.
- [ ] Icon launcher/logo mới đúng và tên ứng dụng tiếng Việt.
- [ ] Mở app không crash, không phụ thuộc máy dev.
- [ ] Login/logout, phiên và lỗi mạng xử lý đúng.
- [ ] Avatar tròn ở Tài khoản, fallback khi chưa có ảnh.
- [ ] Tên hiển thị đồng bộ Web sau cập nhật hợp lệ và đăng nhập lại.
- [ ] Báo cáo bán hàng, xem lịch/công việc, phạm vi từng role.
- [ ] Camera/GPS, quyền hệ điều hành, phiên đúng/sai vị trí, hết hạn, replay, review Web.
- [ ] Kho/giao nhận/kiểm kê/G6–G8 theo quyền; không ghi trùng khi timeout.
- [ ] Điều hướng giữ nguyên, giao diện tiếng Việt và các luồng không hồi quy.

QA thêm sáu role, direct ID, sai quyền, ảnh người khác, background/foreground, revoke session, retry có kiểm soát, mạng yếu, lưu bằng chứng không lộ dữ liệu cá nhân. Nếu kết quả thao tác ghi chưa xác định, tải lại/đối chiếu server trước gửi lại. Không thao tác ghi thử trên ca thật chưa được cho phép.

### 13.4. Security / Production readiness và release gate

- Không lưu secrets trong Git/README/.env public, token logs, screenshot, signed URLs, dump, APK bundle, private key, ảnh nhân viên. Quản lý secret theo kênh được phép; runtime role tối thiểu; không vô hiệu hóa TLS/authorization. Xác minh credential lifecycle theo chính sách chủ dự án; tài liệu không chứa mật khẩu thật.
- Backend auth/session, RBAC record scope, transaction/idempotency, SQL parameterization, avatar/capture payload limits, dữ liệu private/no-store. Kiểm tra development routes và AI demo flags không bị bật sai trong production. Không dựa vào UI guard.
- Security debt đã ghi nhận trong các mốc cũ: audit Backend build dependencies 13 findings (3 moderate/7 high/3 critical), chưa xác định đầy đủ runtime scope/remediation. Mobile critical cross-spawn từng được sửa; còn 3 moderate transitive Expo fingerprint/minimatch tại thời điểm audit. Cần chạy lại audit trên lockfile release, phân loại runtime/dev, kiểm chứng exploitability và xử lý rủi ro trước mở rộng sử dụng. Không coi con số cũ là kết quả hiện tại; không force downgrade Expo.
- Xác minh backup/restore, schema history/ACL, môi trường và quota. Bản dump list/hash không chứng minh restore. Chưa có bằng chứng restore toàn bộ trên môi trường độc lập tại checkpoint mới nhất.
- Final gate R8.5: các P0/P1 chặn release được xử lý hoặc ngoại lệ có phê duyệt, QA Web/Mobile theo đúng SHA, OTA xác minh thiết bị, phân quyền 6 role và nghiệp vụ thực tế, kiểm tra APK signature/checksum, kế hoạch rollback, release notes, người chịu trách nhiệm vận hành. Phân phối nội bộ theo quyền, không coi file APK tải được là hệ thống đã nghiệm thu toàn bộ.

## 14. Roadmap, giới hạn và lịch sử phát triển

### 14.1. Roadmap ưu tiên hiện tại

| Mã | Hạng mục | Quyết định / trạng thái |
|---|---|---|
| R1 | URL clean | Đã phát triển, không đổi domain |
| R2–R4 | Secure Capture backend/mobile/web | Đã phát triển và migration, QA thiết bị cuối cần xác minh |
| R5.1–R5.5B1 | Planner, feedback, retrain/evaluation | Offline implementation/tests; chưa production learning |
| R5.5B2 | Audit và DEMO training | PASS; dữ liệu thật chưa đủ evidence |
| R6 | Weather API | Hoãn theo yêu cầu, không thêm vào release |
| R7 | Giá vốn/chi phí | Tích hợp code; local QA báo xong; Production QA cần log |
| R8.1 | Git release | Merge SHA đã ghi nhận; verify live deploy |
| R8.2 | Build + device | BUILD PASS; device QA PENDING |
| R8.3 | OTA | Preflight PASS; publish/verification PENDING |
| R8.4 | GitHub automation | PENDING |
| R8.5 | Final QA và bàn giao | PENDING |

Không thêm feature mới trong khi đang nghiệm thu release, trừ lỗi chặn hoặc yêu cầu mới của chủ dự án. Sau V2.1.1, các hướng có thể phát triển khi duyệt: dữ liệu vận hành thật/recipe evidence, model monitoring và promotion, chi phí lịch sử và phân bổ, thời tiết, iOS, phân phối dài hạn. Weather (thiết kế cũ Open-Meteo hourly theo branch/shift, risk tổng hợp, cache/stale/fallback) chưa triển khai; không tự lấy GPS nhân viên đưa sang dịch vụ thời tiết. Tạm hoãn Play Integrity/liveness, nhận diện khuôn mặt, tối ưu tuyến, tự động phân ca, deep learning, kế toán đầy đủ. Không hứa độ chính xác AI hoặc giảm chi phí khi chưa có pilot thực tế.

### 14.2. Lịch sử rút gọn

| Thời điểm | Nội dung |
|---|---|
| 30/11–03/12/2026 | Backend PostgreSQL, Web Vercel, Render TLS và rewrite, Auth/Camera/Evidence nền tảng; V2 requirements |
| 03–10/12 | Workforce 6 role, Scheduling/Audit, Completion A–D, SQL/HTTP/business smoke, Mobile role UI, Android APK đầu tiên |
| 13/12 | Backup và DEMO nghiệp vụ 30 ngày, kiểm kê/kho/giao nhận; AI synthetic baseline |
| 14–27/12 | V2.1 sau phản biện: R1–R5, Secure Capture, adaptive planner, feedback và offline training; OTA config V2.1.0 |
| 28/12 | Aiven DNS/login recovery, migration capture/feedback/avatar hoàn tất, biểu đồ cột, avatar/icon, R5.5B2 audit + hai seed/train DEMO, R7/Admin Rename, merge V2.1.1 và EAS build |
| 29/12 | APK V2.1.1 FINISHED đã tải; chọn tiếp tục Android; bàn giao README cập nhật, chờ device QA/OTA |

Các checkpoint cũ trong README trước dài hơn 4.500 dòng, có nhiều trạng thái đã hết hiệu lực. Tài liệu này thay thế hướng dẫn tiếp tục cũ; lịch sử Git và báo cáo gốc vẫn là nơi tra cứu chi tiết. Không áp lại các gói sửa lỗi đã qua chỉ vì gặp tên trong tài liệu cũ.

## 15. Hướng dẫn tiếp nhận dành cho Developer và AI

### 15.1. Quy trình bắt đầu mỗi nhiệm vụ

1. Đọc checkpoint mục 1 và nguyên tắc mục 2; xác định người dùng đang muốn tiếp tục R8, sửa lỗi hay yêu cầu feature mới. Không hỏi lại thông tin đã có, nhưng không suy đoán điều chưa xác minh.
2. Lấy Git branch/HEAD/status/diff và source thật hoặc ZIP giới hạn phạm vi. Kiểm tra `package.json`, schema, migration, API, client, policy, test liên quan; không giả định snapshot cũ là toàn bộ repo mới nhất.
3. Lập kế hoạch thay đổi nhỏ nhất, nêu file/impact và bảo toàn sidebar/header/navigation/DB. Khi tạo patch, dùng preflight hash, backup file, rollback riêng, không tự tải dependencies, commit, push, deploy, migrate, seed hay publish ngoài phê duyệt.
4. Nếu cần DB, ưu tiên read-only hoặc QA local cô lập; migration/seed cần quy trình riêng, backup và approval. Không lộ credentials, dữ liệu cá nhân, model exports riêng tư. Không đưa secrets vào prompt AI.
5. Chạy kiểm thử phù hợp; phân biệt đã chạy thật, mock/fixture, syntax-only và NOT_RUN. Khi không có quyền máy/local runtime, cung cấp lệnh/script cụ thể và nhận log thực tế; không nói đã sửa trên máy người dùng khi chỉ tạo patch.
6. Review diff, tránh ghi đè thay đổi người khác, stage file chính xác (kể cả config/test). Đưa vào main khi được duyệt và đủ release gate. Xác minh deployment SHA, không kết luận live chỉ vì push thành công.
7. Cập nhật checkpoint, test evidence, known issues và next action. Không để README thành chuỗi các mốc CURRENT PHASE mâu thuẫn; thay trạng thái ở đầu, chuyển mốc cũ sang lịch sử.

### 15.2. Nguồn tham chiếu và tài liệu cần kiểm tra

- `backend/README.md`, `web/README.md`, `mobile-app/README.md`, `ai-service/README.md` (nếu có).
- `docs/handover/ARCHITECTURE.md`, `BUSINESS_RULES.md`, `DEVELOPMENT_GUIDE.md`, `QA_HANDOVER.md`, `SECURITY_AND_DATABASE.md`, `ROADMAP.md`, `UPDATE_SUMMARY.md`, `V2_COMPLETION_QA_PLAN.md` — tên đã được README cũ ghi nhận, kiểm tra tồn tại và độ mới trước khi dùng.
- `backend/prisma/schema.prisma`, `backend/prisma/migrations/`, `backend/prisma.config.aiven.ts`, `backend/prisma.offline.config.ts` và lockfiles là nguồn kỹ thuật ưu tiên.
- Source snapshot trước R7: `WaveHouse-R7-Source-20261228-215241.zip`; patch R7 `WaveHouse-V21-R7.zip`, Admin Rename `Apply-WaveHouse-AdminRename.py`, UI Finish `WaveHouse-V21-UI-Finish.zip`, R52/R53/R54/R55/R55B1 patches, R55B2 script/gói SQL. Đây là artifact bàn giao ngoài repo, không mặc định còn tồn tại ở máy người khác; ưu tiên source đã commit, không cài lại bản vá đã áp dụng.
- QA lịch sử: `WaveHouse-V2-QA-Recovery-Report-20261205_170252-4131ee25.zip`, `WaveHouse-V2-QA-Resume-Report-20261206_165122-9c71db07.zip`, các summary/report của R55B2 và EAS build metadata ở trên. Báo cáo gốc phải được lưu riêng, đã che dữ liệu nhạy cảm; README chỉ tóm tắt.
- Tài liệu kỹ thuật chính thức để kiểm tra theo version hiện tại: [Expo EAS Build](https://docs.expo.dev/build/introduction/), [EAS Update](https://docs.expo.dev/eas-update/introduction/), [Prisma Migrate](https://www.prisma.io/docs/orm/prisma-migrate), [Render](https://render.com/docs), [Vercel](https://vercel.com/docs), [Aiven PostgreSQL](https://aiven.io/docs/products/postgresql). Các link tham khảo, chưa kiểm tra nội dung live khi soạn README; không tự nâng thư viện chỉ vì docs mới hơn lockfile.

Thứ tự ưu tiên khi mâu thuẫn: yêu cầu chủ dự án mới nhất và phạm vi được duyệt → Git/source thực tế → log có môi trường/SHA/thời gian → tài liệu checkpoint → đề xuất cũ. Nếu policy hoặc nghiệp vụ chưa rõ, xác minh trước khi mở quyền, thay dữ liệu hoặc thay đổi release. Không tự tạo thông tin còn thiếu để làm tài liệu đẹp.

### 15.3. Mẫu cập nhật sau mỗi release/checkpoint

```markdown
### Development checkpoint — YYYY-MM-DD HH:mm ICT
- Version / phase:
- Branch / HEAD / remote SHA / working tree:
- Render/Vercel deployment SHA (nếu có):
- Scope được duyệt và file thay đổi:
- API / schema / migration / feature flags:
- Backup / rollback / tác động dữ liệu:
- Tests: lệnh, môi trường, số PASS/FAIL/NOT_RUN, report path:
- APK: versionCode / build ID / runtime / signing verification:
- OTA: channel / group ID / runtime / device verification:
- User-reported vs independently verified:
- Blockers / known issues / deferred scope:
- Next action / acceptance gate:
```

---

**CURRENT CHECKPOINT (29/12/2026):** `R8_2_BUILD=PASS | APK_DOWNLOADED=YES | V211_DEVICE_QA=PENDING | OTA_PREFLIGHT=PASS | OTA_PUBLISH=NOT_RUN | GITHUB_AUTO_UPDATE=PENDING | FINAL_QA=PENDING | WEATHER=DEFERRED | IOS=DEFERRED | AI_DEMO_TRAINING=PASS | AI_PRODUCTION_READY=NOT_VERIFIED`.

**NEXT ACTION:** cài APK V2.1.1 trên Android thật, xác nhận QA và hoàn tất R7 Web Production QA; phát hành OTA đầu tiên có phê duyệt, xác minh nhận update; sau đó R8.4 và R8.5. Không cần migration hoặc build lại APK khi chưa có lý do kỹ thuật. Giữ nguyên UI điều hướng và dữ liệu.
