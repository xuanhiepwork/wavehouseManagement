# WaveHouse Management System

**Đồ án chuyên ngành — Hệ thống quản lý vận hành kho và chuỗi quầy ĐỘC LẬP Cà Phê**

> **Cập nhật tài liệu:** 30/11/2026  
> **Trạng thái:** Đã triển khai phần lớn nền tảng và các luồng Mobile/Camera; đang **kiểm thử tích hợp, phân quyền, Evidence và nghiệm thu nghiệp vụ**.  
> **Nguồn thông tin:** README trước đây, các bản mã nguồn/bản vá được bàn giao và log QA đến 29/11/2026. **Chưa đối chiếu toàn bộ repository đang chạy trên máy người tiếp nhận.**  
> **Quan trọng:** Các chức năng có mã nguồn **không đồng nghĩa** đã nghiệm thu hoặc sẵn sàng production.

## Mục lục

1. [Dự án giải quyết vấn đề gì?](#1-dự-án-giải-quyết-vấn-đề-gì)
2. [Kiến trúc và công nghệ](#2-kiến-trúc-và-công-nghệ)
3. [Bắt đầu trên máy phát triển](#3-bắt-đầu-trên-máy-phát-triển)
4. [Tính năng và trạng thái thực tế](#4-tính-năng-và-trạng-thái-thực-tế)
5. [Kiểm thử và nghiệm thu](#5-kiểm-thử-và-nghiệm-thu)
6. [Quy định về dữ liệu và bảo mật](#6-quy-định-về-dữ-liệu-và-bảo-mật)
7. [Người tiếp nhận nên làm gì trước?](#7-người-tiếp-nhận-nên-làm-gì-trước)
8. [Tài liệu chi tiết](#8-tài-liệu-chi-tiết)

## 1. Dự án giải quyết vấn đề gì?

WaveHouse hỗ trợ vận hành một chuỗi quầy đồ uống với **kho bếp trung tâm** và các quầy/chi nhánh. Các nhu cầu trọng tâm:

- Quản lý nguyên liệu, sản phẩm, công thức, nhập kho, tồn kho, kiểm kê và xuất/điều chuyển.
- Tổ chức khu vực, quầy bán, nhân viên, lịch làm việc và phạm vi được phép thao tác.
- Chuẩn bị hàng tại kho; giao hàng theo chuyến; xác nhận thực nhận và xử lý thiếu/sai/hỏng.
- Lập báo cáo bán hàng theo ca, đối soát tiền và xét duyệt báo cáo.
- Ghi lại **ảnh minh chứng** có ngày giờ, vị trí, logo; quản lý quyền truy cập và kiểm tra toàn vẹn file.
- Về định hướng: AI hỗ trợ tổng kết cuối ngày, dự báo nhu cầu, đề xuất lượng nguyên liệu và phương án phân phối; **AI không tự phê duyệt nghiệp vụ**.

**Cấp tổ chức:** `ADMIN` → **Quản lý khu vực** → **Nhân viên**. Nhân viên bán hàng được phân công quầy **theo ca**, không mặc định gắn cố định với một quầy. Nhóm kho bếp hiện có thể kiêm giao hàng. Chi tiết: [Nghiệp vụ và quy tắc vận hành](docs/handover/BUSINESS_RULES.md).

## 2. Kiến trúc và công nghệ

```mermaid
flowchart TD
    WEB[Web Admin — React / Vite / TypeScript]
    MOBILE[Mobile — React Native / Expo / TypeScript]
    API[Backend — Node.js / Express / TypeScript]
    DB[(PostgreSQL — Aiven trong cấu hình hiện có)]
    AI[AI Service — Python / FastAPI / Gemini, RAG]
    WEB -->|HTTP API / xác thực| API
    MOBILE -->|HTTP API / xác thực| API
    API -->|Prisma ORM| DB
    API -.->|Nghiệp vụ AI khi được cấu hình| AI
```

| Thư mục | Chức năng | Ghi chú |
|---|---|---|
| `backend/` | REST API, Auth, RBAC, nghiệp vụ, Prisma | Local từng dùng **cổng 5001**, cấu hình qua environment |
| `web/` | Giao diện quản trị | Local từng dùng **cổng 3000** |
| `mobile-app/` | Expo Router, giao diện tác nghiệp, Camera/Evidence | Metro thường dùng **8081**, kết nối qua Expo Go |
| `ai-service/` | FastAPI và các chức năng AI | Cần kiểm tra cấu hình/kiểm thử riêng trước khi tuyên bố tích hợp hoàn chỉnh |
| `backend/prisma/` | Schema, migrations | **PostgreSQL là runtime chính**, không dùng MongoDB cho runtime hiện tại |
| `backend/docs/` | Tài liệu Backend chuyên sâu | Xem thêm `postgresql-runtime-audit.md` nếu có trong bản repo nhận bàn giao |

**Nguồn sự thật về Database:** `backend/prisma/schema.prisma` và các migration **trong repository tại thời điểm chạy**. Các bảng liệt kê trong tài liệu nghiệp vụ chỉ là bản mô tả hoặc snapshot; không được tạo bảng chỉ vì README nhắc tới.

Chi tiết: [Kiến trúc kỹ thuật](docs/handover/ARCHITECTURE.md).

## 3. Bắt đầu trên máy phát triển

> Các lệnh dưới đây dành cho **Windows PowerShell**. Chạy riêng từng dịch vụ trong terminal riêng. Đối chiếu `package.json`, `.env.example` (nếu có) và tài liệu chuyên biệt trước khi sửa cấu hình. **Không sử dụng lệnh migration/reset để sửa lỗi khởi động.**

### 3.1. Công cụ cần có

- Node.js + npm: dùng phiên bản phù hợp với `package.json`/Expo SDK thực tế (bản Mobile đã dùng **Expo SDK 58**).
- Python và môi trường ảo cho `ai-service/` nếu cần AI.
- PostgreSQL client (`psql`, `pg_dump`) khi cần kiểm tra/backup do người có quyền phê duyệt.
- Expo Go trên thiết bị thật để thử Mobile; mạng và quyền mạng cục bộ phải phù hợp.
- Docker **tùy chọn** cho môi trường phát triển biệt lập, **không mặc định** chạy `docker-compose` cũ để dựng MongoDB.

### 3.2. Cấu hình môi trường (không đưa bí mật vào repository)

Backend sử dụng PostgreSQL qua Prisma. Người có quyền quản trị cấp URL kết nối/credential theo quy trình nội bộ. Trên máy phát triển, thông số từng dùng gồm:

```dotenv
# Ví dụ minh họa, KHÔNG chứa thông tin kết nối thật
PORT=5001
HOST=127.0.0.1
CORS_ORIGIN=http://localhost:3000,http://localhost:8081
# DATABASE_URL=... (cấp qua kho bí mật, không commit)
```

Mobile đọc `mobile-app/.env.local`:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://<tunnel-hoac-domain-api-hop-le>/api
```

`EXPO_PUBLIC_*` được đóng vào bundle client: **chỉ chứa địa chỉ API công khai, tuyệt đối không chứa token, mật khẩu hay database URL**. Đừng sao chép nguyên một URL `trycloudflare.com` từ tài liệu cũ — tên miền Quick Tunnel có thể hết hạn.

### 3.3. Backend

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\backend"  # thay bằng đường dẫn máy bạn
npm ci
.\node_modules\.bin\prisma.cmd generate
npm run dev
```

- Kiểm tra `backend/package.json` nếu tên script khác.
- Server trong snapshot có giá trị cổng mặc định từ code là `5000`; phiên cấu hình QA đang dùng **5001** qua `PORT`.
- Nếu kết nối PostgreSQL không thành công, **dừng để xác minh biến môi trường/quyền mạng**; không `migrate reset`, `db push` hay chuyển sang Aiven write ngoài quy trình.
- Kiểm tra không có token (khi backend đang chạy):

```powershell
curl.exe -i --max-time 10 "http://127.0.0.1:5001/api/auth/me"
```

`401 Unauthorized` là **đúng kỳ vọng** với API bảo vệ đăng nhập; chỉ chứng minh tuyến xác thực phản hồi, không chứng minh toàn bộ hệ thống hoạt động.

### 3.4. Web Admin

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\web"
npm ci
npm run dev
```

Mở URL do Vite in ra (những phiên đã thử nghiệm dùng `http://localhost:3000`). Cấu hình CORS của Backend phải chứa **origin thực tế**, không suy đoán cổng.

### 3.5. Mobile / Expo Go (iPhone)

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
npm ci
npm run typecheck
npm run lint
.\node_modules\.bin\expo.cmd start --tunnel --clear
```

- Dừng Metro cũ bằng `Ctrl+C` trước khi khởi động lại. Nếu cổng `8081` bị chiếm, xác định đúng tiến trình Expo trước khi dừng.
- **Expo Tunnel** (`exps://...on.expo.app`) giúp điện thoại tải **Metro**. **Cloudflare Tunnel** (`https://...trycloudflare.com`) chỉ chuyển tiếp đến **Backend API**. Đây là **hai kết nối khác nhau**.
- Nếu cần Cloudflare cho QA, chỉ khởi động khi API và quyền truy cập được cấu hình an toàn; không xem Quick Tunnel là địa chỉ production ổn định.
- Expo Go và Expo CLI có thể cần đăng nhập cùng tài khoản Expo khi thử trên iPhone. Nếu đổi API URL, khởi động lại Metro để áp dụng cấu hình.
- Nút Camera trung tâm; thanh điều hướng 5 mục: **Trang chủ — Công việc — Camera — Lịch sử — Tài khoản**.

Các tình huống khắc phục CORS, Metro, GPS, album: [Hướng dẫn phát triển](docs/handover/DEVELOPMENT_GUIDE.md).

## 4. Tính năng và trạng thái thực tế

| Nhóm | Đã triển khai / có bằng chứng | Chưa thể kết luận |
|---|---|---|
| PostgreSQL + Prisma | Backend đã kết nối Aiven; có lịch sử migrations và kiểm tra build | Chưa nghiệm thu mọi trường hợp dữ liệu và backup restore |
| Auth / RBAC | Đăng nhập Web/Backend và bảo vệ route ẩn danh đã được thử | Chưa hoàn tất ma trận phân quyền chéo mọi vai trò |
| Mobile UI | Safe Area, nền trắng, 5 tab, Công việc/Đề Xuất đã trải qua các bản vá E.4.4–E.4.9 | Chưa nghiệm thu mọi kích thước màn hình và trạng thái lỗi |
| Camera | Có luồng chụp, timestamp/GPS/logo, mẫu ảnh và lưu JPEG vào album; người triển khai đã xác nhận Camera chạy thực tế | Các ca GPS bị từ chối, timestamp bất biến và metadata chi tiết cần bằng chứng riêng |
| Evidence | Backend có API list/image/verify, kiểm tra ẩn danh cục bộ trả 401 | Upload theo quyền, hash `MATCH`, tách thời gian máy chủ và thiết bị, bảo mật liên vai trò chưa được xác nhận đầy đủ |
| Kho, báo cáo, điều phối | Có mô hình/mã nguồn và kết quả thử nghiệm từng phần | Chưa nghiệm thu xuyên suốt mọi luồng nghiệp vụ trên dữ liệu QA cô lập |
| AI | Có định hướng kiến trúc/service | Không coi toàn bộ đề xuất/dự báo AI đã hoàn thành hoặc nghiệm thu |

**Không tự suy ra “đã code xong toàn bộ” từ việc giao diện hoạt động.** Mỗi chức năng phải qua kiểm thử thực tế phù hợp. Chi tiết bản mã nguồn và phạm vi: [Kiến trúc](docs/handover/ARCHITECTURE.md), [Lộ trình còn lại](docs/handover/ROADMAP.md).

## 5. Kiểm thử và nghiệm thu

**Mốc log đã ghi nhận:**

- **E.1 tự động:** `PASS=31`, `FAIL=0`, `SKIP=2`, `MANUAL=1` (theo log gần nhất đã cung cấp).
- **E.2 thủ công:** 53 ca; báo cáo cuối được gửi ngày **29/11/2026**: `PASS=5`, `FAIL=0`, `BLOCKED=4`, `NOT_RUN=44`, `P0_NOT_PASS=27`.
- **Sai lệch cần sửa:** `EVID-02` được ghi PASS với chú thích rằng API cục bộ **và HTTPS** đều trả 401; trên thực tế HTTPS Tunnel báo `NameResolutionFailure`. **Không xem PASS này là bằng chứng nghiệm thu hợp lệ**; cần Reconcile E.4.11 rồi kiểm tra lại.
- `CAM-01/03/04` đang được ghi `BLOCKED` trong session cuối mặc dù Camera nói chung đã được xác nhận hoạt động trên iPhone. Không tự nâng trạng thái những ca chuyên biệt nếu chưa kiểm tra đúng bước.
- **E.4.11** (Tunnel & QA Integrity): đã chuẩn bị bộ công cụ; **chưa có log xác nhận hoàn thành**. E.4.12/E.5 chưa nghiệm thu.

Phiên QA thủ công được sử dụng khi bàn giao:

```text
%USERPROFILE%\Documents\WaveHouse_QA_E2\E2_20261128_000028\
  progress.json
  SUMMARY_E2.md
  E4\... (báo cáo probe)
```

**Nguồn trạng thái mới nhất phải là các file của phiên QA thực tế, không phải các con số tĩnh trong README.** Những lần sửa `PASS/BLOCKED` chỉ được thực hiện theo bằng chứng, có sao lưu và ghi chú.

Xem [QA và bàn giao](docs/handover/QA_HANDOVER.md) để tiếp tục đúng mốc.

## 6. Quy định về dữ liệu và bảo mật

- **Không commit** file `.env`, `.env.local`, mật khẩu, tài khoản thử nghiệm kèm mật khẩu, Bearer token, private key, ảnh cá nhân hoặc thông tin nhạy cảm.
- **README cũ từng chứa mật khẩu dạng rõ chữ.** Các giá trị này **đã bị loại khỏi bản tài liệu mới**. Người quản trị phải **đổi thông tin đăng nhập liên quan**; nếu đã đẩy lên Git, xử lý lịch sử repository theo quy trình bảo mật.
- Aiven đang được dùng cho cơ sở dữ liệu `wavehouse_dev`; **không mặc định đây là sandbox an toàn**. Các lệnh QA phải **chỉ đọc** cho đến khi người phụ trách xác nhận dữ liệu và tài khoản QA riêng.
- Không thực thi `prisma migrate deploy`, `migrate reset`, `db push`, `DROP`, `TRUNCATE`, seed hay upload/đối soát dữ liệu thử nghiệm trên Aiven khi chưa được phê duyệt và backup xác minh.
- `401` cho request không có token **không chứng minh** phân quyền đúng cho từng bản ghi; SHA-256 `MATCH` **chỉ chứng minh bytes đang lưu khớp hash**, không chứng nhận độc lập GPS/thời điểm chụp.
- Khi cần migration: duyệt thay đổi, kiểm tra đích kết nối, sao lưu có thể kiểm tra, kế hoạch rollback rồi mới triển khai theo quy trình riêng.

Chi tiết: [An toàn Database và bảo mật](docs/handover/SECURITY_AND_DATABASE.md).

## 7. Người tiếp nhận nên làm gì trước?

1. Đọc README này, [quy tắc nghiệp vụ](docs/handover/BUSINESS_RULES.md) và [trạng thái QA](docs/handover/QA_HANDOVER.md).
2. Kiểm tra `backend/prisma/schema.prisma`, các `package.json`, `.env.example` và các migration **hiện có**; không dùng mô hình trong README như lệnh tạo schema.
3. Nhận quyền truy cập secrets từ người phụ trách qua kênh bảo mật; tuyệt đối không dùng lại mật khẩu từng xuất hiện trong tài liệu cũ.
4. Khởi động Backend/Web/Mobile riêng biệt, xác minh `/api/auth/me` cục bộ, xác minh đăng nhập bằng tài khoản QA được cấp.
5. Tiếp tục **E.4.11**: sửa ghi nhận EVID-02, thử lại Cloudflare domain còn sống; không tự đánh PASS khi DNS timeout.
6. Chuẩn bị môi trường QA cô lập để kiểm thử Evidence upload, SHA-256, phân quyền liên vai trò và các luồng tác nghiệp.
7. Chỉ chuyển sang **E.5 nghiệm thu cuối** khi các P0 có đủ bằng chứng PASS hoặc có ngoại lệ được phê duyệt.

## 8. Tài liệu chi tiết

| Tài liệu | Dành cho |
|---|---|
| [Kiến trúc và dữ liệu](docs/handover/ARCHITECTURE.md) | Developer Backend, Web, Mobile, AI |
| [Nghiệp vụ, vai trò và quy trình](docs/handover/BUSINESS_RULES.md) | Developer, BA, QA, người quản lý |
| [Khởi chạy, debug và Git](docs/handover/DEVELOPMENT_GUIDE.md) | Người mới nhận repo, vận hành local |
| [QA, các phase và bước kế tiếp](docs/handover/QA_HANDOVER.md) | QA lead, người bàn giao |
| [An toàn Database và secrets](docs/handover/SECURITY_AND_DATABASE.md) | Người có quyền Aiven, DevOps, Backend |
| [Roadmap và phạm vi chưa nghiệm thu](docs/handover/ROADMAP.md) | Trưởng dự án, người kế nhiệm |
| [Ghi chú thay đổi README](docs/handover/UPDATE_SUMMARY.md) | Người review tài liệu và lịch sử bàn giao |

> **Quy tắc cập nhật:** Khi thay đổi schema, API, luồng nghiệp vụ hoặc QA, sửa tài liệu tương ứng và ghi **ngày, môi trường, bằng chứng**. Nếu tài liệu mâu thuẫn với code/log đang chạy, xác minh rồi cập nhật — không tự suy đoán.

---

## Cập nhật tiến độ phát triển và triển khai — 01/12/2026

### 1. Tổng quan

**WaveHouse Management** là hệ thống quản lý kho và hỗ trợ vận hành cho **ĐỘC LẬP Cà Phê**, với kiến trúc gồm:

| Thành phần | Công nghệ | Trạng thái |
|---|---|---|
| Web Frontend | React, TypeScript, Vite | Đã triển khai lên Vercel; kiểm thử tự động PASS |
| Mobile Application | React Native, Expo SDK 58, TypeScript | Đã phát triển các luồng nghiệp vụ; kiểm thử tự động PASS |
| Backend API | Node.js, Express, TypeScript | Build thành công; đang xử lý lỗi khởi động trên Render |
| Database | PostgreSQL trên Aiven | Đang sử dụng database `wavehouse_dev` |
| ORM | Prisma 7 | Đã tích hợp; cần đối chiếu migrations trước khi triển khai Backend mới |
| Version Control | Git và GitHub | Đang chuẩn bị đồng bộ nhánh `test` vào `main` |

Dự án đang trong giai đoạn **kiểm thử tích hợp, hoàn thiện phân quyền, triển khai hệ thống và nghiệm thu nghiệp vụ**.

### 2. Web Frontend — Vercel

**Production URL:** https://wavehouse-web-iota.vercel.app

Web Frontend đã được triển khai lên Vercel và liên kết với repository GitHub của dự án.

Các cập nhật gần nhất:

- Hoàn thiện và tích hợp giao diện sidebar dạng Accordion.
- Cập nhật `WorkspaceApp.tsx`, `GroupedSidebar.tsx` và `GroupedSidebar.css`.
- Thêm `vercel.json` để hỗ trợ điều hướng ứng dụng.
- Thêm `.vercelignore` nhằm loại trừ các file không cần thiết hoặc nhạy cảm khỏi quá trình triển khai.
- Cấu hình xác thực truy cập ở tầng ứng dụng thay vì yêu cầu người dùng đăng nhập Vercel.

**Kết quả kiểm thử:**

| Kiểm tra | Kết quả |
|---|---|
| TypeScript và Vite Build | PASS |
| Vitest Test Files | 5/5 PASS |
| Vitest Test Cases | 436/436 PASS |
| Build Output | Thành công |
| Cảnh báo | JavaScript bundle lớn hơn 500 kB |

Cảnh báo kích thước bundle không làm build thất bại. Việc tối ưu code splitting có thể được thực hiện trong giai đoạn cải thiện hiệu năng.

**Git commit:**

`f698db5` — `feat(web): integrate accordion sidebar and Vercel configuration`

Lưu ý: Commit Web mới đã được tạo trên nhánh `test` cục bộ; chưa xác nhận các thay đổi này đã được triển khai trên Vercel production.

### 3. Mobile Application — Expo SDK 58

Mobile được phát triển theo định hướng giao diện thống nhất cho các vai trò của hệ thống, tối ưu cho thao tác tại hiện trường.

**Thanh điều hướng dưới gồm năm vị trí:**

1. Trang chủ
2. Công việc
3. Camera — thao tác chính ở trung tâm
4. Lịch sử
5. Tài khoản

Camera là thao tác nổi bật, hỗ trợ định hướng phát triển các chức năng:

- Chụp ảnh minh chứng nghiệp vụ.
- Chụp ảnh trong quá trình giao nhận.
- Ghi nhận hình ảnh kiểm kê, sai lệch và hư hỏng.
- Hỗ trợ luồng xử lý Evidence và hình ảnh có thông tin thời gian.
- Mở rộng khả năng quét QR/mã trong các giai đoạn tiếp theo.

Các chức năng và lối điều hướng được tổ chức theo vai trò, bao gồm nhân viên bán hàng, nhân viên giao hàng, quản lý chi nhánh và quản trị viên.

**Các cập nhật gần nhất:**

- Hoàn thiện và tinh chỉnh giao diện Dashboard.
- Cải thiện giao diện dành cho Manager.
- Điều chỉnh các thành phần giao diện phục vụ nghiệp vụ hiện trường.
- Cập nhật điều hướng Mobile.
- Tích hợp các thành phần đăng nhập và giao tiếp Backend API.
- Phát triển các luồng Camera, Evidence và nghiệp vụ tại hiện trường.

**Kết quả kiểm thử:**

| Kiểm tra | Kết quả |
|---|---|
| TypeScript (`tsc --noEmit`) | PASS |
| Mobile Automated Tests | 454/454 PASS |
| Test Suites | 18 |
| ESLint Errors | 0 |
| ESLint Warnings | 3 |

Ba cảnh báo ESLint liên quan đến cách khai báo kiểu mảng `ReadonlyArray<T>`. Chưa có lỗi lint nghiêm trọng.

**Git commit:**

`b36125a` — `feat(mobile): refine dashboard and manager workflows`

Các kiểm thử trên không thay thế việc kiểm thử thực tế trên thiết bị, đặc biệt đối với Camera, kết nối mạng, đăng nhập, phân quyền và các luồng nghiệp vụ có ghi dữ liệu.

### 4. Backend API và Aiven PostgreSQL

Backend sử dụng Node.js, Express, TypeScript và Prisma để kết nối PostgreSQL trên Aiven.

**Cấu hình triển khai dự kiến:**

| Thuộc tính | Giá trị |
|---|---|
| Hosting | Render |
| Runtime | Docker |
| Root Directory | `backend` |
| Docker Build Context | `.` |
| Dockerfile Path | `./Dockerfile` |
| Listening Host | `0.0.0.0` |
| Port | `5000` |
| Environment | `production` |
| Database | Aiven PostgreSQL — `wavehouse_dev` |
| Auto-Deploy | On Commit từ `main` |

**Backend URL:** https://wavehousemanagement.onrender.com

Trong lần triển khai đầu tiên ngày 01/12/2026:

- Render đã lấy mã nguồn từ GitHub thành công.
- Docker image được build thành công.
- Prisma Client 7.10.1 được generate thành công.
- TypeScript compilation hoàn thành.
- Backend khởi động thất bại với thông báo `Backend startup failed: configuration or database unavailable`.
- API chưa trả về phản hồi khi kiểm thử bằng `curl`.

**Trạng thái:** Backend chưa được xác nhận hoạt động trên Render. Cần tiếp tục kiểm tra runtime logs, biến môi trường và kết nối PostgreSQL.

Các thay đổi Backend trên nhánh `test` có liên quan đến Prisma Schema, migrations và Evidence API. Trước khi triển khai cần kiểm tra khả năng tương thích với database hiện có.

Không tự động chạy `prisma migrate reset`, `prisma db push` hoặc thao tác thay đổi schema trên `wavehouse_dev` khi chưa hoàn tất quy trình kiểm tra và sao lưu.

### 5. Git Workflow và đồng bộ mã nguồn

Repository:

https://github.com/xuanhiepwork/wavehouseManagement

Quy trình phát triển:

`test → Pull Request → main → Deployment`

Các commit mới được xác nhận trên nhánh `test` cục bộ:

| Commit | Nội dung |
|---|---|
| `1ed8696` | Loại các thư mục backup và snapshot môi trường QA khỏi Git tracking |
| `f698db5` | Cập nhật sidebar Accordion và cấu hình Vercel |
| `b36125a` | Tinh chỉnh Dashboard và luồng quản lý Mobile |

Các thay đổi đã được tách thành commit riêng để thuận tiện kiểm tra và truy vết.

**Tại thời điểm cập nhật:**

- Nhánh `test` cục bộ chứa các commit mới.
- Nhánh `main` gần nhất được kiểm tra vẫn ở commit `b2cac86`.
- Chưa xác nhận push các commit mới lên GitHub.
- Chưa xác nhận tạo hoặc merge Pull Request mới vào `main`.
- Vẫn còn một số thay đổi tài liệu cục bộ chưa commit và một file chưa được xác định nguồn gốc.

Không sử dụng `git push --force` hoặc `git reset --hard` trong quy trình đồng bộ thông thường.

### 6. Bảo mật và cấu hình môi trường

Các nguyên tắc triển khai:

- Không commit file `.env` chứa thông tin đăng nhập thực.
- Không đưa mật khẩu PostgreSQL, token hoặc API key vào tài liệu công khai.
- Quản lý các biến môi trường Backend bằng Render Environment Variables.
- Quản lý cấu hình Web/Mobile theo môi trường triển khai.
- Không đưa file backup nội bộ vào GitHub.
- Bảo đảm có bản sao lưu PostgreSQL đã được kiểm tra trước khi thao tác có nguy cơ ảnh hưởng dữ liệu.
- Thay thế các thông tin xác thực từng bị hiển thị hoặc tiết lộ.
- Không đánh đồng việc build thành công với việc hệ thống đã sẵn sàng vận hành production.

### 7. Công việc tiếp theo

- [x] Hoàn thiện commit dọn dẹp repository.
- [x] Hoàn thiện commit Web Sidebar và cấu hình Vercel.
- [x] Kiểm tra Web Build.
- [x] Hoàn thành 436 bài kiểm thử Web.
- [x] Kiểm tra Mobile TypeScript.
- [x] Hoàn thành 454 bài kiểm thử Mobile.
- [x] Hoàn thiện commit giao diện Mobile.
- [ ] Kiểm tra Backend Build và các bài kiểm thử phù hợp.
- [ ] Rà soát migrations và cấu trúc PostgreSQL.
- [ ] Rà soát file chưa commit và thông tin nhạy cảm.
- [ ] Push nhánh `test` lên GitHub.
- [ ] Tạo Pull Request và merge `test` vào `main`.
- [ ] Xác nhận Render Backend khởi động thành công.
- [ ] Kiểm tra kết nối Web Vercel với Backend Render.
- [ ] Cấu hình Mobile sử dụng Backend HTTPS chính thức.
- [ ] Kiểm thử tích hợp và phân quyền thực tế cho các vai trò.
- [ ] Kiểm thử nghiệp vụ Camera, Evidence, giao nhận và kiểm kê.
- [ ] Hoàn thiện nghiệm thu hệ thống.

### 8. Nguyên tắc xác nhận hoàn thành

Một tính năng chỉ được xem là hoàn tất khi đã đáp ứng các điều kiện phù hợp:

- Mã nguồn được kiểm tra và build thành công.
- Kiểm thử tự động liên quan đạt yêu cầu.
- Cấu hình triển khai được kiểm tra.
- API và giao diện hoạt động trên môi trường dự kiến.
- Phân quyền được xác minh theo từng vai trò.
- Các thao tác ghi dữ liệu được kiểm thử an toàn.
- Không phát hiện rủi ro bảo mật hoặc dữ liệu chưa được xử lý.

**Trạng thái tổng thể ngày 01/12/2026:** Web và Mobile đã đạt các kiểm tra tự động được thực hiện; Backend đang trong giai đoạn hoàn thiện triển khai Render; chưa xác nhận hệ thống tích hợp đã sẵn sàng vận hành production.

---

## Cập nhật ngày 03/12/2026 — Bàn giao Production và đặc tả WaveHouse V2

> **Trạng thái hiện tại:** Web và Backend đã được triển khai, API HTTPS và Vercel Rewrite đã được xác minh. Web đã hiển thị được giao diện quản trị sau đăng nhập. Chưa nghiệm thu toàn bộ nghiệp vụ, phân quyền, Mobile, Evidence hoặc AI. WaveHouse V2 mới ở giai đoạn đặc tả, chưa triển khai mã nguồn.
>
> **Cách đọc tài liệu:** Phần cập nhật ngày 03/12/2026 này thay thế các thông tin trạng thái đã lỗi thời trong các mốc 30/11 và 01/12/2026; giữ các mốc cũ làm lịch sử. Yêu cầu nghiệp vụ V2 dưới đây là mục tiêu cần phát triển, không phải mô tả chức năng đã tồn tại. Luôn đối chiếu mã nguồn, Git và log thực tế trước khi thay đổi hệ thống.

### V2.1. Mục tiêu và bối cảnh kinh doanh

WaveHouse Management System là hệ thống quản lý vận hành nội bộ của chuỗi ĐỘC LẬP Cà Phê, phục vụ quầy cà phê mang đi, cửa hàng, kho bếp trung tâm, giao nhận và đội ngũ quản lý.

Mục tiêu của V2 là đồng nhất giao diện theo thương hiệu, Việt hóa toàn bộ nội dung dành cho nhân viên, tổ chức lại nhân sự và phân quyền theo mô hình mở rộng nhiều khu vực, đồng thời hoàn thiện quy trình đăng ký lịch rảnh và phân ca hàng tuần.

Các chức năng hiện hữu cần được bảo toàn: danh mục nguyên liệu/sản phẩm/công thức, kho và kiểm kê, ca làm và báo cáo bán hàng, giao nhận và điều phối, Camera/Evidence, xác thực, dữ liệu nhân sự, AI và cơ chế dự báo dự phòng. Không viết lại toàn bộ hệ thống nếu có thể mở rộng cấu trúc hiện tại.

### V2.2. Kiến trúc và checkpoint triển khai mới nhất

| Thành phần | Công nghệ / môi trường | Checkpoint |
|---|---|---|
| Web | React, TypeScript, Vite; `web/`; Vercel | Production Ready; API Rewrite PASS |
| Backend | Node.js, Express, TypeScript; `backend/`; Render Docker | HTTPS API phản hồi; build PASS |
| Database | PostgreSQL trên Aiven; Prisma 7.10.1 | Probe local bằng cấu hình production PASS; chưa nghiệm thu toàn bộ dữ liệu và quyền ghi |
| Mobile | React Native, Expo Router, TypeScript; `mobile-app/` | Có mã nguồn và QA lịch sử; chưa xác nhận tích hợp Production đầy đủ |
| AI Service | Python/FastAPI; `ai-service/` | Chưa xác nhận triển khai và tích hợp mô hình AI production |
| Git | GitHub; `test` và `main` | Tiếp tục phát triển trên `test`; `main` phục vụ Production |

Địa chỉ công khai:

- Repository: https://github.com/xuanhiepwork/wavehouseManagement
- Web: https://wavehouse-web-iota.vercel.app
- Backend: https://wavehousemanagement.onrender.com

```mermaid
flowchart TD
    W[Web - Vercel] -->|Same-origin /api| P[Vercel Rewrite]
    P -->|HTTPS| B[Backend - Render]
    M[Mobile - Expo] -.->|HTTPS /api - cần nghiệm thu| B
    B -->|Prisma / PostgreSQL / TLS| D[(Aiven)]
    B -.->|Tích hợp cần xác minh| A[AI Service]
```

#### Lịch sử Git liên quan

| Commit / PR | Nội dung |
|---|---|
| `1ed8696` | Dừng theo dõi backup và snapshot môi trường QA |
| `f698db5` | Sidebar Accordion và cấu hình Vercel |
| `b36125a` | Tinh chỉnh Dashboard và luồng quản lý Mobile |
| `af2fa2f` / PR #4 | Mốc Production cũ, Render từng không khởi động được |
| `daf70e1` | `fix(backend): support verified Aiven production runtime` |
| `7237511` | `style(backend): remove trailing whitespace` |
| `bd438ba` / PR #5 | Merge bản sửa Backend từ `test` vào `main` |
| `72fbe95` | `fix(web): proxy production API requests to Render` |
| `9715f91` / PR #6 | Merge bản sửa Web vào `main`; Vercel Production Ready, Current trong ảnh xác nhận ngày 03/12 |

Checkpoint Git gần nhất đã thấy: `test`/`origin/test` tại `72fbe95`; Production Web triển khai từ `main` tại `9715f91`. Đây không phải cam kết rằng các SHA vẫn là mới nhất khi người tiếp nhận đọc tài liệu. Render cần đối chiếu SHA đang chạy trên dashboard nếu cần xác nhận chính xác phiên bản runtime.

#### Các lỗi đã xử lý

1. Render từng build Docker thành công nhưng Backend không khởi động (`Backend startup failed: configuration or database unavailable`). Bản sửa production runtime tập trung vào `backend/src/config/postgres.ts` và `backend/src/db/prisma.ts`, hỗ trợ `AIVEN_CA_PEM`, xác minh TLS, database và role. Probe local kết nối `wavehouse_dev` bằng `wavehouse_app`, TLS/identity/role/readiness PASS, `transaction_read_only=on`. Đây là probe chỉ đọc; không suy ra runtime Production đang bật read-only.
2. Sau PR #5, gọi trực tiếp Render `/api/auth/me` không có token trả `401 Unauthorized` JSON. DNS, TCP 443 và HTTPS đã được kiểm tra. Lỗi timeout cũ không còn xuất hiện trong lần kiểm tra thành công.
3. Vercel từng trả `404 NOT_FOUND` cho `/api/auth/me` vì thiếu external rewrite tới Render. Đã sửa `web/vercel.json` và merge PR #6. Kiểm tra qua domain Web trả `401` JSON, có `X-Render-Origin-Server: Render` và `X-Powered-By: Express`.
4. Lỗi Git whitespace/CRLF và thiếu newline cuối file đã được xử lý tại checkpoint trên. Không cần lặp lại các bản sửa cũ nếu Git và cấu hình không đổi.

#### Cấu hình triển khai cần giữ

**Web / Vercel:** Framework Vite; Root Directory `web`; build `npm run build`; output `dist`; Production Branch `main`; tự gán Production Domain đang bật. Tại checkpoint, project không có biến môi trường tùy chỉnh. Không tự thêm `VITE_API_BASE_URL` trỏ Render: client hiện có nhánh `sameOrigin` dùng `/api`, còn base URL rõ ràng được giới hạn cho local theo mã nguồn đã kiểm tra.

Cấu hình `web/vercel.json` đã xác nhận trên `origin/main` (chuẩn hóa cách trình bày):

```json
{
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://wavehousemanagement.onrender.com/api/:path*"
    },
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```

**Backend / Render:** Docker, nhánh `main`, cấu hình root `backend` theo tài liệu triển khai. Dockerfile dùng `node:24-alpine`, build qua `npm run build` (generate Prisma offline rồi `tsc`), runtime `node dist/server.js`.

| Biến môi trường | Giá trị / yêu cầu |
|---|---|
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `PORT` | `5000` |
| `CORS_ORIGIN` | `https://wavehouse-web-iota.vercel.app` |
| `DATABASE_URL` | Cấp qua kho bí mật; kết nối `wavehouse_dev` bằng `wavehouse_app` |
| `AIVEN_CA_PEM` | Nội dung CA certificate phù hợp với Aiven; không tắt xác minh TLS |

Các giá trị trên là cấu hình mục tiêu/checkpoint, không thay thế việc kiểm tra cấu hình runtime thực tế. Không đưa mật khẩu, URL kết nối đầy đủ, token hoặc nội dung file môi trường vào README.

**Mobile:** Địa chỉ API Production dự kiến là `EXPO_PUBLIC_API_BASE_URL=https://wavehousemanagement.onrender.com/api`. Trước khi sử dụng, đối chiếu cách client chuẩn hóa URL để tránh lặp `/api`. Expo Tunnel dùng để tải Metro, khác với Cloudflare Tunnel chuyển tiếp API local. Không cần Cloudflare Quick Tunnel cho API Production nếu Mobile kết nối HTTPS trực tiếp thành công. Chưa có bằng chứng nghiệm thu Mobile Production sau các thay đổi trên.

#### Smoke test chỉ đọc / không cần token

```powershell
curl.exe -i --max-time 120 "https://wavehousemanagement.onrender.com/api/auth/me"
curl.exe -i --max-time 120 "https://wavehouse-web-iota.vercel.app/api/auth/me"
curl.exe -i --max-time 120 -H "Origin: https://wavehouse-web-iota.vercel.app" "https://wavehousemanagement.onrender.com/api/auth/me"
curl.exe -i --max-time 120 -X OPTIONS -H "Origin: https://wavehouse-web-iota.vercel.app" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type,authorization" "https://wavehousemanagement.onrender.com/api/auth/login"
```

Kỳ vọng: hai request đầu trả `401` và JSON `{"error":"Unauthorized"}`; request CORS trả `401` kèm origin chính xác; OPTIONS trả `204` hoặc `200` với các header CORS phù hợp. Tất cả các kiểm tra này đã PASS tại checkpoint (OPTIONS thực tế `204`). `401` không chứng minh đăng nhập có token, quyền từng bản ghi, hoặc CRUD hoạt động đúng.

### V2.3. Trạng thái thực tế trước khi bắt đầu V2

| Hạng mục | Trạng thái / bằng chứng |
|---|---|
| Web public access | HTTP 200 |
| Web build / Production deployment | PASS; Vercel Ready/Current |
| Backend build | PASS; Prisma Client 7.10.1 generate thành công |
| Render HTTPS API | PASS; 401 cho request ẩn danh |
| CORS và preflight | PASS |
| Vercel Proxy | PASS; 401 JSON thay cho 404 |
| Web quản trị | Ảnh thực tế hiển thị phiên Admin, danh sách 2 tài khoản và 5 nguyên liệu theo bộ lọc; chưa có log Network đầy đủ hoặc đối chiếu trực tiếp dữ liệu Aiven |
| Web AI Forecast | Giao diện hiển thị fallback quy tắc B7; ảnh có 0 dòng AI2–ML và 5 dòng B7; không xác nhận ML chạy thật |
| Backend local `npm run dev` | Từng báo startup failed; chưa xác nhận khắc phục local; không đồng nghĩa lỗi Render |
| Mobile Production | NOT VERIFIED |
| RBAC toàn hệ thống, CRUD, Evidence, nghiệp vụ | NOT VERIFIED đầy đủ |
| V2 | PLANNED — chưa sửa mã nguồn theo đặc tả mới |

Các số liệu QA lịch sử trong README: Web 436/436, Mobile 454/454 (18 suites, 0 lỗi ESLint và 3 cảnh báo), E.1 `PASS=31, FAIL=0, SKIP=2, MANUAL=1`, E.2 `PASS=5, FAIL=0, BLOCKED=4, NOT_RUN=44, P0_NOT_PASS=27` trên 53 ca. Không coi các số liệu cũ này là kết quả test của V2 hoặc của SHA Production mới. EVID-02 từng có bằng chứng HTTPS không hợp lệ do lỗi DNS; cần reconcile E.4.11 và kiểm tra lại đúng API Evidence. CAM-01/03/04 và E.4.12/E.5 vẫn phải đối chiếu log QA thực tế. Cảnh báo bundle JS lớn hơn 500 kB không chặn build; tối ưu sau.

### V2.4. Mô hình tổ chức và sáu vai trò nghiệp vụ (yêu cầu V2)

Một khu vực có nhiều quầy/cửa hàng. Ví dụ nghiệp vụ: khu vực 2 gồm Quận 3 và Quận 10, có 6 quầy takeaway; đây là ví dụ mô hình, không phải dữ liệu đã tạo trong database. Quản lý khu vực điều phối nhân viên quầy linh hoạt giữa các quầy. Nhân viên cửa hàng làm việc trong cửa hàng được gán. Kho, bếp và giao hàng hiện dùng chung một vai trò vì chưa đủ nhân sự để tách riêng.

| Vai trò hiển thị tiếng Việt | Mã nội bộ đề xuất (chưa chốt schema) | Phạm vi |
|---|---|---|
| Nhân viên quầy | `COUNTER_STAFF` | Một khu vực được phân công; địa điểm làm theo ca |
| Nhân viên cửa hàng | `STORE_STAFF` | Cửa hàng được phân công |
| Nhân viên vận hành | `OPERATIONS_STAFF` | Kho, bếp và giao hàng trong phạm vi/nhiệm vụ được cấp |
| Quản lý khu vực | `AREA_MANAGER` | Các điểm bán và nhân sự thuộc khu vực được phân công |
| Quản lý tổng | `GENERAL_MANAGER` | Toàn chuỗi, điều phối và phê duyệt nghiệp vụ |
| Quản trị viên | `ADMIN` | Toàn hệ thống; quản lý tài khoản, quyền và cấu hình |

Marketing và Kế toán là vai trò tương lai, chưa triển khai hoặc hiển thị trong dropdown V2.

Lưu ý kỹ thuật: cấu trúc đã quan sát trước V2 có `UserRole` gồm `ADMIN`, `BRANCH_MANAGER`, `STAFF` và các trường `workKind`, `branchId`, `areaId`. Phải đối chiếu lại schema/API thực tế trong ZIP. Sáu vai trò là yêu cầu nghiệp vụ, **không mặc định phải tạo sáu giá trị enum mới**. Có thể biểu diễn bằng role + loại công việc + scope nếu phù hợp. Không tự suy ra mapping của từng tài khoản cũ; cần mapping xác minh và bảo toàn quyền trước migration.

### V2.5. Ma trận phân quyền và phạm vi dữ liệu

| Nghiệp vụ | NV quầy | NV cửa hàng | NV vận hành | QL khu vực | QL tổng | Quản trị viên |
|---|---|---|---|---|---|---|
| Xem lịch bán hàng | Khu vực | Cửa hàng | Không mặc định | Khu vực | Toàn chuỗi | Toàn chuỗi |
| Xem lịch vận hành | Không mặc định | Không mặc định | Lịch vận hành riêng trong phạm vi được cấp | Theo phạm vi được giao | Toàn chuỗi | Toàn chuỗi |
| Đăng ký lịch rảnh | Bản thân | Bản thân | Bản thân, nhóm vận hành | — | — | — |
| Phân ca/công bố | — | — | — | Khu vực | Toàn chuỗi | Toàn chuỗi |
| Xem báo cáo bán hàng | Khu vực | Cửa hàng | — | Khu vực | Toàn chuỗi | Toàn chuỗi |
| Ghi nhận bán hàng | Điểm được phân công* | Cửa hàng* | — | Khu vực, theo quyền nghiệp vụ | Theo quyền | Theo quyền |
| Kiểm kê điểm bán | Khu vực* | Cửa hàng | — mặc định | Khu vực | Xem toàn chuỗi | Xem toàn chuỗi |
| Kho/nhập xuất | — | — | Phạm vi được giao | Khu vực, theo quyền | Toàn chuỗi | Toàn chuỗi |
| Sản xuất tại bếp | — | — | Phạm vi được giao | Khu vực, theo quyền | Toàn chuỗi | Toàn chuỗi |
| Giao hàng | — | — | Nhiệm vụ được giao | Khu vực, theo quyền | Toàn chuỗi | Toàn chuỗi |
| Xác nhận nhận hàng | Phạm vi được giao | Cửa hàng | Phạm vi được giao | Khu vực | Toàn chuỗi | Toàn chuỗi |
| Phê duyệt nghiệp vụ | — | — | — | Khu vực | Toàn chuỗi | Toàn chuỗi |
| Dự báo AI | — | — | — | Khu vực | Toàn chuỗi | Toàn chuỗi |
| Quản lý tài khoản/quyền | — | — | — | — | — | Có quyền quản trị phù hợp |
| Cài đặt hệ thống | — | — | — | — | — | Có quyền quản trị phù hợp |

`—` = không cấp mặc định. Phạm vi toàn chuỗi không tự động cho phép mọi thao tác ghi hoặc phê duyệt bỏ qua nghiệp vụ. Quản lý tổng không mặc nhiên được quản trị tài khoản như Admin.

**Quy tắc đã được chủ dự án nêu:** Nhân viên/quản lý khu vực chỉ xem ca làm và báo cáo của khu vực mình, thực hiện kiểm kê trong khu vực; nhân viên cửa hàng chỉ xem và thực hiện trong cửa hàng mình. Admin và quản lý tổng xem lịch toàn chuỗi. Nhân viên kho/bếp/giao hàng có lịch riêng với nhân viên bán hàng.

**Các điểm diễn giải và cần chốt trước khi phát hành RBAC:**

- Trong yêu cầu báo cáo và kiểm kê, chủ dự án lặp câu Admin/Quản lý tổng xem ca làm toàn bộ. Cách hiểu hiện tại: hai vai trò này cũng xem báo cáo và kết quả kiểm kê toàn chuỗi. Cần xác nhận nếu quyền ghi/phê duyệt khác.
- `*` Đề xuất an toàn: NV quầy có thể xem toàn khu vực nhưng chỉ ghi báo cáo bán hàng và kiểm kê tại điểm được phân công, để bảo toàn trách nhiệm. Chủ dự án nói kiểm kê tại khu vực; chưa xác định có cho nhân viên kiểm kê quầy khác ngoài ca/phân công hay không. Không âm thầm thu hẹp hoặc mở rộng quyền này.
- Chưa chốt chính xác scope cho nhân viên vận hành khi giao hàng liên khu vực và quản lý nào phụ trách lịch vận hành; cần mô hình nhiệm vụ/phân công, không cấp quyền truy cập toàn chuỗi mặc định.
- Quyền xem lịch nhóm không đồng nghĩa với quyền xem email cá nhân, mật khẩu hoặc thông tin nhạy cảm của toàn bộ nhân viên.

**Yêu cầu kỹ thuật bắt buộc:** Backend kiểm tra quyền và phạm vi ở mọi endpoint, query và thao tác ghi, kể cả truy cập bằng ID trực tiếp, danh sách, export, Evidence, AI và thao tác hàng loạt. Không tin `role`, `areaId`, `branchId` từ client làm nguồn cấp quyền. Frontend ẩn menu chỉ để hỗ trợ UX, không phải cơ chế bảo mật. Người tạo tài khoản thông thường không được tự nâng quyền; tạo Admin cần luồng đặc quyền riêng. Không tự phê duyệt giao dịch nếu nghiệp vụ yêu cầu phê duyệt độc lập. Giữ khả năng tương thích Web/Mobile/API cũ trong quá trình chuyển đổi.

### V2.6. Đăng ký lịch rảnh và điều phối nhân sự

#### Quy tắc đã thống nhất

- Mỗi thứ Năm hàng tuần, nhân viên đăng ký lịch rảnh của tuần tiếp theo.
- Mỗi nhân viên đăng ký ít nhất **4 buổi/tuần**. Đây là số buổi có thể làm việc, không phải cam kết được phân đúng 4 ca hoặc bắt buộc làm đủ 4 ca.
- Nhân viên quầy thuộc khu vực, không cố định một quầy. Quản lý khu vực chọn nhân viên dựa trên lịch rảnh và nhu cầu từng quầy.
- Mỗi quầy takeaway đang hoạt động có thể được phân **1–3 nhân viên trong cùng một ca**; có thể khác nhau giữa các quầy và giữa các ca. Không thiết kế giới hạn chỉ một người/ca.
- Tách lịch bán hàng (NV quầy, NV cửa hàng) và lịch vận hành (NV bếp/kho/giao hàng dùng chung role). Một nhân viên vận hành có thể được giao nhiều nhiệm vụ phù hợp trong một ca.
- Quản lý khu vực không điều phối ngoài khu vực mặc định; Quản lý tổng/Admin có phạm vi rộng hơn nhưng vẫn tuân thủ các ràng buộc nghiệp vụ.

#### Quy trình mục tiêu

```mermaid
flowchart LR
    A[Thứ Năm: đăng ký lịch rảnh tuần sau] --> B[Kiểm tra tối thiểu 4 buổi]
    B --> C[Quản lý tổng hợp và tạo lịch nháp]
    C --> D[Phân 1-3 nhân viên/quầy/ca]
    D --> E[Kiểm tra trùng giờ, phạm vi và đủ nhân sự]
    E --> F[Công bố lịch]
    F --> G[Nhân viên xem lịch chính thức]
    G --> H[Thực hiện ca, báo cáo, kiểm kê theo quyền]
```

#### Mặc định đề xuất (cần xác minh với chủ dự án)

| Thông số | Đề xuất |
|---|---|
| Múi giờ nghiệp vụ | `Asia/Ho_Chi_Minh` (UTC+7) |
| Tuần | Thứ Hai–Chủ nhật |
| Đăng ký | Thứ Năm, hạn 23:59 |
| Phân ca | Thứ Sáu–Thứ Bảy |
| Công bố | Trước Chủ nhật 18:00 |
| Khung giờ/loại ca | Có cấu hình riêng cho bán hàng và vận hành; không hard-code ca sáng/chiều/tối nếu chưa chốt |
| Lịch nháp | Cho phép quầy tạm thời 0 nhân viên |
| Lịch công bố | Quầy được lên lịch hoạt động phải đủ 1–3 nhân viên; không áp dụng cho quầy nghỉ |
| Sau công bố | Thay đổi có kiểm soát và lưu lịch sử |

Chưa chốt chính sách ngoại lệ khi đăng ký muộn, nghỉ đột xuất, thiếu người, đổi ca, ca qua ngày, phân công ngoài lịch rảnh và yêu cầu số người tối thiểu theo từng ca. Không tự triển khai ngoại lệ làm vô hiệu hóa quyền hoặc giới hạn nhân sự.

#### Ràng buộc triển khai

- Tách dữ liệu lịch rảnh khỏi lịch phân công; chỉ lịch đã công bố mới là lịch chính thức.
- Kiểm tra tối thiểu 4 buổi khi gửi đăng ký, kiểm tra tuần hợp lệ, không đếm buổi trùng; có thể lưu bản nháp chưa đủ.
- Không phân công trùng khoảng thời gian cho cùng một người, kể cả ca ở hai quầy khác nhau. Kiểm tra trạng thái nhân viên, địa điểm và scope.
- Giới hạn tối đa 3 nhân viên/quầy/ca phải thực thi nguyên tử tại Backend/Database (transaction/locking hoặc ràng buộc tương đương), tránh race condition khi hai quản lý gửi request đồng thời. Không chỉ giới hạn ở dropdown.
- Công bố lịch phải kiểm tra toàn bộ lịch mục tiêu; quầy mở cửa chưa đủ người không được công bố theo mặc định đề xuất.
- Lưu người thực hiện, thời điểm và nội dung thay đổi; cập nhật an toàn, tránh ghi đè lịch của người khác.

#### Mô hình dữ liệu tham khảo, không phải schema đã triển khai

`Area`, `Branch`, `User`, `UserAssignment`, `ShiftTemplate`, `SchedulingPeriod`, `ShiftAvailability`, `WorkSchedule`, `ShiftAssignment`, `WorkTask`, `ScheduleAuditLog` là các thực thể khái niệm để đối chiếu với schema đang có. Ưu tiên tái sử dụng bảng hiện hữu. Một ca/quầy có nhiều bản ghi phân công, mỗi bản ghi gắn một nhân viên; không thêm ba cột employee cố định nếu mô hình quan hệ hiện hữu phù hợp hơn. Kiểm tra các unique key, thời gian và trạng thái trước khi chọn thiết kế. Không tạo bảng hoặc chạy migration chỉ dựa trên tên trong README.

### V2.7. Đặc tả giao diện và nhận diện thương hiệu

#### Design system

| Token | Màu | Ứng dụng |
|---|---|---|
| Primary | `#5B070D` | Đỏ đô; nút chính, tiêu đề, icon chủ đạo |
| Secondary | `#D64027` | Đỏ cam; điểm nhấn, nút phụ phù hợp |
| Cream | `#F0DCBC` | Kem cà phê; trạng thái menu được chọn |
| Warm | `#FBF6EE` | Nền sáng ấm; hover và vùng hỗ trợ |
| Background/Surface | `#FFFFFF` | Nền chính toàn Web, sidebar, thẻ dữ liệu |
| Text | `#242424` | Chữ nội dung (đề xuất) |
| Border | `#E8E0D5` | Viền nhẹ (đề xuất) |

Sử dụng bốn màu thương hiệu từ poster/menu ĐỘC LẬP Cà Phê và nền trắng theo yêu cầu. Tập trung token/CSS variables hoặc design system dùng chung, không sửa từng trang bằng màu hard-code. Giữ màu ngữ nghĩa xanh/vàng/đỏ cho thành công/cảnh báo/lỗi, bảo đảm tương phản và focus rõ ràng. Không áp dụng màu trắng cho chữ trên nền sáng. Đồng bộ phong cách Web và Mobile phù hợp với từng nền tảng; không làm mất 5 tab và Camera trung tâm của Mobile.

#### Sidebar Web

Chỉ có một sidebar điều hướng toàn hệ thống; giữ các nhóm hiện hữu và thêm mục **Cài đặt** ở cấp chính. Cấu trúc mục tiêu:

```text
Tổng quan
Ca làm & bán hàng
Kho & nhập xuất
Giao nhận & điều phối
AI & phân tích
Danh mục & tổ chức
  Danh mục sản phẩm (có thể mở/đóng)
    Nguyên liệu
    Sản phẩm
    Công thức
  Khu vực
  Chi nhánh
  Tài khoản nhân sự
Cài đặt
```

- Khi nhấn dropdown Danh mục sản phẩm, hiện 3 mục con; mục đang chọn được đánh dấu rõ. Không tạo sidebar thứ hai trong Catalog. Bỏ branding/header trùng lặp khi không cần thiết, giữ điều hướng, route, state và auth hiện có.
- Thêm giao diện Cài đặt. Các mục được đề xuất: thông tin cá nhân, đổi mật khẩu, thông tin doanh nghiệp, cấu hình giao diện, quản lý quyền hạn. Chỉ cho thao tác thật khi có API và quyền tương ứng; nếu chưa có, ghi rõ chưa khả dụng, không báo lưu thành công giả. Thông báo, cấu hình AI, nhật ký quản trị và tích hợp khác có thể mở rộng sau.

#### Việt hóa

Toàn bộ nội dung hướng người dùng Web phải là tiếng Việt tự nhiên, bao gồm menu, nhãn vai trò, tiêu đề, bộ lọc, bảng, nút, placeholder, thông báo lỗi, xác nhận, phân trang, trạng thái, loading/empty state và nhãn trợ năng. Ví dụ: Ingredients → Nguyên liệu, Products → Sản phẩm, Recipes → Công thức, New ingredient → Thêm nguyên liệu, Apply filters → Áp dụng bộ lọc, Reset → Đặt lại, Cost price → Giá vốn, Min. stock → Tồn kho tối thiểu, Active → Đang hoạt động. Giữ mã nội bộ, API contract, enum và tên cột ở dạng kỹ thuật; không hiển thị `STAFF`, `BRANCH_MANAGER`, `ADMIN` bên cạnh tên vai trò. Giữ tên riêng/thương hiệu và ký hiệu kỹ thuật thực sự cần thiết; giải thích AI2/B7 bằng tiếng Việt.

#### Quản lý nhân sự

Form tạo tài khoản và bộ lọc phải hỗ trợ sáu vai trò mục tiêu. Form chọn phạm vi phù hợp: NV quầy/QL khu vực chọn khu vực, NV cửa hàng chọn cửa hàng, NV vận hành chọn phạm vi/đơn vị phù hợp theo thiết kế đã duyệt, QL tổng/Admin không gán cố định vào một quầy nếu không cần. Tạo Admin phải có quyền và luồng riêng. Cập nhật danh sách, chi tiết, chỉnh sửa/khóa tài khoản, điều hướng và kiểm tra quyền tương ứng mà không làm mất người dùng hiện hữu.

#### Dự báo AI

Hiện trang Dự báo AI có overflow ngang toàn trang, heading nhạt khó đọc và theme xanh đen không đồng nhất. V2 phải dùng nền trắng, tiêu đề rõ, nút đỏ đô/đỏ cam, bố cục responsive và co giãn bộ lọc/thẻ số liệu. Sửa nguyên nhân kích thước (`min-width: 0`, grid/flex wrapping, width phù hợp), không chỉ che lỗi bằng `overflow-x: hidden`; bảng rộng được cuộn bên trong vùng bảng. Kiểm tra các kích thước 360, 390, 768, 1024, 1280, 1440, 1920 px.

Giữ bộ lọc kho nguồn, ngày, ca và chi nhánh nhận hàng; giữ so sánh AI2/B7 và cơ chế fallback. Hiển thị rõ nguồn dự báo là ML hay quy tắc. AI chỉ hỗ trợ quyết định, không tự phê duyệt hoặc tự thay đổi lượng giao theo nghiệp vụ B7. Không tạo dữ liệu dự báo giả để làm đẹp giao diện. AI Service thật chưa được nghiệm thu.

### V2.8. Quy trình phát triển đã chốt (không dùng Codex)

- Tiếp tục trực tiếp trên **nhánh `test`**, không tạo nhánh mới trên GitHub. Giữ `main` ổn định cho Production.
- Trợ lý AI cung cấp code/patch hoặc script PowerShell để người chủ dự án chạy trong VS Code. Không yêu cầu sử dụng Codex hoặc kết nối GitHub với ChatGPT.
- Ưu tiên hoàn thành tất cả các tính năng liên quan trong một đợt triển khai mã nguồn liền mạch; không bắt buộc người dùng QA thủ công từng module. Vẫn kiểm tra tĩnh, build và ràng buộc bảo mật phù hợp trong quá trình phát triển; QA tích hợp tổng thể trước khi merge/deploy.
- Không commit/push/deploy tự động ngoài phạm vi đã được người phụ trách cho phép. Không sửa cấu hình Production, không chạy migration/seed/reset trên Aiven trong script cập nhật mã nguồn.
- Không tạo commit chứa bí mật, file tài khoản, `.env`, backup hoặc thay đổi cục bộ không liên quan. Không dùng `git add .`, `git reset --hard`, `git clean -fd` hoặc force push để xử lý tình trạng working tree.

Tại checkpoint, working tree còn `.gitignore`, `README.md`, `backend/README.md`, `mobile-app/README.md` đã chỉnh sửa cục bộ và hai mục untracked tên bất thường dạng `eManagement...`. Không tự xóa/commit các mục này. Kiểm tra lại trạng thái thực tế trước khi bắt đầu.

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement"
git fetch origin
git branch --show-current
git status --short
git --no-pager log -5 --oneline
git --no-pager diff --name-status origin/main...origin/test
```

Đây là các lệnh kiểm tra, không thay đổi source file. Nếu `test` đã tiến thêm commit, phải làm việc dựa trên baseline thực tế, không reset về SHA cũ. Không đẩy thay đổi đang làm dở lên `main`. Vercel Preview của `test` có thể dùng rewrite trỏ Render Production: không thử thao tác ghi ở đó nếu chưa có môi trường QA cô lập.

#### Nguồn mã và thứ tự triển khai

Bước tiếp theo hiện tại là nhận `WaveHouse-V2-Source.zip` chứa snapshot mã nguồn đã lọc secrets; chưa nhận ZIP tại mốc bàn giao này. Khi có ZIP, đối chiếu SHA và `test` hiện tại; nếu ZIP được export từ `origin/main` thì không giả định nó bao gồm mọi thay đổi local hoặc `test` mới hơn. Xem `backend/prisma/schema.prisma`, migrations, các `package.json`, API/auth/RBAC/scope, services, Web routes/sidebar/Catalog/AI/styles, Mobile auth/role/workflows và tests trước khi viết patch.

Thứ tự triển khai đề xuất trong cùng một đợt: (1) Design System; (2) Sidebar, Catalog, Việt hóa, Cài đặt, AI UI; (3) mô hình role/scope và API nhân sự; (4) đăng ký lịch, phân ca và công bố; (5) đồng bộ báo cáo, kiểm kê, kho/giao nhận và Mobile; (6) migration tương thích và mapping tài khoản, chỉ chuẩn bị ở môi trường phát triển; (7) build và QA tổng thể; (8) triển khai theo quy trình release sau phê duyệt.

### V2.9. Kế hoạch QA và tiêu chí nghiệm thu

Không nâng trạng thái PASS chỉ vì có code hoặc giao diện hiển thị. Đợt QA sau triển khai mã nguồn phải sử dụng môi trường/dữ liệu thử nghiệm được phê duyệt, không ghi vào database Production.

| Nhóm QA | Tiêu chí chính |
|---|---|
| Build | Backend Prisma generate/TypeScript, Web TypeScript/Vite, Mobile typecheck/lint; chạy tests theo scripts hiện có |
| Web UI | Nền trắng, palette đúng, một sidebar, dropdown Catalog, Cài đặt; không tràn trang; tất cả nội dung người dùng tiếng Việt |
| Auth/RBAC | 6 vai trò, 401 khi không xác thực, từ chối đúng khi thiếu quyền; kiểm tra chéo khu vực/cửa hàng và truy cập trực tiếp ID, không tự nâng quyền |
| Đăng ký lịch | Kiểm tra thứ Năm, tuần sau, 0–3 buổi không gửi hợp lệ, 4+ buổi hợp lệ, trùng buổi không được đếm hai lần, lịch nhóm bán hàng/vận hành tách riêng |
| Phân ca | 1/2/3 người hợp lệ; người thứ 4 bị chặn; trùng giờ, sai khu vực, tài khoản không hợp lệ bị chặn; kiểm tra request đồng thời; công bố/nháp và lịch sử sửa |
| Báo cáo và kiểm kê | Scope xem và ghi đúng theo ma trận đã duyệt; kiểm tra các trường hợp xuyên khu vực/cửa hàng và trách nhiệm người thực hiện |
| Hồi quy nghiệp vụ | Catalog, kho, báo cáo bán hàng, giao nhận, Evidence/Camera và các quy tắc cũ tiếp tục hoạt động |
| Mobile | Đăng nhập, HTTPS API, 6 vai trò, lịch rảnh/lịch chính thức, Camera/Evidence, mạng lỗi và thiết bị thật |
| AI | UI responsive; giữ B7 fallback và phân biệt ML; kiểm tra tích hợp thật khi AI Service được cấu hình |
| Migration | Backup có thể phục hồi, mapping tài khoản được duyệt, thử migration trên QA cô lập, kiểm tra dữ liệu trước/sau và kế hoạch rollback |
| Deployment | PR test → main sau QA/phê duyệt; kiểm tra SHA Render/Vercel, smoke test 401/CORS/proxy và đăng nhập/luồng đọc sau deploy |

Ghi `PASS`, `FAIL`, `BLOCKED`, `NOT_RUN`/`NOT VERIFIED` riêng; lưu ngày, môi trường, commit, lệnh và bằng chứng. Các lỗi P0 chưa xử lý không được đánh dấu hoàn thành. Tiếp tục QA lịch sử E.4.11/E.4.12/E.5 khi phù hợp, không xóa lịch sử chỉ vì đã có Production endpoint mới.

### V2.10. An toàn dữ liệu và các việc còn mở

`wavehouse_dev` tuy có hậu tố dev nhưng đang được Backend Production sử dụng. Không coi đây là sandbox. Không chạy `prisma migrate deploy`, `prisma migrate reset`, `prisma db push`, seed, DROP/TRUNCATE hoặc thao tác QA ghi dữ liệu trên Aiven khi chưa xác minh đích, backup/restore, mapping và phê duyệt. Migration V2 cần triển khai riêng với kế hoạch tương thích giữa DB và Backend/Web/Mobile. Không tắt xác minh TLS.

Một số thông tin xác thực database từng xuất hiện trong ảnh/tài liệu trước; chưa có bằng chứng tất cả đã được thay. Cần đổi các credential đã lộ, cập nhật secret store, xác minh kết nối lại và xử lý lịch sử Git nếu từng commit bí mật. Không lưu giá trị thực vào README hay ZIP. Kiểm tra cả secret hard-code trong source, không chỉ tên file. Giữ quyền tối thiểu cho `wavehouse_app`.

Các quyết định còn cần xác nhận trước phát hành: mapping người dùng cũ sang sáu vai trò, phạm vi ghi kiểm kê ngoài điểm được phân công, quyền ghi/phê duyệt của QL tổng/Admin, scope vận hành liên khu vực, người quản lý lịch vận hành, khung giờ ca thực tế và ngoại lệ đăng ký/phân ca. Không tự đoán quyền rộng hơn nếu chưa được duyệt.

### V2.11. Checklist tiếp nối (snapshot ngày 03/12/2026)

- [x] Sửa lỗi Backend startup production và merge PR #5.
- [x] Xác minh Aiven qua local production probe chỉ đọc.
- [x] Xác minh HTTPS Render, CORS và preflight.
- [x] Sửa Vercel Rewrite, merge PR #6, xác minh Production Ready và proxy 401.
- [x] Ghi nhận giao diện quản trị Web truy cập được sau đăng nhập.
- [x] Thống nhất yêu cầu V2: thương hiệu, Việt hóa, sidebar, AI UI, sáu vai trò, scope, đăng ký/phân ca và giới hạn 1–3 người/quầy/ca.
- [ ] Nhận ZIP, xác minh baseline và rà soát mã nguồn.
- [ ] Cập nhật UI Web, Sidebar, Catalog, Cài đặt và Dự báo AI.
- [ ] Thiết kế và triển khai RBAC sáu vai trò, mapping và scope được duyệt.
- [ ] Triển khai đăng ký lịch rảnh, lịch nháp, phân công và công bố.
- [ ] Đồng bộ báo cáo bán hàng, kiểm kê, kho, giao nhận theo quyền.
- [ ] Đồng bộ Mobile, tích hợp HTTPS và kiểm tra trên thiết bị.
- [ ] Chuẩn bị migration; kiểm thử trên database QA riêng; xác minh bảo mật và backup.
- [ ] QA tổng thể V2 và hoàn tất các P0/Evidence cũ còn mở.
- [ ] Xác minh/triển khai AI Service thật nếu thuộc phạm vi release.
- [ ] Merge `test` vào `main` và release V2 sau phê duyệt.

### V2.12. Hướng dẫn cho developer hoặc AI tiếp nhận dự án

1. Đọc phần cập nhật này trước, rồi đọc README cũ và các tài liệu trong `docs/handover/`: `ARCHITECTURE.md`, `BUSINESS_RULES.md`, `DEVELOPMENT_GUIDE.md`, `QA_HANDOVER.md`, `SECURITY_AND_DATABASE.md`, `ROADMAP.md`, `UPDATE_SUMMARY.md`. Nếu các tài liệu cũ mâu thuẫn với yêu cầu V2, ghi nhận khác biệt, đối chiếu source và cập nhật sau khi triển khai.
2. Phân biệt bốn loại thông tin: **đã xác minh bằng log**, **yêu cầu chủ dự án đã chốt**, **đề xuất chưa chốt**, **chưa thực hiện/chưa nghiệm thu**. Không biến yêu cầu tương lai thành báo cáo tính năng đã hoàn thành.
3. Không lặp lại việc sửa Render/Vercel đã PASS nếu không có bằng chứng lỗi mới. Không yêu cầu người dùng gửi lại context đã ghi đầy đủ; chỉ hỏi các quyết định nghiệp vụ thực sự còn mở.
4. Bắt đầu từ mã nguồn ZIP và Git baseline thực tế trên `test`, rà soát cấu trúc rồi cung cấp code/patch áp dụng trực tiếp; không viết script thay thế file theo tên hoặc schema phỏng đoán. Giữ nguyên chức năng ngoài phạm vi.
5. Tổ chức công việc theo đợt hoàn thiện liền mạch rồi QA tổng thể. Mọi thay đổi DB/permission cần kiểm tra an toàn; việc phát triển nhanh không loại bỏ các điều kiện nghiệm thu trước Production.
6. Khi bàn giao tiếp, ghi rõ file đã sửa, commit, API/schema thay đổi, migration/mapping (nếu có), lệnh áp dụng, test đã chạy, kết quả, lỗi còn mở và bước tiếp theo. Không ghi thông tin đăng nhập thật hoặc dữ liệu nhân sự vào tài liệu công khai.

**Điểm tiếp tục ngay sau tài liệu này:** Nhận và kiểm tra `WaveHouse-V2-Source.zip`, xác định chính xác cấu trúc hiện tại, xây dựng bộ code V2 chạy trực tiếp trên nhánh `test`. Chưa có bản triển khai V2 ở thời điểm ghi nhận.


---

# DEVELOPMENT CHECKPOINT & PROJECT HANDOVER
## Cập nhật ngày 06/12/2026 — WaveHouse Management System V2

> **CURRENT PHASE:** Part 5B.1 — PostgreSQL Native Migration QA
>
> **CURRENT TASK:** Giải nén và xác minh PostgreSQL 18.7 Binaries.
>
> **LAST VERIFIED GATE:** Part 5A — OFFLINE_GATE_PASS (23/23).
>
> **NEXT ACTION:** PostgreSQL Preflight → Migration QA → API Integration & RBAC QA.
>
> **TARGET RELEASE:** Android APK — Internal Distribution.
>
> **WORKING BRANCH:** test.
>
> **PRODUCTION DEPLOYMENT V2:** NOT RUN.

Phần cập nhật này là checkpoint phát triển mới nhất,
thay thế những thông tin trạng thái đã lỗi thời trong
các phần README trước đó.

Giữ lại các phần cũ để phục vụ việc tra cứu lịch sử,
đặc tả nghiệp vụ và các quyết định kiến trúc.

Không được hiểu việc hoàn thành phát triển mã nguồn
hoặc Unit Test PASS là toàn bộ hệ thống đã được nghiệm thu.

---

## 1. PROJECT OVERVIEW

### 1.1. Thông tin dự án

| Thuộc tính | Thông tin |
|---|---|
| Project | WaveHouse Management System |
| Business Brand | ĐỘC LẬP CÀ PHÊ |
| Version | V2 Development |
| Project Type | Internal Business Management System |
| Target Users | Nhân viên và quản lý chuỗi cà phê |
| Main Language | Vietnamese |
| Development Environment | Windows |
| Working Directory | D:\code\DoAn\WaveHouseManagement |
| Working Branch | test |
| Production Branch | main |
| Mobile Distribution | Android APK |
| Last Updated | 06/12/2026 |

### 1.2. Mục tiêu dự án

Xây dựng hệ thống quản lý vận hành tập trung cho
chuỗi ĐỘC LẬP CÀ PHÊ, bao gồm:

- Quản lý nguyên vật liệu.
- Quản lý sản phẩm.
- Quản lý công thức pha chế.
- Quản lý kho và kiểm kê.
- Quản lý nhân sự.
- Quản lý khu vực.
- Quản lý quầy bán hàng và cửa hàng.
- Đăng ký lịch rảnh.
- Phân công ca làm việc.
- Công bố và điều chỉnh lịch làm việc.
- Quản lý bán hàng.
- Quản lý kho bếp và giao nhận.
- Camera và hình ảnh minh chứng.
- Báo cáo vận hành.
- AI Forecasting và Inventory Planning.
- Phân quyền truy cập theo vai trò và phạm vi dữ liệu.

---

## 2. TECHNICAL ARCHITECTURE

### 2.1. Technology Stack

| Layer | Technology | Directory |
|---|---|---|
| Web Frontend | React + TypeScript + Vite | web/ |
| Mobile Frontend | React Native + Expo Router | mobile-app/ |
| Backend | Node.js + Express + TypeScript | backend/ |
| ORM | Prisma 7.10.1 tại checkpoint QA | backend/ |
| Production Database | PostgreSQL — Aiven | Cloud |
| QA Database | PostgreSQL Native 18.7 | Local |
| AI Service | Python + FastAPI | ai-service/ |
| Web Hosting | Vercel | Cloud |
| Backend Hosting | Render | Cloud |
| Version Control | Git + GitHub | Repository |
| Mobile Release | Signed Android APK | Internal |

### 2.2. System Architecture

```mermaid
flowchart TD
    W[Web Application - React Vite]
    M[Android Application - React Native Expo]

    W --> V[Vercel Hosting]
    V --> B[Backend API - Render]
    M --> B

    B --> P[Prisma ORM]
    P --> D[(PostgreSQL - Aiven)]

    B -. AI Integration .-> A[AI Service - FastAPI]
```

Web và Mobile sử dụng chung Backend API,
hệ thống tài khoản, phân quyền và database.

Mobile không được kết nối trực tiếp đến PostgreSQL.

### 2.3. Public Endpoints

Repository:

https://github.com/xuanhiepwork/wavehouseManagement

Web Production:

https://wavehouse-web-iota.vercel.app

Backend Production:

https://wavehousemanagement.onrender.com

Mobile Production API dự kiến:

https://wavehousemanagement.onrender.com/api

Cần kiểm tra cơ chế chuẩn hóa API Base URL
trước khi cấu hình Mobile Release để tránh lặp /api.

Các địa chỉ trên là checkpoint triển khai lịch sử.
Cần xác minh lại runtime, commit và trạng thái hosting
trước khi phát hành V2.

---

## 3. DEVELOPMENT DECISIONS

Các quyết định đã thống nhất với chủ dự án:

### 3.1. Git Workflow

- Tiếp tục phát triển trực tiếp trên branch `test`.
- Không tự động tạo branch mới.
- Branch `main` dành cho Production.
- Không merge vào main trước khi hoàn thành QA.
- Không tự động commit hoặc push khi chưa được yêu cầu.
- Không ghi đè hoặc xóa thay đổi đang có trong working tree.
- Không sử dụng git reset --hard để xử lý lỗi thông thường.

### 3.2. Development Workflow

- Không sử dụng Codex trong quy trình hiện tại.
- Ưu tiên PowerShell và công cụ QA tự động.
- Tái sử dụng kiến trúc và mã nguồn hiện có.
- Không viết lại toàn bộ hệ thống nếu không cần thiết.
- Không thay đổi nghiệp vụ ngoài phạm vi được yêu cầu.
- Không báo PASS khi chưa có kết quả kiểm thử thực tế.
- Mọi thay đổi phải có khả năng kiểm tra và rollback.

### 3.3. Database Strategy

- Không sử dụng Docker cho QA local.
- Sử dụng PostgreSQL Native.
- QA sử dụng database thử nghiệm độc lập.
- Chỉ bind database và API QA vào loopback khi phù hợp.
- Không sử dụng dữ liệu nhân viên thực tế trong QA.
- Không chạy migration thử nghiệm trên Aiven Production.
- Không thay đổi cấu hình Production để xử lý lỗi QA local.
- Không vô hiệu hóa TLS hoặc xác minh chứng chỉ Aiven.

Quyết định không dùng Docker áp dụng cho quy trình
phát triển và QA hiện tại; không tự ý thay đổi
cấu hình Docker đã tồn tại trên Render Production.

### 3.4. Mobile Distribution Strategy

Quyết định cuối cùng:

ANDROID APK — INTERNAL DISTRIBUTION.

Không triển khai PWA thay thế Mobile App.

Không phát hành trên Google Play hoặc App Store
trong giai đoạn đầu.

Sử dụng React Native + Expo hiện có để phát triển
ứng dụng Android độc lập.

Mục tiêu:

- Nhân viên tải APK từ nguồn phân phối nội bộ.
- Cài đặt ứng dụng trên điện thoại Android.
- Không cần Expo Go để vận hành bản Release.
- Không phụ thuộc vào Metro Development Server.
- Không cần bật máy tính của Developer.
- Kết nối Backend qua HTTPS.
- Chỉ người có tài khoản hợp lệ mới được đăng nhập.

Lưu ý:

- APK Android không hỗ trợ iPhone.
- Cần quản lý Android package name và signing key.
- Cần kiểm tra chính sách Android Developer Verification
  tại thời điểm phát hành.
- Không mặc định việc phân phối APK ngoài Google Play
  luôn miễn phí hoặc không có yêu cầu xác minh.

---

## 4. BUSINESS REQUIREMENTS — WAVEHOUSE V2

### 4.1. Six Workforce Roles

| Role | Phạm vi nghiệp vụ |
|---|---|
| Nhân viên quầy | Khu vực được phân công, làm việc linh hoạt tại các quầy theo ca |
| Nhân viên cửa hàng | Cửa hàng được phân công |
| Nhân viên vận hành | Kho, bếp, giao nhận và nhiệm vụ vận hành |
| Quản lý khu vực | Nhân sự và điểm bán thuộc khu vực được quản lý |
| Quản lý tổng | Quản lý nghiệp vụ toàn chuỗi |
| Quản trị viên | Quản trị tài khoản, quyền và cấu hình hệ thống |

Quản lý tổng không đồng nghĩa với Quản trị viên.

Không cấp quyền Admin cho Quản lý tổng chỉ vì
vai trò này có phạm vi quản lý toàn chuỗi.

### 4.2. Technical Role Mapping

Sáu vai trò nghiệp vụ được triển khai dựa trên
sự kết hợp giữa UserRole và WorkKind.

| Business Role | UserRole | WorkKind |
|---|---|---|
| Nhân viên quầy | STAFF | SALES |
| Nhân viên cửa hàng | STAFF | STORE |
| Nhân viên vận hành | STAFF | KITCHEN_DELIVERY |
| Quản lý khu vực | BRANCH_MANAGER | SALES |
| Quản lý tổng | BRANCH_MANAGER | GENERAL_MANAGER |
| Quản trị viên | ADMIN | SALES |

Phải đối chiếu Prisma Schema và workforce-policy.ts
trước khi chỉnh sửa mô hình phân quyền.

Không tự ý chuyển sang sáu giá trị UserRole enum
hoặc thay đổi mapping tài khoản hiện có.

### 4.3. Scheduling Business Rules

- Nhân viên đăng ký lịch rảnh cho tuần tiếp theo.
- Thời gian đăng ký theo quy định thứ 5,
  sử dụng múi giờ Việt Nam.
- Đăng ký tối thiểu 4 buổi theo yêu cầu nghiệp vụ.
- Nhân viên quầy được điều phối trong khu vực.
- Nhân viên cửa hàng làm việc theo cửa hàng được gán.
- Nhân viên vận hành có lịch riêng.
- Lịch vận hành bao gồm kho, bếp và giao nhận.
- Mỗi ca đang hoạt động tại quầy có từ 1 đến 3 nhân viên.
- Không tự áp dụng giới hạn 3 người cho cửa hàng.
- Không phân công trùng ca.
- Không phân công ngoài phạm vi được phép.
- Lịch nháp không hiển thị như lịch đã công bố.
- Quản lý có thể công bố lịch hợp lệ.
- Điều chỉnh lịch đã công bố cần kiểm tra điều kiện,
  lý do thay đổi và lưu lịch sử.
- Các nghiệp vụ nhạy cảm phải được kiểm tra tại Backend,
  không chỉ ẩn hoặc hiện nút tại Frontend.

Những quy tắc trên đã có triển khai và các bài test
ở nhiều mức độ, nhưng vẫn cần HTTP Integration QA,
Concurrency QA và Business Workflow QA.

---

## 5. BRAND & DESIGN SYSTEM

### 5.1. Design Direction

Modern Minimalist Business Application.

Ưu tiên:

- Giao diện chuyên nghiệp.
- Đơn giản và dễ thao tác.
- Nhận diện thương hiệu nhất quán.
- Thông tin nghiệp vụ rõ ràng.
- Phù hợp với nhân viên làm việc tại quầy.
- Hạn chế trang trí không cần thiết.

### 5.2. Brand Colors

| Token | HEX | Purpose |
|---|---|---|
| Primary | #5B070D | Burgundy — màu thương hiệu |
| Accent | #D64027 | Điểm nhấn |
| Secondary | #F0DCBC | Màu kem bổ trợ |
| Background | #FFFFFF | Nền chính |

Đảm bảo độ tương phản chữ và các trạng thái
Success, Warning, Error phù hợp.

### 5.3. Web Design

- Việt hóa nội dung dành cho người dùng.
- Sidebar thống nhất theo vai trò.
- Catalog sử dụng menu mở rộng.
- Danh mục bao gồm nguyên liệu, sản phẩm và công thức.
- Có khu vực Cài đặt phù hợp với quyền truy cập.
- AI Forecasting sử dụng nền trắng.
- Không để giao diện tràn ngang không cần thiết.

### 5.4. Mobile Design

Giữ thanh điều hướng chính gồm:

1. Trang chủ.
2. Công việc.
3. Camera.
4. Lịch sử.
5. Tài khoản.

Nội dung hiển thị phụ thuộc vào vai trò,
phạm vi dữ liệu và quyền Backend.

Không loại bỏ Camera chỉ để đơn giản hóa giao diện.

---

## 6. DEVELOPMENT HISTORY

### 6.1. Implementation Parts

| Part | Scope | Status |
|---|---|---|
| Part 1 | Branding, Sidebar, Catalog, Scheduling Foundation | IMPLEMENTED |
| Part 2 | Workforce Roles, Scope, RBAC | IMPLEMENTED |
| Part 3 | Scheduling, Operations Roster, Publication | IMPLEMENTED |
| Part 4 | Schedule Amendment, Audit, Password Management | IMPLEMENTED |
| Repair R1 | Backend Build, Frontend Lint, Unit Test Repair | APPLIED |
| Repair R2 | Backend Unit Tests, Web Test Repair | APPLIED |
| Repair R3 | Remaining Web Test Repair | APPLIED |
| Repair R4 | QA Runner Stability | COMPLETED VIA QA RECOVERY |

IMPLEMENTED không có nghĩa là đã nghiệm thu
toàn bộ nghiệp vụ bằng dữ liệu thực tế.

### 6.2. V2 Database Migrations

Các migration V2 đã bổ sung:

- 20261203090000_workforce_profiles
- 20261203140000_schedule_publication
- 20261203160000_schedule_amendment_audit

Tổng số migration tại baseline QA: 21.

Chưa áp dụng migration V2 lên Aiven Production
trong quy trình QA hiện tại.

### 6.3. Last Verified Git Checkpoint

Baseline:

9715f91 + Parts 1-4 + Repair R1 + R2 + R3.

Git HEAD trong báo cáo ngày 05/12/2026:

031ca322a364f158e4835221eb56d7913a7d982a

Branch:

test

Source snapshot:

448 files.

Baseline checked:

110 source files.

Migration baseline:

21 migrations.

Lưu ý:

Các bản cập nhật có thể tồn tại dưới dạng
uncommitted changes trong working tree.

Git HEAD không đại diện đầy đủ cho tất cả thay đổi
chưa commit.

Phải kiểm tra git status, git diff và baseline thực tế
trước khi sửa hoặc tái sử dụng báo cáo QA.

---

## 7. LAST VERIFIED QA RESULT

### 7.1. Part 5A — Full Automated QA

Ngày xác nhận: 05/12/2026.

Kết quả:

OFFLINE_GATE_PASS.

23/23 hạng mục bắt buộc PASS.

| Test Group | Passed | Total | Status |
|---|---:|---:|---|
| Backend Unit Tests | 105 | 105 | PASS |
| V2 Policy & RBAC Tests | 64 | 64 | PASS |
| Web Tests | 436 | 436 | PASS |
| Mobile Tests | 454 | 454 | PASS |
| Total Test Executions | 1059 | 1059 | PASS |

Tổng trên là số lượt thực thi test được báo cáo
theo các nhóm, không phải số nghiệp vụ độc lập.

### 7.2. Build and Static Validation

| Check | Status |
|---|---|
| Part 4 Baseline | PASS |
| Confirmed TypeScript Fix | PASS |
| Git Diff Check | PASS |
| Source Snapshot | PASS |
| Backend npm ci | PASS |
| Prisma Validate | PASS |
| Backend Build | PASS |
| Backend Unit | PASS |
| Weekly Scheduling Policy | PASS |
| Workforce Policy | PASS |
| Schedule Publication Policy | PASS |
| Schedule Amendment Policy | PASS |
| Scheduling Publication Routes | PASS |
| Schedule Amendment Routes | PASS |
| RBAC Boundary | PASS |
| Web npm ci | PASS |
| Web Build | PASS |
| Web Lint | PASS |
| Web Tests | PASS |
| Mobile npm ci | PASS |
| Mobile TypeScript | PASS |
| Mobile Lint | PASS |
| Mobile Tests | PASS |

### 7.3. Web Test Repair History

| Checkpoint | Passed | Failed |
|---|---:|---:|
| Initial QA | 227 | 209 |
| Repair R1 | 332 | 104 |
| Repair R2 | 435 | 1 |
| Repair R3 | 436 | 0 |
| QA Recovery 05/12 | 436 | 0 |

### 7.4. Verified Report

File:

WaveHouse-V2-QA-Recovery-Report-20261205_170252-4131ee25.zip

Important entries:

- full-report/summary.json
- full-report/BACKEND_UNIT.log
- full-report/WEB_TEST.log
- full-report/MOBILE_TEST.log
- native-report/INITDB.log
- native-report/summary.json
- recovery.json

Full QA summary:

- overall: OFFLINE_GATE_PASS
- completed: true
- fatal: null
- missingRequired: []

Tuy nhiên, Recovery tổng thể chưa PASS
do Part 5B.1 thất bại tại bước initdb.

Không được nhầm lẫn Full QA PASS
với toàn bộ QA Recovery PASS.

---

## 8. CURRENT BLOCKER — POSTGRESQL NATIVE

### 8.1. Previous Failure

Part 5B.1 đã kiểm tra thành công:

- Điều kiện Part 5A.
- Baseline 110 file.
- Baseline 21 migration.
- PostgreSQL executable version 18.7.

Quá trình dừng tại:

STOP: INITDB_FAILED

Error:

initdb: error: file
"C:/Program Files/PostgreSQL/18/share/postgres.bki"
does not exist

PostgreSQL cũ tại:

C:\Program Files\PostgreSQL\18

Thiếu các file:

- share/postgres.bki
- share/postgresql.conf.sample
- share/pg_hba.conf.sample
- share/pg_ident.conf.sample

Nguyên nhân đã xác định là PostgreSQL không tìm thấy
các file hệ thống cần thiết để khởi tạo database.

Đây chưa phải lỗi SQL Migration hoặc Business Logic.

21 migration chưa được thực thi trong lần chạy đó.

### 8.2. Resolution Applied

Đã tải PostgreSQL Binaries ZIP đầy đủ
từ EnterpriseDB.

Version:

PostgreSQL 18.7-2 Windows x64.

Download:

D:\tools\postgresql18\postgresql18.zip

Downloaded size:

371.47 MiB.

Download Status:

PASS.

Không cần tải lại file ZIP.

### 8.3. Current Execution State

Tại checkpoint ngày 06/12/2026:

- ZIP_FOUND=PASS.
- ZIP_SIZE_MB=371.47.
- Expand-Archive đang thực hiện.
- Chưa có thông báo EXTRACT=PASS.
- Chưa có POSTGRES_LAYOUT=PASS.
- Chưa chạy lại Migration QA.
- Chưa chạy lại API Integration QA.

Đây là vị trí phát triển hiện tại.

Không bắt đầu một tiến trình giải nén thứ hai
nếu tiến trình hiện tại vẫn đang hoạt động.

Không chạy Migration QA khi chưa xác minh
cấu trúc PostgreSQL sau giải nén.

---

## 9. IMMEDIATE NEXT ACTION

### 9.1. Verify PostgreSQL Extraction

Expected directory:

D:\tools\postgresql18\pgsql

Expected PostgreSQL binaries:

D:\tools\postgresql18\pgsql\bin

Sau khi quá trình giải nén kết thúc,
chạy PowerShell:

```powershell
& {
    $ErrorActionPreference = "Stop"

    $pg = "D:\tools\postgresql18\pgsql"

    $required = @(
        "bin\postgres.exe",
        "bin\initdb.exe",
        "bin\pg_ctl.exe",
        "bin\psql.exe",
        "share\postgres.bki",
        "share\postgresql.conf.sample",
        "share\pg_hba.conf.sample",
        "share\pg_ident.conf.sample",
        "lib"
    )

    foreach ($file in $required) {
        $path = Join-Path $pg $file

        if (!(Test-Path -LiteralPath $path)) {
            throw "STOP: POSTGRESQL_FILE_MISSING $path"
        }

        Write-Host "FOUND: $file" -ForegroundColor Green
    }

    & "$pg\bin\postgres.exe" --version

    if ($LASTEXITCODE -ne 0) {
        throw "STOP: POSTGRES_VERSION_CHECK_FAILED"
    }

    & "$pg\bin\initdb.exe" --version

    if ($LASTEXITCODE -ne 0) {
        throw "STOP: INITDB_VERSION_CHECK_FAILED"
    }

    Write-Host "POSTGRES_LAYOUT=PASS" -ForegroundColor Green
}
```

Expected:

POSTGRES_LAYOUT=PASS

Nếu đường dẫn pgsql không đúng, kiểm tra
cấu trúc thư mục được giải nén thực tế.

Không tải lại ZIP trước khi xác định nguyên nhân.

### 9.2. Resume Part 5B.1 and Part 5B.2

Required packages in Downloads:

1. WaveHouse-V2-QA-Resume-Part5B1-Part5B2.zip

2. WaveHouse-V2-QA-Recovery-Report-20261205_170252-4131ee25.zip

QA Resume được thiết kế để tiếp tục từ
báo cáo Full QA đã đạt.

Không cần chạy lại Full QA nếu mã nguồn
ứng dụng không thay đổi kể từ báo cáo đó.

Công cụ kiểm tra HEAD, 110 file baseline
và 21 migration, nhưng không phải fingerprint
đầy đủ của toàn bộ working tree.

Nếu có thay đổi mã nguồn nghiệp vụ hoặc test,
phải đánh giá lại phạm vi QA và chạy lại
các bước cần thiết trước khi công nhận PASS.

Execution command:

```powershell
& {
    $ErrorActionPreference = "Stop"

    $repo = "D:\code\DoAn\WaveHouseManagement"
    $downloads = Join-Path $env:USERPROFILE "Downloads"
    $pgBin = "D:\tools\postgresql18\pgsql\bin"

    Set-Location $repo

    if ((git branch --show-current) -ne "test") {
        throw "STOP: EXPECTED_TEST_BRANCH"
    }

    $zip = Join-Path $downloads `
        "WaveHouse-V2-QA-Resume-Part5B1-Part5B2.zip"

    $previous = Join-Path $downloads `
        "WaveHouse-V2-QA-Recovery-Report-20261205_170252-4131ee25.zip"

    foreach ($file in @($zip, $previous)) {
        if (!(Test-Path -LiteralPath $file)) {
            throw "STOP: FILE_NOT_FOUND $file"
        }
    }

    if (!(Test-Path "$pgBin\initdb.exe")) {
        throw "STOP: POSTGRESQL_NOT_READY"
    }

    $destination = Join-Path $env:TEMP (
        "WaveHouse-QA-Resume-" +
        [guid]::NewGuid().ToString("N")
    )

    Expand-Archive `
        -LiteralPath $zip `
        -DestinationPath $destination

    $runner = Join-Path $destination `
        "Run-QA-Resume.ps1"

    if (!(Test-Path -LiteralPath $runner)) {
        throw "STOP: RUNNER_NOT_FOUND"
    }

    powershell.exe -NoProfile `
        -ExecutionPolicy RemoteSigned `
        -File $runner `
        -Repository $repo `
        -PostgresBin $pgBin `
        -PreviousReport $previous

    $qaExit = $LASTEXITCODE

    Write-Host "`nQA_EXIT=$qaExit"

    $report = Get-ChildItem $downloads `
        -Filter "WaveHouse-V2-QA-Resume-Report-*.zip" |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1

    if ($report) {
        Write-Host "REPORT=$($report.FullName)"

        explorer.exe "/select,`"$($report.FullName)`""
    }
}
```

### 9.3. Expected QA Gates

Part 5A:

OFFLINE_GATE_PASS

Part 5B.1:

SQL_MIGRATION_SMOKE_PASS

Part 5B.2:

HTTP_INTEGRATION_SMOKE_PASS

QA Resume tổng thể:

QA_RECOVERY=PASS

Process:

QA_EXIT=0

Đây là kết quả mong đợi, chưa phải kết quả thực tế
tại checkpoint ngày 06/12/2026.

### 9.4. Report Output

Expected ZIP:

WaveHouse-V2-QA-Resume-Report-*.zip

Expected Raw Report Directory:

Downloads/WaveHouse-V2-QA-Resume-*

Important report files:

- recovery.json
- full-report/summary.json
- native-report/summary.json
- api-report/summary.json
- PART5B1.console.log
- PART5B2.console.log

Chỉ gửi báo cáo sau khi kiểm tra
không chứa credentials hoặc dữ liệu nhạy cảm.

Nếu Part 5B.1 FAIL, không chạy Part 5B.2.

Nếu Part 5B.2 FAIL, không chuyển sang nghiệm thu V2.

Không sửa summary.json để biến FAIL thành PASS.

---

## 10. MOBILE DEVELOPMENT CHECKPOINT

### 10.1. Current Environment

| Component | Status |
|---|---|
| Git Branch | test |
| Node.js | v24.12.0 |
| Expo package | FOUND |
| Expo CLI | FOUND |
| Mobile node_modules | PRESENT |
| Android ADB | AVAILABLE |
| Android Device | NOT CONNECTED |
| Metro Server | NOT RUNNING tại lần kiểm tra |
| Android APK | NOT BUILT |
| Mobile UI/UX Review | PENDING |

### 10.2. Current Mobile Issues

Issue 1:

CommandError: Specify at most one of:
--offline, --host, --tunnel, --lan, --localhost

Cause:

Câu lệnh trước đó sử dụng đồng thời
--offline và --localhost.

Issue 2:

adb.exe: no devices/emulators found

Cause:

ADB chưa phát hiện thiết bị hoặc Android Emulator
đang hoạt động.

Issue 3:

ERR_CONNECTION_REFUSED (-102)

URL:

http://localhost:8081/

Cause:

Tại thời điểm kiểm tra, Metro Server
chưa phục vụ request tại địa chỉ này.

Lỗi localhost:8081 trong VS Code không phải
lỗi PostgreSQL hoặc Migration.

Metro hoạt động cũng không đồng nghĩa
toàn bộ ứng dụng Web hoặc Mobile đã PASS.

### 10.3. Start Android Emulator

Kiểm tra AVD hiện có:

```powershell
emulator -list-avds
```

Tên AVD đã sử dụng trước đây:

WaveHouse_Pixel4a_API36

Nếu AVD này còn tồn tại:

```powershell
emulator -avd WaveHouse_Pixel4a_API36
```

Sử dụng đúng tên AVD thực tế
nếu danh sách đã thay đổi.

Kiểm tra thiết bị:

```powershell
adb devices
```

Expected:

emulator-5554    device

Device ID có thể khác.

### 10.4. Start Expo Development Server

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"

$env:EXPO_OFFLINE = "1"
$env:EXPO_NO_TELEMETRY = "1"

& ".\node_modules\.bin\expo.cmd" start --localhost --port 8081
```

Không sử dụng đồng thời nhiều host-mode flags.

Nếu CLI hiện tại vẫn báo xung đột,
kiểm tra expo start --help và chỉ chọn
một chế độ phù hợp.

Không sử dụng Expo Tunnel khi muốn phát triển
offline hoặc tiết kiệm dữ liệu mạng.

### 10.5. Open Mobile UI Preview

Sau khi Metro và Emulator hoạt động:

```powershell
adb reverse tcp:8081 tcp:8081

adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081/--/doclap-preview"
```

Preview route:

/doclap-preview

Source location tại source snapshot:

mobile-app/src/app/doclap-preview.tsx

Preview phục vụ phát triển giao diện.
Không sử dụng preview làm bằng chứng
nghiệm thu nghiệp vụ Production.

Cần kiểm tra và bảo vệ hoặc loại trừ
các development-only route trước khi build Release.

### 10.6. Resource Management

- Không cần mở Emulator khi đang chạy Database QA.
- Ưu tiên chạy tuần tự để tiết kiệm RAM.
- Không cài lại dependencies nếu chưa cần thiết.
- Tận dụng npm cache hiện có.
- Tránh tải thư viện khi sử dụng mạng di động.
- Không tự ý tắt toàn bộ tiến trình node.exe
  hoặc postgres.exe trên Windows.

---

## 11. MASTER DEVELOPMENT ROADMAP

Status definitions:

- IMPLEMENTED: Mã nguồn đã được triển khai.
- PASS: Có báo cáo hoặc bằng chứng kiểm thử đạt.
- IN PROGRESS: Đang thực hiện.
- BLOCKED: Chưa đủ điều kiện thực hiện.
- PENDING: Chưa thực hiện.
- NOT VERIFIED: Chưa có đủ bằng chứng xác nhận.

| Phase | Work Item | Status |
|---|---|---|
| Part 1 | Branding & UI Foundation | IMPLEMENTED |
| Part 2 | Workforce & RBAC | IMPLEMENTED |
| Part 3 | Scheduling & Publication | IMPLEMENTED |
| Part 4 | Business Enhancement & Audit | IMPLEMENTED |
| Repair R1-R3 | Source and Test Repair | PASS |
| Repair R4 | QA Runner Recovery | PASS |
| Part 5A | Full Automated QA | PASS |
| Part 5B.1 | Native PostgreSQL Migration QA | IN PROGRESS |
| Part 5B.2 | API Integration & RBAC QA | BLOCKED |
| Part 5B.3 | Business Workflow QA | PENDING |
| Part 5C | V2 Acceptance | PENDING |
| Part 6 | Mobile UI/UX Development | PENDING / Preliminary Review |
| Part 7 | Android Device QA | PENDING |
| Part 8 | Production Deployment | PENDING |
| Part 9 | Android APK Release | PENDING |

### Development Flow

```mermaid
flowchart TD
    A[Parts 1-4: V2 Development]
    B[Repair R1-R4]
    C[Part 5A: Full QA PASS]
    D[PostgreSQL Extraction and Preflight]
    E[Part 5B.1: Migration QA]
    F[Part 5B.2: API and RBAC QA]
    G[Part 5B.3: Business Workflow QA]
    H[Part 5C: V2 Acceptance]
    I[Part 6: Mobile UI UX]
    J[Part 7: Android Device QA]
    K[Part 8: Production Deployment]
    L[Part 9: APK Release]

    A --> B --> C --> D --> E --> F --> G --> H
    H --> I --> J --> K --> L

    classDef done fill:#dcfce7,color:#14532d
    classDef current fill:#fef3c7,color:#92400e
    classDef pending fill:#f3f4f6,color:#374151

    class A,B,C done
    class D,E current
    class F,G,H,I,J,K,L pending
```

Mobile UI/UX có thể được chuẩn bị song song
nếu không ảnh hưởng đến QA đang thực hiện.

Khi thay đổi mã nguồn sau checkpoint QA,
phải chạy lại các bài test bị ảnh hưởng.

---

## 12. PART 5B.1 — MIGRATION QA

### Objective

Xác minh migration V2 trên PostgreSQL Native
trước khi áp dụng lên Production.

### Scope

- Khởi tạo PostgreSQL cluster thử nghiệm.
- Kiểm tra database identity.
- Áp dụng 21 SQL migrations.
- Bảo toàn dữ liệu mẫu legacy.
- Kiểm tra workforce profiles.
- Kiểm tra scheduling tables.
- Kiểm tra schedule publication.
- Kiểm tra amendment audit.
- Kiểm tra database constraints.
- Kiểm tra database grants trong phạm vi QA.
- Dọn dẹp cluster thử nghiệm.

### Acceptance Criteria

- Không có migration SQL thất bại.
- Dữ liệu mẫu được bảo toàn.
- Các ràng buộc bắt buộc hoạt động.
- Không kết nối Aiven Production.
- Cleanup thành công.
- Report overall = SQL_MIGRATION_SMOKE_PASS.

Lưu ý:

SQL Migration Smoke PASS không thay thế việc
xác minh Prisma migration history, migration status,
schema drift và quyền database Production.

---

## 13. PART 5B.2 — API INTEGRATION & RBAC QA

### Objective

Kiểm thử Backend qua HTTP thật,
kết hợp Express, Prisma và PostgreSQL.

### Planned Verification

Authentication:

- Đăng nhập đủ sáu vai trò.
- Từ chối thông tin đăng nhập không hợp lệ.
- Kiểm tra token và phiên xác thực.
- Kiểm tra đổi mật khẩu.
- Kiểm tra thu hồi phiên trong phạm vi hỗ trợ.

Authorization:

- Chặn truy cập ngoài khu vực.
- Chặn truy cập ngoài cửa hàng.
- Chặn truy cập trái phép bằng ID trực tiếp.
- Kiểm tra quyền Quản lý tổng.
- Kiểm tra ranh giới quyền Admin.
- Kiểm tra phạm vi báo cáo và kiểm kê.

Scheduling:

- Kiểm tra đăng ký lịch rảnh.
- Kiểm tra thời hạn đăng ký.
- Kiểm tra giới hạn 1-3 nhân viên tại quầy.
- Kiểm tra phân công đồng thời.
- Kiểm tra trùng ca.
- Kiểm tra lưu lịch nháp.
- Kiểm tra công bố lịch.
- Kiểm tra điều chỉnh lịch.
- Kiểm tra audit history.
- Kiểm tra lịch vận hành riêng.

### Acceptance Criteria

Report overall:

HTTP_INTEGRATION_SMOKE_PASS

Concurrency QA:

PASS

Cleanup:

PASS

Lưu ý:

Bộ API Smoke hiện tại không thay thế
toàn bộ Business Workflow QA hoặc việc xác minh
luồng khởi động Backend Production.

Một số quyền thử nghiệm có thể khác quyền
của database role trên Aiven.

---

## 14. PART 5B.3 — BUSINESS WORKFLOW QA

Thực hiện sau khi Part 5B.1 và Part 5B.2 PASS.

### Test Scenarios

| ID | Workflow |
|---|---|
| WF-01 | Tạo và phân quyền tài khoản |
| WF-02 | Quản lý khu vực, quầy và cửa hàng |
| WF-03 | Đăng ký lịch rảnh |
| WF-04 | Quản lý phân công nhân sự |
| WF-05 | Công bố lịch và nhân viên xem lịch |
| WF-06 | Điều chỉnh lịch đã công bố |
| WF-07 | Quản lý nguyên vật liệu |
| WF-08 | Quản lý sản phẩm và công thức |
| WF-09 | Nhập kho và xuất kho |
| WF-10 | Kiểm kê và đối chiếu tồn kho |
| WF-11 | Quản lý bán hàng theo ca |
| WF-12 | Kho bếp và giao nhận |
| WF-13 | Camera và Evidence |
| WF-14 | Báo cáo và phạm vi dữ liệu |
| WF-15 | AI Forecasting và fallback |
| WF-16 | Đồng bộ dữ liệu Web và Mobile |
| WF-17 | Loading, Empty, Error và Retry |
| WF-18 | Bảo mật tài khoản và dữ liệu |

Đây là phạm vi kiểm thử dự kiến.

Cần đối chiếu các chức năng đã triển khai,
API contract và quy trình nghiệp vụ thực tế
để xây dựng test case đầy đủ.

Không tạo chức năng mới ngoài yêu cầu
chỉ để phù hợp với test plan.

---

## 15. PART 5C — V2 ACCEPTANCE

Điều kiện nghiệm thu:

- Part 5A PASS hoặc có báo cáo cập nhật tương đương.
- Part 5B.1 PASS.
- Part 5B.2 PASS.
- Part 5B.3 đạt tiêu chí nghiệp vụ.
- Không còn lỗi P0 hoặc P1 chặn phát hành.
- Kiểm tra đủ sáu vai trò.
- Kiểm tra phạm vi dữ liệu tại Backend.
- Kiểm tra dữ liệu Web và Mobile nhất quán.
- Có danh sách known issues và deferred work.
- Có báo cáo QA và bằng chứng tương ứng.

Không công nhận hệ thống đã hoàn thiện
chỉ dựa trên tỷ lệ Unit Test PASS.

---

## 16. PART 6 — MOBILE UI/UX DEVELOPMENT

### Objective

Hoàn thiện ứng dụng Android dành cho nhân viên,
tận dụng React Native + Expo hiện có.

### Roadmap

| ID | Task | Status |
|---|---|---|
| 6.1 | Audit giao diện hiện tại | PRELIMINARY |
| 6.2 | Chuẩn hóa Design System | PENDING |
| 6.3 | Hoàn thiện Login Screen | PENDING |
| 6.4 | Dashboard theo sáu vai trò | PENDING |
| 6.5 | Bottom Navigation | PENDING |
| 6.6 | Scheduling và Work Screens | PENDING |
| 6.7 | Inventory và Sales Screens | PENDING |
| 6.8 | Camera và Evidence | PENDING |
| 6.9 | History và Account | PENDING |
| 6.10 | Loading, Empty, Error States | PENDING |
| 6.11 | Responsive và Accessibility | PENDING |
| 6.12 | Mobile Regression Testing | PENDING |

Trước khi thiết kế lại:

- Đọc Mobile README và source code hiện tại.
- Kiểm tra Design System hiện có.
- Kiểm tra các reusable components.
- Chụp giao diện thực tế trên Emulator.
- Xác định vấn đề UI/UX cụ thể.
- Không viết lại toàn bộ ứng dụng.

---

## 17. PART 7 — ANDROID DEVICE QA

### Scope

- Android Emulator.
- Điện thoại Android thực tế.
- Nhiều kích thước màn hình.
- Navigation.
- Authentication.
- Camera permission.
- Location permission nếu nghiệp vụ yêu cầu.
- Evidence upload.
- Network timeout.
- Loading và retry.
- Session expiration.
- API error handling.
- Background và foreground behavior.
- Bộ nhớ và hiệu năng.
- Giao diện tiếng Việt.
- Accessibility và kích thước vùng chạm.

Không coi Expo Go chạy thành công
là bản Android Release đã được nghiệm thu.

---

## 18. PART 8 — PRODUCTION DEPLOYMENT

Chỉ triển khai sau khi đạt các QA Gate bắt buộc.

### Deployment Checklist

- [ ] Xác minh working tree và Git diff.
- [ ] Review toàn bộ thay đổi V2.
- [ ] Hoàn thành QA Regression cuối cùng.
- [ ] Xác minh commit Production hiện tại.
- [ ] Backup database Aiven.
- [ ] Xác minh khả năng restore.
- [ ] Kiểm tra Prisma migration history.
- [ ] Kiểm tra schema drift.
- [ ] Kiểm tra database role và quyền migration.
- [ ] Xác minh tương thích phiên bản PostgreSQL.
- [ ] Chuẩn bị kế hoạch migration Production.
- [ ] Chuẩn bị rollback plan.
- [ ] Nhận phê duyệt trước khi thay đổi Production.
- [ ] Commit và push branch test theo quy trình.
- [ ] Merge test vào main khi được phê duyệt.
- [ ] Triển khai migration theo thứ tự đã xác minh.
- [ ] Xác minh Backend Render.
- [ ] Xác minh Web Vercel.
- [ ] Kiểm tra API HTTPS.
- [ ] Kiểm tra CORS và Vercel Rewrite.
- [ ] Kiểm tra phân quyền Production.
- [ ] Thực hiện Post-deployment Smoke Test.

Không sử dụng Prisma migrate reset hoặc db push
để sửa Production một cách tùy tiện.

Không thực hiện migration nếu chưa có backup,
quyền thích hợp và kế hoạch khôi phục.

---

## 19. PART 9 — ANDROID APK RELEASE

### Distribution Model

Internal Android APK Distribution.

### Roadmap

| ID | Work Item | Status |
|---|---|---|
| 9.1 | Application Name | PENDING |
| 9.2 | App Icon | PENDING |
| 9.3 | Splash Screen | PENDING |
| 9.4 | Android Package Name | PENDING |
| 9.5 | Version Name and Version Code | PENDING |
| 9.6 | Android Signing Configuration | PENDING |
| 9.7 | Production API Configuration | PENDING |
| 9.8 | Android Release Build | PENDING |
| 9.9 | Signed APK Export | PENDING |
| 9.10 | APK Installation Testing | PENDING |
| 9.11 | Security and Permission Review | PENDING |
| 9.12 | Internal Download Page | PENDING |
| 9.13 | Download QR Code | PENDING |
| 9.14 | Employee Distribution | PENDING |
| 9.15 | Update and Version Management | PENDING |

### Expected Artifact

DocLapCoffee-v2.0.0.apk

Tên và phiên bản trên là dự kiến,
chưa phải artifact đã được build.

### Release Requirements

- APK có chữ ký hợp lệ.
- Package name ổn định qua các phiên bản.
- Version code tăng theo phiên bản.
- Không sử dụng Debug Build để phát hành chính thức.
- Không chứa credentials hoặc database connection URL.
- Không phụ thuộc Metro.
- Không yêu cầu Expo Go.
- Kết nối Backend Production qua HTTPS.
- Development-only routes được kiểm soát.
- Có cơ chế cập nhật và quản lý phiên bản.
- Signing key được lưu giữ an toàn.
- Tuân thủ yêu cầu phân phối Android hiện hành.

---

## 20. SECURITY & DATA PROTECTION

### Mandatory Rules

- Không commit file .env.
- Không commit mật khẩu database.
- Không commit JWT Secret.
- Không commit API token.
- Không commit Android signing key.
- Không commit dữ liệu nhân sự thực tế.
- Không commit thông tin đăng nhập tài khoản.
- Không hiển thị secret trong Terminal logs.
- Không đưa secret vào README.
- Không upload secret trong QA reports.
- Không cấp quyền database vượt mức cần thiết.
- Không bỏ qua xác minh TLS.
- Không bỏ qua Backend authorization checks.
- Không vô hiệu hóa test chỉ để đạt PASS.
- Không sửa báo cáo kiểm thử để tạo kết quả giả.

Biến EXPO_PUBLIC_* có thể xuất hiện trong
bundle ứng dụng, vì vậy không được chứa bí mật.

Chỉ sử dụng EXPO_PUBLIC_API_BASE_URL
cho địa chỉ API được phép công khai.

---

## 21. KNOWN ISSUES & OPEN ITEMS

| ID | Issue | Status |
|---|---|---|
| KI-01 | PostgreSQL cũ thiếu share files | IDENTIFIED |
| KI-02 | PostgreSQL ZIP mới đang giải nén | IN PROGRESS |
| KI-03 | Migration SQL chưa thực hiện thành công | BLOCKED |
| KI-04 | API Integration chưa được nghiệm thu | BLOCKED |
| KI-05 | Business Workflow QA chưa chạy | PENDING |
| KI-06 | Metro localhost:8081 chưa hoạt động | OPEN |
| KI-07 | ADB chưa có thiết bị | OPEN |
| KI-08 | Mobile UI/UX chưa đánh giá trực quan đầy đủ | PENDING |
| KI-09 | App Name, Icon, Splash cần hoàn thiện | PENDING |
| KI-10 | Android APK chưa được build | PENDING |
| KI-11 | Production V2 Migration chưa chạy | PENDING |
| KI-12 | Web JS bundle lớn hơn 500 kB | NON-BLOCKING |
| KI-13 | AI Production Integration chưa xác minh đầy đủ | NOT VERIFIED |
| KI-14 | Camera và Evidence End-to-End QA | NOT VERIFIED |
| KI-15 | Prisma Migration History và Production Drift | NOT VERIFIED |

Các nội dung chưa hoàn thiện cần tiếp tục đối chiếu:

- Mobile Change Password UI.
- Phạm vi quyền của các API nghiệp vụ cũ.
- Tính nhất quán của Việt hóa.
- Lịch sử điều chỉnh ca và giao diện audit.
- Giới hạn điều chỉnh lịch trong ngày.
- Luồng khởi động Backend Production.
- Quyền database runtime so với quyền QA.
- AI Forecasting và fallback B7.
- Camera và Evidence trên thiết bị thật.

Không coi các nội dung trên là lỗi đã xác nhận
nếu chưa có kết quả kiểm thử tương ứng.

---

## 22. HANDOVER INSTRUCTIONS FOR DEVELOPERS AND AI

Khi tiếp nhận repository này:

### Step 1 — Read Documentation

Đọc theo thứ tự:

1. Root README.md.
2. Development Checkpoint mới nhất.
3. backend/README.md.
4. web/README.md.
5. mobile-app/README.md.
6. ai-service/README.md.
7. Prisma Schema và Migration History.
8. QA reports mới nhất.
9. Các tài liệu nghiệp vụ liên quan.

### Step 2 — Verify Current Environment

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement"

git branch --show-current

git rev-parse HEAD

git status --short

git diff --stat

git diff --check

node --version

npm --version
```

Không in nội dung file môi trường hoặc secret.

### Step 3 — Determine Current Phase

Đọc checkpoint mới nhất và đối chiếu
báo cáo QA thực tế.

Không mặc định rằng mọi công việc ghi
trong roadmap đã được thực hiện.

Nếu checkpoint này chưa được cập nhật:

CURRENT_PHASE = PART5B1

CURRENT_TASK = POSTGRESQL_NATIVE_PREFLIGHT

LAST_VERIFIED_GATE = OFFLINE_GATE_PASS

NEXT_GATE = SQL_MIGRATION_SMOKE_PASS

NEXT_AFTER_GATE = HTTP_INTEGRATION_SMOKE_PASS

### Step 4 — Continue From Existing State

- Không bắt đầu lại dự án từ đầu.
- Không áp dụng lại Parts 1-4 nếu đã tồn tại.
- Không áp dụng lại Repair R1-R3 một cách tùy tiện.
- Không chạy lại Full QA nếu báo cáo còn phù hợp
  và mã nguồn không thay đổi.
- Không bỏ qua QA Gate bắt buộc.
- Không tạo Migration mới nếu chưa có yêu cầu.
- Không thay đổi kiến trúc APK sang PWA.
- Không sử dụng Docker cho Native QA.
- Không tự động triển khai Production.
- Không giả định có quyền truy cập máy tính của người dùng.

### Step 5 — Implementation Discipline

Mỗi đợt triển khai cần thực hiện:

1. Xác định mục tiêu.
2. Kiểm tra mã nguồn và trạng thái hiện tại.
3. Xác định file cần thay đổi.
4. Xác định phạm vi ảnh hưởng.
5. Thực hiện thay đổi có kiểm soát.
6. Kiểm tra build và lint.
7. Chạy test phù hợp.
8. Xuất báo cáo thực tế.
9. Cập nhật README checkpoint.
10. Xác định bước tiếp theo.

Nếu môi trường không hỗ trợ việc chạy test,
phải ghi rõ NOT RUN hoặc NOT VERIFIED.

Không tuyên bố đã sửa file, đã chạy build
hoặc đã kiểm thử nếu thực tế chưa thực hiện.

---

## 23. CHECKPOINT UPDATE TEMPLATE

Sử dụng mẫu sau để cập nhật README
sau mỗi giai đoạn triển khai.

### Development Checkpoint — YYYY-MM-DD

**Current Phase:**

**Current Task:**

**Git Branch:**

**Git HEAD:**

**Working Tree State:**

**Completed Work:**

- 

**Modified Files:**

- 

**Verified Test Results:**

| Test | Result | Evidence |
|---|---|---|
| | | |

**Remaining Issues:**

- 

**Blockers:**

- 

**Latest Report:**

**Next Action:**

**Next QA Gate:**

**Production Impact:**

**Decisions Requiring Approval:**

---

## 24. CURRENT RESUME CHECKLIST

- [x] Implement Parts 1-4.
- [x] Apply Repair R1.
- [x] Apply Repair R2.
- [x] Apply Repair R3.
- [x] Complete QA Recovery.
- [x] Part 5A — 23/23 PASS.
- [x] Identify PostgreSQL missing share files.
- [x] Download PostgreSQL 18.7 Binaries ZIP.
- [ ] Complete PostgreSQL ZIP extraction.
- [ ] Confirm POSTGRES_LAYOUT=PASS.
- [ ] Execute QA Resume.
- [ ] Part 5B.1 — SQL_MIGRATION_SMOKE_PASS.
- [ ] Part 5B.2 — HTTP_INTEGRATION_SMOKE_PASS.
- [ ] Part 5B.3 — Business Workflow QA.
- [ ] Part 5C — V2 Acceptance.
- [ ] Part 6 — Mobile UI/UX Development.
- [ ] Part 7 — Android Device QA.
- [ ] Part 8 — Production Deployment.
- [ ] Part 9 — Signed APK Build.
- [ ] Internal APK Distribution.

---

## 25. FINAL PROJECT STATUS

Last Updated:

06/12/2026

Current Phase:

PART 5B.1 — POSTGRESQL NATIVE MIGRATION QA

Current Position:

PostgreSQL 18.7 Binaries ZIP đã tải hoàn tất.
Đang giải nén vào D:\tools\postgresql18.

Next Action:

Verify PostgreSQL layout.

Next Execution:

Run-QA-Resume.ps1.

Last Verified QA:

Part 5A — OFFLINE_GATE_PASS.

Final Target:

Production-ready WaveHouse V2,
Web Administration và Android APK nội bộ
dành cho nhân viên ĐỘC LẬP CÀ PHÊ.

PROJECT STATUS: IN DEVELOPMENT / QA.

PRODUCTION RELEASE V2: NOT APPROVED.

---

## Development Checkpoint — 06/12/2026, 15:11 ICT

### Completed

- PostgreSQL 18.7 ZIP extraction: PASS.
- PostgreSQL layout verification: PASS.
- PostgreSQL INITDB: PASS.
- Temporary QA cluster cleanup: PASS.
- Part 5A: OFFLINE_GATE_PASS (reused).
- Expo Metro Server: RUNNING.
- Mobile Login UI via Expo Web: rendered.

### Current Blockers

- Native PostgreSQL startup: ETIMEDOUT.
- Part 5B.1: FAIL before SQL migration.
- Part 5B.2: BLOCKED.
- Mobile backend connection: NOT VERIFIED.
- Android emulator executable: not found in PATH.

### Current PostgreSQL Binary Directory

D:\tools\postgresql18\pgsql\bin

### Latest QA Report

WaveHouse-V2-QA-Resume-Report-20261206_150605-57a8ffc3.zip

### Next Action

1. Inspect postgres-native.log.
2. Apply QA tooling workaround:
   WaveHouse-V2-QA-Resume-PGCTL-Fix.zip.
3. Resume Part 5B.1 and Part 5B.2.
4. Locate Android Emulator executable.
5. Review /doclap-preview.
6. Continue Mobile UI/UX development.

### Constraints

- No application source changes in PGCTL Fix.
- Windows runtime verification still pending.
- No Docker.
- No PWA.
- Android APK internal distribution.
- Continue on branch test.
- Do not access Aiven Production.


## Development Checkpoint — 06/12/2026, 16:54 ICT

### Completed

- Part 5A: OFFLINE_GATE_PASS (23/23, reused).
- PostgreSQL Native 18.7 setup: PASS.
- PGCTL startup fix: PASS.
- Part 5B.1: SQL_MIGRATION_SMOKE_PASS.
- All 21 SQL migrations: PASS.
- Legacy fixture preservation: PASS.
- Database constraints and migration grants: PASS.
- Backend build: PASS.
- Temporary database and snapshot cleanup: PASS.
- Mobile Expo Web preview: rendered.

### Current Phase

PART 5B.2 — API Integration & RBAC QA.

### Current Blocker

STOP: HTTP_QA_FAILED

Detailed failure requires inspection of:

- api-report/HTTP_QA.log
- api-report/http-results.json
- api-report/summary.json

### Latest QA Report

WaveHouse-V2-QA-Resume-Report-20261206_165122-9c71db07.zip

### Android Environment

SDK:
C:\Users\ADMIN\AppData\Local\Android\Sdk

AVD storage:
D:\Android\avd

Existing system images:

- API 35 Google Play Store x86_64.
- API 36 Google APIs PS16K x86_64.

Existing WaveHouse_API36 AVD references
a missing Google Play Store API 36 image.

Next action:
Create WaveHouse_QA_API35 using the installed image.

### Next Development Actions

1. Diagnose and repair Part 5B.2 HTTP QA.
2. Re-run affected tests.
3. Complete Part 5B.3 Business Workflow QA.
4. Complete Part 5C V2 Acceptance.
5. Restore Android Emulator environment.
6. Continue Mobile UI/UX.
7. Complete Android Device QA.
8. Deploy Production after approval.
9. Build and distribute signed Android APK.

### Constraints

- Continue on branch test.
- No Docker.
- No PWA.
- No Codex.
- No Production database changes during QA.
- Preserve verified QA evidence.
- Revalidate affected tests after source changes.
- Do not fabricate PASS results.

PRODUCTION RELEASE V2: NOT APPROVED.

---

<!-- WAVEHOUSE-CHECKPOINT-20261206-COMPLETION-B -->

## Development Checkpoint — 06/12/2026, 18:52 ICT — Completion B

> **Workflow:** CODE FIRST — CONSOLIDATED QA AFTER FEATURE FREEZE.  
> **Branch:** `test` (không tự tạo branch, commit, push hoặc merge).  
> **Next phase after Batch B:** Completion C — rà soát và hoàn thiện tích hợp còn thiếu, sau đó Feature Freeze.  
> **Release target:** Android APK ký hợp lệ, phân phối nội bộ; không PWA, không Docker, không Codex.  
> **Production V2:** NOT APPROVED / NOT DEPLOYED.

Checkpoint này cập nhật trạng thái mới hơn so với các mục trước. Phân biệt mã đã viết, mã đã áp dụng và kết quả kiểm thử thực tế. Chỉ coi Batch B đã áp dụng khi installer trả `COMPLETION_B_APPLY=PASS` hoặc `ALREADY_APPLIED`; nội dung tài liệu không tự chứng minh kết quả QA.

### 1. Mốc đã xác nhận trước các đợt Completion

| Hạng mục | Kết quả lịch sử |
|---|---|
| Part 1–4 và R1–R3 | Đã triển khai |
| Full QA 05/12/2026 | `OFFLINE_GATE_PASS`, 23/23; Backend 105/105; V2 policy/RBAC 64/64; Web 436/436; Mobile 454/454 (1.059 lượt test) |
| PostgreSQL Native 18.7 | Đã giải nén, xác minh, khởi động thành công tại `D:\tools\postgresql18\pgsql\bin` |
| Part 5B.1 06/12/2026 | `SQL_MIGRATION_SMOKE_PASS`, 21/21 migrations; legacy fixture, constraints, grants và cleanup PASS |
| Part 5B.2 06/12/2026 | 17 nhóm HTTP PASS; `SALES_READ_SCOPE_AND_DIRECT_ID` FAIL `P2003`; nhóm đổi mật khẩu chưa chạy tới |
| Đăng ký lịch hợp lệ thứ Năm | Chưa chạy case positive vì ngày kiểm thử không phải thứ Năm |
| Production startup, ACL thực tế, Prisma migration history, browser/device QA | NOT VERIFIED |

Bằng chứng: `WaveHouse-V2-QA-Resume-Report-20261206_165122-9c71db07.zip` (full-report, native-report, api-report). Báo cáo Full QA gốc: `WaveHouse-V2-QA-Recovery-Report-20261205_170252-4131ee25.zip`. HEAD trong báo cáo lịch sử: `031ca322a364f158e4835221eb56d7913a7d982a`. HEAD không bao gồm working-tree changes. Không tái sử dụng báo cáo lịch sử để chứng nhận bản Completion.

### 2. Completion A — người dùng báo đã áp dụng

- Dashboard Mobile gọn hơn, giữ năm tab và Camera; Preview mở rộng từ ba lên sáu vai trò.
- Thêm đổi mật khẩu Mobile qua API hiện hữu, lập/điều chỉnh lịch vận hành và thay người ca bán hàng; thêm test chưa chạy.
- Sửa fixture QA báo cáo bán hàng: tạo report và revision trong một transaction; không nới lỏng constraint. Chưa xác nhận HTTP QA lại.
- Dự thảo app name, icon, `vn.doclapcoffee.wavehouse`, version 2.0.0, EAS internal APK; chưa tạo signing key, chưa build APK.
- Package: `WaveHouse-V2-Completion-Batch-A.zip`. Người dùng báo hoàn tất áp dụng; cần đối chiếu hash khi tiếp nhận source. Build/lint/tests của A chưa chạy.

### 3. Completion B — kho bếp Mobile và tổng quan quản lý

Package: `WaveHouse-V2-Completion-Batch-B.zip`.

- Thêm `/field/kitchen`: danh sách kho hoạt động được máy chủ cấp quyền, tồn kho, biến động, phiếu nhập và mẻ pha chế.
- Tạo phiếu nhập nháp với nguyên liệu, số lượng, đơn giá, nhà cung cấp; tạo mẻ pha chế nháp với đầu vào/đầu ra. Dùng API `/api/kitchen/...` hiện có, không thêm endpoint hoặc migration.
- Ghi sổ có bước xác nhận riêng; không tự động retry thao tác ghi. Nếu lỗi, khóa thao tác trong màn hình và yêu cầu đối chiếu dữ liệu trước khi mở khóa. Backend vẫn xác minh quyền, trạng thái, số lượng và transaction.
- Kiểm tra số lượng dương, giới hạn chữ số thập phân, đơn giá không âm, nguyên liệu tính theo cái, trùng SKU và đầu vào/đầu ra. Không chuyển số tiền thành số float để gửi API.
- Link Kho bếp xuất hiện trong Trang chủ/Công việc/Lịch sử cho nhân viên vận hành, Quản lý tổng hợp lệ và Admin; không cấp quyền kho qua UI cho vai trò bán hàng hoặc quản lý khu vực. Quyền kho cụ thể do Backend xác nhận.
- Dashboard quản lý đọc tổng hợp ngày từ API `kitchen-planning/operations`: điểm bán, điểm chờ nhận, sai lệch, báo cáo bán và kiểm kê. Không tự điền số 0 khi chưa tải thành công.
- Thêm 3 test model kho bếp, cập nhật test navigation; chưa chạy.
- Không sửa Backend, Web, AI, SQL migration hoặc dependency versions trong B. Không tự động tải thư viện, chạy QA hay deploy.

File thay đổi: `mobile-app/src/field/{KitchenScreen.tsx,kitchen-model.ts,field.api.ts,field.status.ts,FieldHome.tsx,ManagerScreen.tsx,home-model.ts}`, `mobile-app/src/app/{_layout.tsx,field/kitchen.tsx}`, `mobile-app/src/navigation/work-items.ts`, `mobile-app/__tests__/{kitchen-model.test.ts,brand-work-navigation.test.ts,doclap-live-home.test.ts}`.

**Trạng thái B:** CODE PREPARED; installer có hash guard/backup, chỉ ghi khi file khớp preimage hoặc bản đã áp dụng. `README.md` được nối checkpoint này khi áp dụng, không thay thế lịch sử. Build, typecheck, lint, unit, HTTP và Android QA đều NOT RUN. Không khẳng định chức năng đã vận hành thành công.

### 4. Lộ trình tăng tốc — phần phát triển tiếp theo

| Giai đoạn | Trạng thái / điều kiện |
|---|---|
| Completion A | USER-REPORTED APPLIED; chưa QA |
| Completion B | CODE PREPARED; áp dụng và xác minh hash |
| Completion C | Rà soát Web/Mobile/Backend/AI theo đặc tả, hoàn thiện các khoảng trống thực tế: giao nhận, sai lệch và đối soát, duyệt hủy hàng, ảnh minh chứng, báo cáo, giao diện và bảo mật release. Giữ các module B7/AI2 hiện có, không tự đổi nghiệp vụ. |
| Feature Freeze | Review source thực tế, khóa scope, xác minh các màn hình/endpoint; cập nhật baseline QA cho source cuối |
| Consolidated QA | Full regression → Migration Native → HTTP/RBAC → Business Workflow → Android real device → nghiệm thu V2 |
| Production | Sao lưu/restore plan, kiểm tra version/ACL/Prisma history và migration; phê duyệt trước khi merge/deploy |
| APK Release | Chốt icon/splash/package/signing, xác minh HTTPS API, build APK ký, kiểm tra cài đặt/cập nhật, trang tải + QR và chính sách phân phối Android hiện hành |

Không bỏ qua lỗi QA lịch sử; sửa fixture Sales vẫn cần kiểm tra lại. Không phát hành khi còn lỗi chặn, thiếu bảo mật hoặc chưa nghiệm thu. Không coi một smoke test là nghiệm thu toàn bộ nghiệp vụ. Các test, build và lỗi tích hợp được gom vào đợt QA sau khi code hoàn tất, theo quyết định chủ dự án. Kiểm tra tính toàn vẹn bộ cài không phải QA ứng dụng.

### 5. Hạ tầng phát triển hiện tại

- Repo: `D:\code\DoAn\WaveHouseManagement`; nhánh `test`.
- Node v24.12.0; Expo SDK 58 theo package.json trong snapshot; kiểm tra lại local trước build. `mobile-app/node_modules` đã có tại lần kiểm tra trước.
- PostgreSQL Native: `D:\tools\postgresql18\pgsql\bin` (18.7). Không kết nối Aiven khi QA; không chạy migration Production.
- Metro: đã chạy tại `http://localhost:8081`; Chrome `/doclap-preview` đã render ba nhóm demo trước A. Chưa xem trực quan sáu nhóm mới.
- Android SDK: `C:\Users\ADMIN\AppData\Local\Android\Sdk`; AVD ở `D:\Android\avd`. `WaveHouse_API36` tham chiếu system image API36 Play Store không tồn tại; máy có API35 Play Store và API36 PS16K. Tạo `WaveHouse_QA_API35` thất bại do `AVDMANAGER_NOT_FOUND`; ADB chưa có thiết bị. Tạm dừng Emulator đến Android QA, không tải lại system image khi chưa cần. Có thể dùng Device Manager với image đã cài hoặc thiết bị Android phù hợp.
- API Production lịch sử: `https://wavehousemanagement.onrender.com/api`; Web: `https://wavehouse-web-iota.vercel.app`. Kiểm tra lại trạng thái trước khi release. Mobile chỉ kết nối HTTPS API, không kết nối PostgreSQL trực tiếp. Không đưa secret vào EXPO_PUBLIC_* hay README.

### 6. Hướng dẫn người tiếp nhận / AI

1. Đọc checkpoint này và tài liệu nghiệp vụ trước đó. Kiểm tra `git branch --show-current`, `git rev-parse HEAD`, `git status --short`, `git diff --stat`; không reset hoặc ghi đè thay đổi người dùng.
2. Xác minh Batch A và B bằng manifest/hashes. Nếu installer báo xung đột, đọc source thật, merge có kiểm soát; không bỏ guard. Không khôi phục snapshot cũ vào repo.
3. Tiếp tục Completion C: ưu tiên rà soát source thực tế và các tính năng còn thiếu, chỉ triển khai theo đặc tả. Không tạo thêm vòng QA toàn bộ giữa các batch trừ khi chủ dự án đổi yêu cầu.
4. Khi Feature Freeze, dùng bộ `qa/Run-QA-Recovery.ps1` trong package cuối có baseline đúng với source cuối; không chạy bộ baseline A/B cũ sau khi đã sửa C. Runner hiện chỉ thực hiện Full QA, SQL smoke và HTTP smoke. Cần bổ sung Business/Android/Production startup/Prisma history QA riêng.
5. Báo cáo rõ các file thay đổi, trạng thái NOT RUN/FAIL/PASS, lỗi và bước tiếp theo. Không đánh dấu PASS nếu chưa có bằng chứng. Không in hoặc gửi thông tin xác thực.

**NEXT ACTION:** sau khi áp dụng Batch B, tiếp tục Completion C.  
**NEXT QA GATE:** Feature Freeze → Full Regression.  
**PRODUCTION RELEASE V2:** NOT APPROVED.

<!-- END WAVEHOUSE-CHECKPOINT-20261206-COMPLETION-B -->


---

<!-- WAVEHOUSE-CHECKPOINT-20261207-COMPLETION-C -->

## Development Checkpoint — 07/12/2026 — Completion C

> **Workflow:** CODE FIRST — CONSOLIDATED QA AFTER FEATURE FREEZE.  
> **Branch:** `test`. Không Docker, không PWA, không Codex, không tự commit/push/merge.  
> **Release:** Android APK nội bộ, chưa build/chưa ký/chưa phân phối.  
> **Production:** NOT APPROVED / NOT DEPLOYED V2.

### Trạng thái

- Parts 1–4, Repair R1–R4: đã triển khai trước đây. Part 5A lịch sử `OFFLINE_GATE_PASS` 23/23 (105 Backend, 64 V2 policy, 436 Web, 454 Mobile); Part 5B.1 lịch sử `SQL_MIGRATION_SMOKE_PASS`, 21/21 migrations. Không dùng báo cáo cũ làm bằng chứng cho mã nguồn A/B/C.
- Part 5B.2 lịch sử: 17 nhóm HTTP PASS, `SALES_READ_SCOPE_AND_DIRECT_ID` FAIL P2003, case đổi mật khẩu chưa chạy. Batch A đã sửa fixture report + revision trong cùng transaction, chưa xác minh lại. Báo cáo: `WaveHouse-V2-QA-Resume-Report-20261206_165122-9c71db07.zip`. HEAD lịch sử `031ca322a364f158e4835221eb56d7913a7d982a`, không đại diện toàn bộ working tree.
- Completion A/B: người dùng báo đã áp dụng; installer C kiểm tra hashes. A bổ sung Mobile dashboard, sáu nhóm preview, đổi mật khẩu, lịch vận hành và APK config; B bổ sung kho bếp và dashboard quản lý. Không có build/test mới đã xác nhận.
- Completion C: code prepared từ snapshot + Parts 1–4 + R1–R3 + A/B. Chỉ coi đã áp dụng khi `COMPLETION_C_APPLY=PASS` hoặc `ALREADY_APPLIED`.

### Nội dung C

- `/field/reconciliation`: xem hồ sơ G6 theo ngày, hàng giao/nhận/hỏng, kết luận phân loại và giải trình, xem ảnh theo stop và audit; đọc G7 đối soát hàng thiếu, hàng đã thu hồi và còn thiếu; duyệt/từ chối chứng từ G7 hiện có.
- `/field/writeoffs`: danh sách G8, nguyên liệu, số lượng, nguyên nhân, giải trình, lịch sử và duyệt/từ chối. UI không cho tự duyệt; G7 chặn người nhận tự duyệt; quản lý khu vực chỉ được kết luận G6 trong phạm vi; Backend quyết định quyền thực tế. Nhân viên vận hành thấy danh sách G8 theo kho được cấp quyền, không duyệt. Nhân viên quầy/cửa hàng không có link G6–G8.
- Lập yêu cầu G7/G8 giữ trên Web hiện có; chưa bổ sung tạo mới trên Mobile. Đây là phân chia giao diện được đề xuất, cần xác nhận trước freeze nếu yêu cầu Mobile đầy đủ.
- Camera: Việt hóa lỗi, khóa gửi lại khi kết quả chưa xác định, thêm tải lại ảnh đã lưu, kiểm tra generation khi import/upload; không sửa cơ chế xác minh SHA-256 và không chứng thực GPS độc lập.
- Release: `getCatalogBaseUrl` chỉ cho HTTP loopback khi chạy dev/test (không cho trong release bundle); giữ HTTPS và APK config A. `doclap-preview` đã có guard __DEV__; cần xác minh bản Release. Không tạo key hoặc tăng version tại C.
- 4 test model/policy mới; cập nhật các kỳ vọng navigation; chưa chạy. Không đổi backend, schema, migration, dependency hoặc AI B7/AI2. Đã rà soát API hiện hữu cho chức năng trên, chưa audit đầy đủ toàn bộ source.
- Kế hoạch chi tiết: `docs/handover/V2_COMPLETION_QA_PLAN.md`.

### Tiếp theo

1. Đối chiếu source thực tế, đọc danh sách file còn thiếu, chốt scope Web/Mobile (bao gồm tạo yêu cầu G7/G8 nếu cần), quyền cũ, audit/lịch trong ngày, AI, UI, APK. Hoàn thiện các khoảng trống còn lại trước Feature Freeze. Không báo hoàn thành toàn dự án chỉ dựa trên Batch C.
2. Feature Freeze: kiểm tra working tree, source fingerprint, không dùng baseline cũ; chốt QA runner và bổ sung ca nghiệp vụ. Chưa chạy build/lint/unit/migration/HTTP/device QA cho mã mới.
3. Consolidated QA: Full Regression → SQL Migration Native → HTTP/RBAC → Business Workflow → Android Device → Acceptance. `qa/Run-QA-Recovery.ps1` trong C hỗ trợ ba gate đầu, không phải toàn bộ nghiệm thu.
4. Production: backup/restore, Prisma history/ACL/schema drift, approval, merge/deploy theo quy trình, kiểm thử sau deploy. APK: package/icon/signing/HTTPS, release build, kiểm thử bản cài độc lập, cập nhật, trang tải/QR, chính sách Android hiện hành.

### Môi trường / blocker còn lại

- Windows repo `D:\code\DoAn\WaveHouseManagement`, Node v24.12.0, Expo SDK 58 theo snapshot. Native PostgreSQL 18.7 `D:\tools\postgresql18\pgsql\bin`, PGCTL Fix lịch sử đã khắc phục timeout. QA local, không Aiven Production.
- Metro /doclap-preview từng render trên Chrome; không phải Android QA. SDK `C:\Users\ADMIN\AppData\Local\Android\Sdk`; AVD ở `D:\Android\avd`. AVD API36 Play Store thiếu system image tương ứng, `avdmanager` chưa tìm thấy, ADB chưa có thiết bị. Có API35 Play Store và API36 PS16K. Xử lý khi Android QA, không tải thêm nếu có thể dùng image hiện hữu.
- Không gửi secrets hoặc thông tin tài khoản thật. Không chạy reset/db push Production. Giữ báo cáo gốc; không sửa summary.json thành PASS. Các file source không có trong snapshot hoặc đã đổi bên ngoài phải được đọc từ source thật trước khi sửa.

**NEXT ACTION:** xác nhận installer C, rà soát scope/source cuối và hoàn thiện phần còn thiếu; sau đó Feature Freeze.  
**NEXT QA GATE:** Full Regression trên source cuối; không chạy giữa các batch.  
**PRODUCTION RELEASE V2:** NOT APPROVED.

<!-- END WAVEHOUSE-CHECKPOINT-20261207-COMPLETION-C -->

- Completion C: code prepared từ snapshot + Parts 1–4 + R1–R3 + A/B. Chỉ coi đã áp dụng khi `COMPLETION_C_APPLY=PASS` hoặc `ALREADY_APPLIED`.

### Nội dung C

- `/field/reconciliation`: xem hồ sơ G6 theo ngày, hàng giao/nhận/hỏng, kết luận phân loại và giải trình, xem ảnh theo stop và audit; đọc G7 đối soát hàng thiếu, hàng đã thu hồi và còn thiếu; duyệt/từ chối chứng từ G7 hiện có.
- `/field/writeoffs`: danh sách G8, nguyên liệu, số lượng, nguyên nhân, giải trình, lịch sử và duyệt/từ chối. UI không cho tự duyệt; G7 chặn người nhận tự duyệt; quản lý khu vực chỉ được kết luận G6 trong phạm vi; Backend quyết định quyền thực tế. Nhân viên vận hành thấy danh sách G8 theo kho được cấp quyền, không duyệt. Nhân viên quầy/cửa hàng không có link G6–G8.
- Lập yêu cầu G7/G8 giữ trên Web hiện có; chưa bổ sung tạo mới trên Mobile. Đây là phân chia giao diện được đề xuất, cần xác nhận trước freeze nếu yêu cầu Mobile đầy đủ.
- Camera: Việt hóa lỗi, khóa gửi lại khi kết quả chưa xác định, thêm tải lại ảnh đã lưu, kiểm tra generation khi import/upload; không sửa cơ chế xác minh SHA-256 và không chứng thực GPS độc lập.
- Release: `getCatalogBaseUrl` chỉ cho HTTP loopback khi chạy dev/test (không cho trong release bundle); giữ HTTPS và APK config A. `doclap-preview` đã có guard __DEV__; cần xác minh bản Release. Không tạo key hoặc tăng version tại C.
- 4 test model/policy mới; cập nhật các kỳ vọng navigation; chưa chạy. Không đổi backend, schema, migration, dependency hoặc AI B7/AI2. Đã rà soát API hiện hữu cho chức năng trên, chưa audit đầy đủ toàn bộ source.
- Kế hoạch chi tiết: `docs/handover/V2_COMPLETION_QA_PLAN.md`.

### Tiếp theo

1. Đối chiếu source thực tế, đọc danh sách file còn thiếu, chốt scope Web/Mobile (bao gồm tạo yêu cầu G7/G8 nếu cần), quyền cũ, audit/lịch trong ngày, AI, UI, APK. Hoàn thiện các khoảng trống còn lại trước Feature Freeze. Không báo hoàn thành toàn dự án chỉ dựa trên Batch C.
2. Feature Freeze: kiểm tra working tree, source fingerprint, không dùng baseline cũ; chốt QA runner và bổ sung ca nghiệp vụ. Chưa chạy build/lint/unit/migration/HTTP/device QA cho mã mới.
3. Consolidated QA: Full Regression → SQL Migration Native → HTTP/RBAC → Business Workflow → Android Device → Acceptance. `qa/Run-QA-Recovery.ps1` trong C hỗ trợ ba gate đầu, không phải toàn bộ nghiệm thu.
4. Production: backup/restore, Prisma history/ACL/schema drift, approval, merge/deploy theo quy trình, kiểm thử sau deploy. APK: package/icon/signing/HTTPS, release build, kiểm thử bản cài độc lập, cập nhật, trang tải/QR, chính sách Android hiện hành.

### Môi trường / blocker còn lại

- Windows repo `D:\code\DoAn\WaveHouseManagement`, Node v24.12.0, Expo SDK 58 theo snapshot. Native PostgreSQL 18.7 `D:\tools\postgresql18\pgsql\bin`, PGCTL Fix lịch sử đã khắc phục timeout. QA local, không Aiven Production.
- Metro /doclap-preview từng render trên Chrome; không phải Android QA. SDK `C:\Users\ADMIN\AppData\Local\Android\Sdk`; AVD ở `D:\Android\avd`. AVD API36 Play Store thiếu system image tương ứng, `avdmanager` chưa tìm thấy, ADB chưa có thiết bị. Có API35 Play Store và API36 PS16K. Xử lý khi Android QA, không tải thêm nếu có thể dùng image hiện hữu.
- Không gửi secrets hoặc thông tin tài khoản thật. Không chạy reset/db push Production. Giữ báo cáo gốc; không sửa summary.json thành PASS. Các file source không có trong snapshot hoặc đã đổi bên ngoài phải được đọc từ source thật trước khi sửa.

**NEXT ACTION:** xác nhận installer C, rà soát scope/source cuối và hoàn thiện phần còn thiếu; sau đó Feature Freeze.
**NEXT QA GATE:** Full Regression trên source cuối; không chạy giữa các batch.
**PRODUCTION RELEASE V2:** NOT APPROVED.

<!-- END WAVEHOUSE-CHECKPOINT-20261207-COMPLETION-C -->

---

<!-- WAVEHOUSE-CHECKPOINT-20261207-FINAL-COMPLETION -->
## Development Checkpoint — 07/12/2026 — Final Completion / candidate freeze

### Trạng thái xác nhận

- Branch làm việc: `test`. Batch A 15 file, B 13 file và C 15 file: installer báo PASS trong terminal do chủ dự án cung cấp. Không có bằng chứng build/test trên source A/B/C. HEAD hiện tại cần lấy lại từ Git, không sử dụng HEAD tháng trước như giá trị hiện hành.
- Lịch sử: Part 5A 23/23 PASS ngày 05/12; Part 5B.1 SQL smoke 21/21 PASS ngày 06/12; Part 5B.2 17 ca HTTP PASS, dừng tại Sales P2003, fixture đã sửa trong A nhưng chưa chạy lại. Báo cáo lịch sử không chứng nhận source sau A/B/C/D.
- PostgreSQL Native 18.7 tại `D:\tools\postgresql18\pgsql\bin` đã hoạt động. Không Docker; không PWA; APK Android nội bộ. Không commit/push/deploy tự động, không Aiven Production trong QA.

### Final Completion (Batch D)

- Thêm GET lịch sử phân công bán hàng/vận hành, giới hạn 100 sự kiện gần nhất, chỉ đọc. Quản lý khu vực chỉ được đọc phân công thuộc khu vực đang quản lý; quản lý tổng/Admin có quyền toàn chuỗi, lịch vận hành chỉ quản lý tổng/Admin. Nhân viên bị từ chối. Không thay đổi SQL hay quyền ghi lịch. Web/Mobile hiển thị lý do, người thao tác, thời gian Việt Nam và amendmentId.
- Vô hiệu hóa namespace Socket.IO và bỏ relay `update_inventory` chưa xác thực. Web/Mobile source đã rà soát không sử dụng relay này; REST giữ nguyên. Nếu có client ngoài repo, cần nghiệm thu hợp đồng realtime thay thế trước release.
- AI client chặn HTTP redirect (không gửi header key sang host khác), giữ AI B7/AI2/AI4/AI5 và hợp đồng fallback. Chưa kiểm thử AI tích hợp.
- Bổ sung test audit, socket, AI và ca HTTP audit; chưa chạy. Không cài dependency, không thêm migration. Chỉ kiểm tra installer/cú pháp JS công cụ; chưa build/lint/unit/device QA.
- Bộ công cụ QA cuối thêm fingerprint cho source tracked/untracked theo bộ lọc, kiểm lại trước/sau mỗi gate. Baseline known files vẫn được kiểm tra; không thay thế full source bằng snapshot cũ. Source ZIP cũ thiếu `backend/src/services/password.service.ts`, runner sẽ yêu cầu file thật trên máy; không tạo bản thay thế giả.

### Scope V2 đã được chủ dự án đồng ý ngày 07/12/2026

- Web quản trị/catalog/lập kế hoạch và tạo yêu cầu G7/G8; Mobile xem và duyệt G6–G8 theo quyền, cùng nghiệp vụ nhân viên, kho bếp, lịch, ảnh minh chứng. Chưa tạo yêu cầu G7/G8 mới trên Mobile. Điều chỉnh ca chính thức chỉ cho ngày tương lai; không mở điều chỉnh trong ngày khi chưa có giờ bắt đầu/kết thúc và quy tắc chứng từ. Đây là các giới hạn phạm vi đã được chủ dự án đồng ý; không tuyên bố chức năng ngoài phạm vi đã triển khai.
- APK package dự thảo `vn.doclapcoffee.wavehouse`, version 2.0.0, icon monogram. Chưa ký/build; cần chốt package name và quy định phân phối, xác minh thiết bị thật.
- Android AVD lỗi thiếu system image tương ứng; API35 Play Store và API36 PS16K có trên máy; `avdmanager` chưa tìm thấy. Tạm dừng cho đến Device QA. Chrome preview chỉ là UI, không nghiệm thu Android.

### Next action

1. Xác nhận installer D báo `FINAL_COMPLETION_APPLY=PASS` (hoặc ALREADY_APPLIED). Kiểm tra README bằng `Get-Content .\README.md -Encoding UTF8 -Tail 30`; không sửa encoding theo output mojibake của Windows PowerShell 5.1 nếu file vẫn đúng UTF-8.
2. Phạm vi Web/Mobile và điều chỉnh ca tương lai đã được chủ dự án đồng ý; review Git status/diff và lưu fingerprint bằng `node qa/freeze-source.cjs record REPOSITORY REPORT_JSON_OUTSIDE_REPO` (đường dẫn `qa` thuộc ZIP giải nén, không phải repo). Đây là freeze candidate, không phải nghiệm thu. Không chỉnh mã nguồn trong đợt QA.
3. Chạy `qa/Run-QA-Recovery.ps1 -Repository <repo> -PostgresBin D:\tools\postgresql18\pgsql\bin` từ package cuối sau khi chốt source. Công cụ tạo fingerprint mới của chính lần chạy, Full QA → SQL smoke → HTTP smoke, dừng khi gate lỗi. Không dùng báo cáo trước A/B/C/D. Sau khi sửa lỗi, review baseline mới và chạy regression phù hợp.
4. Thực hiện Business QA WF01–WF16 trong `docs/handover/V2_COMPLETION_QA_PLAN.md`, Android thiết bị thật, kiểm thử khởi động server, Prisma history/ACL/schema drift và backup/restore. QA smoke không thay thế các kiểm thử này. Kiểm tra đăng ký thành công vào thứ Năm; ca positive chưa chạy ngày khác.
5. Nghiệm thu V2; chỉ sau đó chuẩn bị Production, migration backup/restore, approval, deploy Render/Vercel/Aiven, build APK ký, nghiệm thu APK độc lập và phân phối nội bộ có quản lý phiên bản.

### Khôi phục installer D (R1)

- Installer cũ dừng `SOURCE_CHANGED_NO_WRITES` do `backend/README.md` khác hash; R1 giữ nội dung local, chỉ cập nhật đoạn Socket.IO khớp hoặc nối ghi chú thay thế rõ ràng. Hash tài liệu được đồng bộ vào 3 baseline QA trong package chuẩn bị riêng; các hash mã nguồn và 21 migration khác giữ nguyên. Chỉ sử dụng package được báo `PREPARED_PACKAGE` và có `PREPARED-OK.json`.
- Không chạy QA trong installer. Không dùng báo cáo trước A/B/C/D để chứng nhận source mới.

**NEXT PHASE:** Feature Freeze candidate → Consolidated QA.
**APPLICATION QA:** NOT RUN trên source cuối.
**PRODUCTION RELEASE V2:** NOT APPROVED.

<!-- END WAVEHOUSE-CHECKPOINT-20261207-FINAL-COMPLETION -->

---

# Lộ trình còn lại
GIAI ĐOẠN 1 — DEVELOPMENTPart 1–4
Phát triển nghiệp vụ cốt lõi
Đã triển khai

Repair R1–R4
Sửa lỗi và ổn định công cụ QA
Đã triển khai

Completion A
Mobile UI, Account, Roster
Đã triển khai

Completion B
Kho bếp và vận hành
Đã triển khai

Completion C
Đối soát và phê duyệt
Đã triển khai

Completion D — R1
Audit, bảo mật và hoàn thiện mã nguồn
Hiện tại

Feature Freeze
Chốt mã nguồn
Chờ


GIAI ĐOẠN 2 — CONSOLIDATED QAQA-01
Full Regression — Backend, Web, Mobile
Chờ
QA-02
PostgreSQL Native Migration
Chờ
QA-03
HTTP Integration & RBAC
Chờ
QA-04
16 nhóm nghiệp vụ
Chờ
QA-05
Android Device QA
Chờ
QA-06
Security & Production Readiness
Chờ
QA-07
Sửa lỗi tổng hợp
Chờ
QA-08
Nghiệm thu V2
Chờ

GIAI ĐOẠN 3 — PRODUCTIONProduction Preparation
Backup, Restore, Migration
Chờ
Production Deployment
Render, Vercel, Aiven
Chờ
Production Verification
Kiểm tra sau triển khai
Chờ

GIAI ĐOẠN 4 — APK RELEASERelease Build
Build APK có chữ ký
Chờ
APK Acceptance
Kiểm thử bản cài độc lập
Chờ
Internal Distribution
Phát hành cho nhân viên
Chờ
Version Management
Quản lý các bản cập nhật
---

---

<!-- BEGIN WAVEHOUSE-CHECKPOINT-20261210-MOBILE-ROLE-UI-R1 -->

# CẬP NHẬT NGÀY 10/12/2026 — CONSOLIDATED QA & MOBILE ROLE UI COMPLETION

## 1. Trạng thái tổng thể dự án

- **Project:** WaveHouse Management System V2.
- **Business:** ĐỘC LẬP CÀ PHÊ.
- **Current Phase:** Giai đoạn 2 — Consolidated QA.
- **Current Task:** QA-05.4 — Mobile Role Acceptance.
- **Working Branch:** `test`.
- **Production Branch:** `main`.
- **HEAD tại lần cài đặt bản vá gần nhất:** `c0928299cfe438f0446981016448e35af620de55`.
- **Repository:** `https://github.com/xuanhiepwork/wavehouseManagement`.
- **Local Repository:** `D:\code\DoAn\WaveHouseManagement`.
- **Production V2:** NOT DEPLOYED.
- **Production V2 Approval:** NOT APPROVED.
- **Android APK Release:** NOT BUILT.
- **Feature Freeze:** REMOVED BY PROJECT OWNER.

Phần cập nhật này thay thế các thông tin trạng thái và công việc tiếp theo đã lỗi thời trong các checkpoint trước. Các đặc tả nghiệp vụ, yêu cầu kỹ thuật và quyết định thiết kế trước đó vẫn có hiệu lực nếu không được thay thế rõ ràng.

Không được đánh đồng việc hoàn thành mã nguồn, kiểm thử tự động, HTTP Smoke, Android Device QA và nghiệm thu Production.

---

## 2. Kiến trúc hệ thống

| Thành phần | Công nghệ | Môi trường |
|---|---|---|
| Web Management | React, TypeScript, Vite | Vercel |
| Backend API | Node.js, Express, TypeScript | Render Docker |
| Database | PostgreSQL, Prisma | Aiven |
| Mobile Application | React Native, Expo Router | Android |
| AI Service | Python, FastAPI | Theo cấu hình triển khai được phê duyệt |
| Source Control | Git, GitHub | `test` và `main` |
| Mobile Distribution | Signed Android APK | Phân phối nội bộ |

### Production hiện hữu

- Web: `https://wavehouse-web-iota.vercel.app`.
- Backend: `https://wavehousemanagement.onrender.com`.
- Production Database: Aiven PostgreSQL.
- Database có tên `wavehouse_dev` trên Aiven là database Production, không phải database QA.
- Web sử dụng API cùng origin thông qua Vercel Rewrite.
- Mobile sử dụng Backend API qua HTTPS trong bản Release.
- Web và Mobile không truy cập trực tiếp Database.

Production hiện hữu đã được triển khai ở checkpoint trước, nhưng không đồng nghĩa WaveHouse V2 đã được triển khai hoặc nghiệm thu.

---

## 3. Nguyên tắc triển khai đã thống nhất

1. Tiếp tục phát triển và kiểm thử trên nhánh `test`.
2. Chỉ cập nhật `main` sau khi có phê duyệt triển khai.
3. Không tạo thêm nhánh nếu không có yêu cầu.
4. Không sử dụng Codex trong quy trình triển khai hiện tại.
5. Không sử dụng Docker cho PostgreSQL Local QA; tiếp tục sử dụng PostgreSQL Native.
6. Giữ nguyên Docker runtime của Backend trên Render.
7. Không thực hiện Feature Freeze theo quyết định của chủ dự án.
8. Cho phép sửa lỗi và hoàn thiện chức năng trong quá trình QA.
9. Sau mỗi thay đổi, phải xác định phạm vi ảnh hưởng và chạy regression phù hợp.
10. Không thực hiện `git reset --hard`, `git clean -fd`, force push hoặc tự động ghi đè thay đổi local.
11. Không tự động commit, push, merge hoặc deploy.
12. Không thực hiện migration, reset, seed hoặc thử nghiệm dữ liệu trên Production khi chưa được phê duyệt.
13. Không đưa credentials, JWT secrets, database passwords hoặc signing keys vào repository, README, báo cáo hoặc ZIP mã nguồn.
14. Không vô hiệu hóa xác minh TLS để xử lý lỗi kết nối.
15. Chỉ chạy một tác vụ QA nặng tại một thời điểm.
16. Tận dụng các công cụ, dependency và cache hiện có.
17. Chỉ nghiệm thu dựa trên mã nguồn và kết quả kiểm thử thực tế.
18. Không phát hành APK khi chưa hoàn tất nghiệm thu V2 và kiểm thử Release.

---

# 4. MASTER PLAN — WAVEHOUSE V2

Dự án tiếp tục sử dụng bốn giai đoạn chính:

**DEVELOPMENT → CONSOLIDATED QA → PRODUCTION → APK RELEASE**

Quy ước trạng thái:

- `PASS`: Đã thực hiện và đạt tiêu chí kiểm thử.
- `IMPLEMENTED`: Đã triển khai mã nguồn, chưa đồng nghĩa nghiệm thu.
- `IN_PROGRESS`: Đang thực hiện.
- `PENDING`: Chưa thực hiện hoặc chưa xác nhận.
- `NOT_RUN`: Chưa chạy.
- `FAIL`: Không đạt.
- `BLOCKED`: Có vấn đề ngăn cản tiếp tục.
- `REMOVED`: Đã loại bỏ khỏi kế hoạch theo quyết định chủ dự án.

## GIAI ĐOẠN 1 — DEVELOPMENT

| Hạng mục | Nội dung | Trạng thái |
|---|---|---|
| Part 1–4 | Phát triển nghiệp vụ cốt lõi V2 | IMPLEMENTED |
| Repair R1–R4 | Sửa lỗi và ổn định công cụ | IMPLEMENTED |
| Completion A | Mobile UI, Account, Roster | IMPLEMENTED |
| Completion B | Kho bếp và vận hành | IMPLEMENTED |
| Completion C | Đối soát và phê duyệt | IMPLEMENTED |
| Completion D — R1 | Audit, bảo mật và hoàn thiện mã nguồn | IMPLEMENTED |
| Feature Freeze | Đóng băng mã nguồn | REMOVED |
| Mobile Role UI Completion R1 | Hoàn thiện giao diện sáu vai trò | IMPLEMENTED — AUTOMATED TESTS PASS |

## GIAI ĐOẠN 2 — CONSOLIDATED QA

| Mã | Nội dung | Trạng thái |
|---|---|---|
| QA-01 | Full Regression — Backend, Web, Mobile | PASS ON PREVIOUS SOURCE |
| QA-02 | PostgreSQL Native Migration | PASS |
| QA-03 | HTTP Integration & RBAC | PASS WITH 1 PENDING CASE |
| QA-04A | Catalog, kho bếp, G8 | SMOKE PASS |
| QA-04B | Phân phối, giao nhận, G6/G7 | SMOKE PASS |
| QA-04C | Sales, Stock Count, Evidence, AI | SMOKE PASS |
| QA-05 | Android Device QA | IN_PROGRESS |
| QA-06 | Security & Production Readiness | PENDING |
| QA-07 | Sửa lỗi và Regression tổng hợp | PENDING |
| QA-08 | Nghiệm thu WaveHouse V2 | PENDING |

## GIAI ĐOẠN 3 — PRODUCTION

| Hạng mục | Nội dung | Trạng thái |
|---|---|---|
| Production Preparation | Git review, Backup, Restore, Migration Plan | PENDING |
| Production Approval | Phê duyệt triển khai | PENDING |
| Production Migration | Migration PostgreSQL Production | PENDING |
| Production Deployment | Render, Vercel, Aiven | PENDING |
| Production Verification | Kiểm tra sau triển khai | PENDING |

## GIAI ĐOẠN 4 — APK RELEASE

| Hạng mục | Nội dung | Trạng thái |
|---|---|---|
| Release Configuration | Cấu hình Android Release | PENDING |
| Release Signing | Keystore và chữ ký APK | PENDING |
| Release Build | Build Signed Android APK | PENDING |
| APK Acceptance | Kiểm thử bản cài độc lập | PENDING |
| Internal Distribution | Phân phối cho nhân viên | PENDING |
| Version Management | Quản lý cập nhật phiên bản | PENDING |

---

# 5. KẾT QUẢ CONSOLIDATED QA

## 5.1. QA-01 — Full Regression

**Kết quả: PASS_COMMANDS**

| Thành phần | Số lượt kiểm thử |
|---|---:|
| Backend Unit Tests | 109 |
| Backend Policy & Route Tests | 57 |
| Web Tests | 436 |
| Mobile Tests | 465 |
| Tổng cộng | 1067 |

- Commands PASS: 15.
- FAIL: 0.
- BLOCKED: 0.
- REVIEW: 0.
- Exit Code: 0.

Các cảnh báo về kích thước Web bundle và `MODULE_TYPELESS_PACKAGE_JSON` không ngăn cản kết quả QA-01.

Không thay đổi module configuration hoặc nâng cấp dependencies chỉ để loại bỏ cảnh báo nếu không có nhu cầu kỹ thuật.

QA-01 được thực hiện trước các bản sửa Backend QA-04C và Mobile Role UI R1. Phải chạy regression tổng hợp trên mã nguồn cuối tại QA-07.

## 5.2. QA-02 — PostgreSQL Native Migration

**Kết quả: SQL_MIGRATION_SMOKE_PASS**

- Migration: 21/21 PASS.
- Legacy Data Preservation: PASS.
- Database Constraints: PASS.
- Database Grants: PASS.
- Local Database Isolation: PASS.
- Cleanup: PASS.
- Exit Code: 0.

PostgreSQL Native:

`D:\tools\postgresql18\pgsql\bin`

Local QA Database sử dụng PostgreSQL tạm thời tại loopback:

`127.0.0.1:5433`

Database QA:

- `wavehouse_test`
- `wavehouse_dev`
- `wavehouse_shadow`

Các database trên được tạo trong PostgreSQL cluster QA độc lập, không phải database Aiven Production.

Kết quả QA-02 không thay thế việc kiểm tra Prisma Migration History, schema drift và backup/restore trên Production.

## 5.3. QA-03 — HTTP Integration & RBAC

**Kết quả: HTTP_SMOKE_PASS_WITH_PENDING_CASES**

- PASS: 54.
- FAIL: 0.
- NOT_RUN: 1.
- Exit Code: 2.

Các nội dung đã kiểm thử:

- Đăng nhập sáu vai trò.
- Phân quyền theo khu vực và điểm bán.
- Từ chối truy cập dữ liệu ngoài phạm vi.
- Kiểm tra truy cập trực tiếp bằng ID.
- Phân biệt quyền quản lý tổng và quản trị viên.
- Phân ca và công bố lịch làm.
- Kiểm tra giới hạn đăng ký lịch.
- Kiểm tra giới hạn đồng thời.
- Đổi mật khẩu.
- Thu hồi phiên đăng nhập.
- Schedule Audit.

Ca kiểm thử còn lại:

`THURSDAY_POSITIVE_REGISTRATION=NOT_RUN_WINDOW_CLOSED`

Cần thực hiện đăng ký lịch rảnh thành công vào thứ Năm trong khung giờ nghiệp vụ hợp lệ. Không thay đổi đồng hồ hệ thống để vượt qua điều kiện thời gian.

Chưa được đánh dấu QA-03 PASS toàn bộ cho đến khi ca còn lại được kiểm thử.

## 5.4. QA-04 — Business Workflow Smoke

| Nhóm | Kết quả | PASS | FAIL |
|---|---|---:|---:|
| QA-04A | BUSINESS_SMOKE_A_PASS | 49 | 0 |
| QA-04B-R1 | BUSINESS_SMOKE_B_PASS | 50 | 0 |
| QA-04C-R1 | BUSINESS_SMOKE_C_PASS | 53 | 0 |
| Tổng cộng | HTTP BUSINESS SMOKE PASS | 152 | 0 |

### QA-04A

- Catalog và công thức.
- Warehouse Scope.
- Nhập nguyên liệu.
- Ghi nhận phiếu nhập đúng một lần.
- Mẻ pha chế và tính toàn vẹn giao dịch.
- G8 — Phê duyệt hủy hàng.

### QA-04B-R1

- Kế hoạch phân phối.
- Phê duyệt kế hoạch.
- Chuyến giao.
- Xác nhận giao và nhận hàng.
- G6 — Sai lệch giao nhận.
- G7 — Thu hồi và đối soát.
- Kiểm tra phạm vi và quyền phê duyệt.

### QA-04C-R1

- Báo cáo bán hàng.
- Điều chỉnh báo cáo.
- Đối soát.
- Phiếu kiểm kê.
- Phê duyệt điều chỉnh tồn kho đúng một lần.
- Evidence HTTP Integrity.
- B7 Demand Forecast Fallback.
- AI Upstream Fixture.
- Regression Tests.
- Cleanup.

### Giới hạn kết quả QA-04

152/152 là số ca kiểm thử Business HTTP Smoke đã đạt.

Không được coi đây là bằng chứng toàn bộ 16 nhóm WF01–WF16 đã được nghiệm thu trên giao diện Web và Mobile.

Cần tiếp tục Business Workflow Acceptance, Android Device QA và kiểm thử những nghiệp vụ chưa được xác nhận đầy đủ.

---

# 6. BACKEND REPAIR — QA-04C-R1

Trong QA-04C đã phát hiện hai lỗi ứng dụng cần sửa.

## 6.1. Evidence Service

File:

`backend/src/services/evidence.service.ts`

Nội dung sửa:

- Điều chỉnh vị trí kiểm tra PNG IEND chunk.
- Kiểm tra độ dài chunk kết thúc.
- Kiểm tra chính xác loại chunk IEND.
- Bảo toàn quy định Evidence Integrity hiện có.

Giới hạn: kiểm tra cấu trúc kết thúc PNG không đồng nghĩa xác minh toàn bộ CRC hoặc tính xác thực của nội dung ảnh.

SHA256 xác minh tính toàn vẹn dữ liệu ảnh, không chứng minh GPS hoặc thời gian chụp không thể bị giả mạo.

## 6.2. Inventory Service

File:

`backend/src/services/inventory.service.ts`

Nội dung sửa:

- Điều chỉnh quyền tạo movement `COUNT_ADJUSTMENT` trong quy trình phê duyệt kiểm kê.
- Cho phép quản trị viên, quản lý tổng hợp lệ và quản lý khu vực đúng phạm vi.
- Kiểm tra người phê duyệt.
- Kiểm tra trạng thái phiếu `APPROVED`.
- Kiểm tra điểm bán tương ứng.
- Không cho người tạo tự phê duyệt.
- Bảo toàn transaction.
- Không mở rộng phạm vi của các loại stock movement khác.

## 6.3. Regression

File mới:

`backend/test/qa04c-regression.test.cjs`

Đã bổ sung 5 regression tests.

QA-04C-R1 đã được chạy lại thành công:

- PASS: 53.
- FAIL: 0.
- BLOCKED: 0.
- NOT_RUN: 0.
- Exit Code: 0.

Hai bản sửa Backend phải được bảo toàn trong các lần hoàn thiện Mobile và triển khai tiếp theo.

---

# 7. QA-05 — ANDROID DEVICE QA

## 7.1. Thiết bị kiểm thử

| Hạng mục | Giá trị |
|---|---|
| Device | Redmi Note 11 |
| Android Version | 13 |
| Android API | 33 |
| Architecture | ARM64 |
| Connection | USB |
| USB Debugging | PASS |
| ADB Authorization | PASS |
| Expo Go | INSTALLED |
| Android Emulator | NOT REQUIRED |

Android SDK:

`C:\Users\ADMIN\AppData\Local\Android\Sdk`

ADB:

`C:\Users\ADMIN\AppData\Local\Android\Sdk\platform-tools\adb.exe`

## 7.2. Tiến độ Android QA

| Mã | Nội dung | Trạng thái |
|---|---|---|
| QA-05.1 | Android Preflight | PASS |
| QA-05.2 | Physical Device Connection | PASS |
| QA-05.3 | Mobile Runtime & Login | PASS ON PRE-R1 SOURCE |
| QA-05.4 | Six Role UI Acceptance | IN_PROGRESS |
| QA-05.5 | Mobile Business Workflow Acceptance | PENDING |
| QA-05.6 | Real Camera & GPS Acceptance | PENDING |

Đã xác nhận trên Redmi Note 11 trước bản Mobile Role UI R1:

- Backend QA khởi động thành công.
- PostgreSQL QA khởi động thành công.
- ADB Reverse hoạt động.
- Metro hoạt động.
- Expo Go mở được WaveHouse.
- Đăng nhập bằng tài khoản QA thành công.

Cần xác nhận lại Mobile Runtime sau bản sửa R1.

## 7.3. Kết quả kiểm thử giao diện trước Mobile Role UI R1

| Vai trò | PASS | FAIL | NOT_RUN |
|---|---:|---:|---:|
| Nhân viên quầy | 12 | 0 | 0 |
| Nhân viên cửa hàng | 14 | 0 | 0 |
| Nhân viên vận hành | 8 | 8 | 1 |
| Quản lý khu vực | — | — | Chưa chạy |
| Quản lý tổng | — | — | Chưa chạy |
| Quản trị viên | — | — | Chưa chạy |
| Tổng cộng | 34 | 8 | 1 |

Các tiêu chí FAIL của nhân viên vận hành:

- O04 — Truy cập kho bếp trung tâm.
- O08 — Truy cập chức năng giao hàng.
- O09 — Danh sách chuyến giao được phân công.
- O10 — Lịch làm việc vận hành.
- O11 — Hiển thị nhiệm vụ vận hành.
- O12 — Tra cứu nguyên liệu, sản phẩm và công thức.
- O13 — Không hiển thị chức năng bán hàng không phù hợp.
- O14 — Không hiển thị quyền phê duyệt G6/G7/G8.

O02 — Trang chủ hiển thị công việc phù hợp với vai trò: NOT_RUN.

Chủ dự án nhận xét rằng giao diện các vai trò quá giống nhau và yêu cầu kiểm tra lại toàn bộ chức năng Mobile theo từng vai trò.

Các nguyên nhân cần phân biệt:

- Chức năng chưa được tích hợp vào giao diện chính thức.
- Phân quyền hiển thị chưa đầy đủ.
- Cách tổ chức giao diện chưa phù hợp nghiệp vụ.
- Thiếu dữ liệu mẫu.
- Lỗi truy cập thực tế chưa xác định đầy đủ.

Không mặc định cả tám tiêu chí FAIL đều là lỗi Backend.

---

# 8. MOBILE ROLE UI COMPLETION R1

## 8.1. Mục tiêu

Hoàn thiện giao diện Mobile cho sáu vai trò, sử dụng một bộ quy định hiển thị thống nhất, bảo toàn các màn hình nghiệp vụ đã triển khai.

Không viết lại toàn bộ ứng dụng.

Không thay đổi Prisma Schema, không thêm migration và không mở rộng Backend RBAC trong bản Mobile R1.

## 8.2. Phạm vi triển khai

| Mã | Hạng mục | Trạng thái |
|---|---|---|
| UI-R1 | Centralized Role Policy | IMPLEMENTED |
| UI-R2 | Role-specific Home | IMPLEMENTED |
| UI-R3 | Role-specific Work Hub | IMPLEMENTED |
| UI-R4 | Route Authorization Guard | IMPLEMENTED |
| UI-R5 | Role-specific History | IMPLEMENTED |
| UI-R6 | Contextual Camera Categories | IMPLEMENTED |
| UI-R7 | Account & Change Password | IMPLEMENTED |
| UI-R8 | QA Session R2 Fixtures | PREPARED — NOT VERIFIED |
| UI-R9 | Automated Regression Tests | PASS |
| UI-R10 | Physical Device Acceptance | PENDING |

## 8.3. Sáu vai trò

### COUNTER_STAFF — Nhân viên quầy

- Trang chủ: Ca làm tại quầy.
- Phạm vi: Điểm bán được phân công theo ca.
- Báo cáo bán hàng.
- Nhận hàng.
- Tồn tại quầy.
- Kiểm kê theo quyền.
- Lịch cá nhân.
- Đăng ký lịch rảnh theo quy định nghiệp vụ.
- Tra cứu Catalog.
- Camera minh chứng theo ngữ cảnh.

### STORE_STAFF — Nhân viên cửa hàng

- Trang chủ: Cửa hàng của bạn.
- Phạm vi: Cửa hàng trực thuộc.
- Doanh thu cửa hàng.
- Nhận hàng cửa hàng.
- Tồn kho cửa hàng.
- Kiểm kê.
- Lịch cá nhân.
- Tra cứu Catalog.
- Camera minh chứng.

Nhân viên quầy và nhân viên cửa hàng có thể sử dụng chung một số màn hình nghiệp vụ nhưng phải khác biệt về phạm vi, nhãn chức năng và nội dung Trang chủ.

### OPERATIONS_STAFF — Nhân viên vận hành

- Trang chủ: Nhiệm vụ vận hành.
- Kho bếp trung tâm.
- Nhập nguyên liệu.
- Mẻ pha chế.
- Tồn nguyên liệu và thành phẩm.
- Chuyến giao được phân công.
- Lịch vận hành.
- Nhiệm vụ Bếp, Kho và Giao hàng.
- Hồ sơ hao hụt theo quyền tra cứu.
- Catalog.
- Camera minh chứng.

Không cấp chức năng bán hàng hoặc quyền phê duyệt quản lý trái với Backend policy.

### AREA_MANAGER — Quản lý khu vực

- Trang chủ: Điều hành khu vực.
- Quản lý các điểm bán thuộc khu vực.
- Duyệt báo cáo theo quyền.
- Duyệt kiểm kê theo quyền.
- Giao nhận khu vực.
- Phân ca bán hàng.
- Tồn kho điểm bán.
- Đối soát G6/G7 theo quyền.
- Tra cứu G8 theo quyền.
- Tra cứu lịch.

Không tự cấp quyền toàn chuỗi hoặc quyền quản trị hệ thống.

### GENERAL_MANAGER — Quản lý tổng

- Trang chủ: Điều hành toàn chuỗi.
- Tổng quan các khu vực.
- Báo cáo bán hàng.
- Tồn kho.
- Kho bếp trung tâm.
- Phân phối.
- Phân ca toàn chuỗi.
- G6/G7/G8 theo quyền phê duyệt.
- Tra cứu lịch.
- Catalog.

Quản lý tổng không đồng nghĩa với quản trị viên.

Quyền tải ảnh minh chứng và các thao tác khác vẫn phải tuân thủ Backend policy.

### ADMIN — Quản trị viên

- Trang chủ: Quản trị hệ thống.
- Tổng quan toàn hệ thống.
- Giám sát nghiệp vụ.
- Kho bếp và tồn kho.
- Phân phối và giao nhận.
- Phê duyệt theo Backend policy.
- Quản lý phân ca.
- Đối soát G6/G7/G8.
- Tra cứu lịch.

Các chức năng quản trị chuyên sâu, cấu hình hệ thống, quản lý nhân viên, chỉnh sửa Catalog và tạo yêu cầu G7/G8 tiếp tục thực hiện trên Web theo phạm vi đã thống nhất.

## 8.4. Điều hướng Mobile

Giữ nguyên năm vị trí điều hướng:

1. Trang chủ.
2. Công việc.
3. Camera — Primary Action.
4. Lịch sử.
5. Tài khoản.

Nội dung bên trong phải thay đổi theo vai trò, phạm vi dữ liệu và quyền thực tế.

Không tạo dữ liệu nghiệp vụ hoặc số liệu Dashboard giả để làm đầy giao diện.

Trang Lịch sử sử dụng danh sách chứng từ thực tế, không tạo nhật ký giả lập.

## 8.5. Mobile Authorization

Bản sửa bổ sung:

`mobile-app/src/navigation/role-policy.ts`

Sử dụng thông tin Role, WorkKind và hồ sơ phạm vi để xác định:

- Menu được phép hiển thị.
- Nhóm công việc.
- Route nghiệp vụ được phép mở.
- Tiêu đề Trang chủ.
- Ngữ cảnh Camera.
- Nội dung Lịch sử.
- Phạm vi hiển thị tài khoản.

Hồ sơ V2 không hợp lệ phải không được mặc định cấp quyền nghiệp vụ.

Mobile Route Guard và việc ẩn nút chỉ là lớp kiểm soát giao diện.

Backend RBAC, record scope và quyền thao tác cuối cùng vẫn là lớp kiểm soát bảo mật bắt buộc.

## 8.6. Các cải tiến bổ sung

- Tích hợp đổi mật khẩu vào trang Tài khoản chính thức.
- Hiển thị phạm vi công việc của tài khoản.
- Bổ sung danh sách và khả năng mở lại phiếu kiểm kê.
- Kiểm tra quyền trước khi hiển thị thao tác sửa, gửi hoặc duyệt phiếu.
- Reset nội dung màn hình khi chuyển phiên đăng nhập.
- Kiểm soát đường dẫn trực tiếp.
- Phân chia Camera theo ngữ cảnh nghiệp vụ.

---

# 9. KẾT QUẢ CÀI ĐẶT MOBILE ROLE UI R1

Installer:

`WaveHouse-Mobile-RoleUI-R1.cjs`

Kết quả thực tế ngày 10/12/2026:

- BRANCH=test.
- HEAD=c0928299cfe438f0446981016448e35af620de55.
- PATCHED_FILES=52.
- ROLE_UI_COMPLETION=PASS.
- INSTALLATION=PASS.
- Git Diff Check: PASS.
- Mobile Typecheck: PASS.
- Mobile Lint: PASS.

Backup:

`C:\Users\ADMIN\Documents\WaveHouse-RoleUI-R1-Backup-1Rlvqi`

## 9.1. Mobile Regression

- Tests: 475.
- Suites: 19.
- PASS: 475.
- FAIL: 0.
- CANCELLED: 0.
- SKIPPED: 0.
- TODO: 0.

**ROLE_UI_REGRESSION=PASS**

So với QA-01:

- Mobile Tests trước R1: 465.
- Mobile Tests sau R1: 475.
- Bổ sung: 10 tests.

Các test mới:

1. COUNTER_STAFF exact menus and permitted routes.
2. STORE_STAFF exact menus and permitted routes.
3. OPERATIONS_STAFF exact menus and permitted routes.
4. AREA_MANAGER exact menus and permitted routes.
5. GENERAL_MANAGER exact menus and permitted routes.
6. ADMIN exact menus and permitted routes.
7. Six distinct home titles and work section titles.
8. Counter and store share allowed workflows but not scope or labels.
9. Invalid V2 profiles have no operational routes.
10. Camera contextual categories do not imply record permission.

File test:

`mobile-app/__tests__/role-ui-completion.test.ts`

Các cảnh báo `MODULE_TYPELESS_PACKAGE_JSON` và thông báo nâng cấp npm không phải lỗi kiểm thử.

Không cần thay đổi `package.json` hoặc nâng cấp npm để xử lý các cảnh báo trên.

## 9.2. Trạng thái Git

Repository tiếp tục có các thay đổi local chưa được commit.

Bao gồm:

- Hai Backend Service đã sửa tại QA-04C.
- Một Backend Regression Test mới.
- Các file Mobile Role UI R1.
- Role Policy mới.
- Role UI Regression Test mới.

Không tự động commit hoặc push.

Không sử dụng `git add .` một cách thiếu kiểm soát.

Trước khi tạo commit chính thức, phải review Git diff, kiểm tra secrets, xác định đúng danh sách file và chạy regression cần thiết.

## 9.3. Giới hạn nghiệm thu

Mobile Role UI R1 đã PASS TypeScript, Lint và Automated Tests.

Chưa xác nhận:

- Giao diện mới trên Redmi Note 11.
- Toàn bộ sáu vai trò trên bản R1.
- Tám tiêu chí FAIL trước đây của nhân viên vận hành đã được khắc phục hoàn toàn.
- Toàn bộ nghiệp vụ Mobile.
- Camera và GPS thực tế.
- Android Release Build.

Không sử dụng 475/475 automated tests làm bằng chứng thay thế Device Acceptance.

---

# 10. QA05 SESSION R2

Công cụ:

`WaveHouse-QA05-Session-R2.cjs`

Mục tiêu: Khởi tạo môi trường QA Mobile độc lập và bổ sung dữ liệu nghiệp vụ còn thiếu trong phiên trước.

## 10.1. Dữ liệu dự kiến

- Sáu tài khoản chính.
- Tài khoản ngoài phạm vi để kiểm tra RBAC.
- Catalog nguyên liệu, sản phẩm và công thức.
- Kho bếp và tồn kho.
- Phiếu nhập nguyên liệu.
- Dữ liệu mẻ pha chế.
- Lịch bán hàng ca sáng và chiều.
- Nhiệm vụ Bếp.
- Nhiệm vụ Kho.
- Nhiệm vụ Giao hàng.
- Chuyến giao được phân công.
- Chuyến giao đã hoàn tất.
- Hồ sơ sai lệch G6.
- Chứng từ G7 chờ duyệt.
- Chứng từ G8 chờ duyệt.

Trạng thái Session R2:

`PREPARED — RUNTIME NOT YET VERIFIED`

Không khẳng định dữ liệu bổ sung đã được tạo thành công trước khi nhận log thực tế.

## 10.2. Tài khoản QA

| Email | Vai trò |
|---|---|
| counter@example.invalid | Nhân viên quầy |
| store@example.invalid | Nhân viên cửa hàng |
| ops@example.invalid | Nhân viên vận hành |
| area@example.invalid | Quản lý khu vực |
| gm@example.invalid | Quản lý tổng |
| admin@example.invalid | Quản trị viên |
| foreign@example.invalid | Tài khoản kiểm tra ngoài phạm vi |
| foreignmanager@example.invalid | Quản lý kiểm tra ngoài phạm vi |

Mật khẩu QA được tạo trong phiên chạy và hiển thị tại Terminal.

Không lưu mật khẩu QA vào README.

## 10.3. Khởi động Backend QA

Terminal 1:

```powershell
node "$env:USERPROFILE\Downloads\WaveHouse-QA05-Session-R2.cjs" "D:\code\DoAn\WaveHouseManagement" "D:\tools\postgresql18\pgsql\bin" "$env:USERPROFILE\Documents"
```

Chỉ tiếp tục khi xuất hiện:

```text
MANUAL_OPERATIONS_READBACK=PASS
MANUAL_FIXTURE=PASS
QA05_SESSION=READY
QA_API_BASE_URL=http://127.0.0.1:<PORT>/api
```

Giữ nguyên Terminal 1 đang hoạt động.

Không nhấn Enter vì thao tác này sẽ đóng phiên QA và dọn dẹp Database tạm thời.

## 10.4. Khởi động Mobile QA

Mở Terminal 2 độc lập.

Nhập địa chỉ API mới từ Terminal 1:

```powershell
$api = Read-Host "Nhap QA API moi"
```

Sau khi nhập địa chỉ, chạy:

```powershell
& {
    $ErrorActionPreference = "Stop"

    if ($api -notmatch '^http://127\.0\.0\.1:(\d{1,5})/api$') {
        throw "STOP: INVALID_QA_API"
    }

    $port = [int]$Matches[1]

    if ($port -lt 1 -or $port -gt 65535 -or $port -eq 8081) {
        throw "STOP: INVALID_API_PORT"
    }

    $health = Invoke-RestMethod "http://127.0.0.1:$port/health" -TimeoutSec 5

    if ($health.status -ne "ok") {
        throw "STOP: BACKEND_NOT_READY"
    }

    $adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"

    & $adb reverse tcp:8081 tcp:8081
    if ($LASTEXITCODE -ne 0) {
        throw "STOP: ADB_FAILED"
    }

    & $adb reverse "tcp:$port" "tcp:$port"
    if ($LASTEXITCODE -ne 0) {
        throw "STOP: ADB_FAILED"
    }

    & $adb reverse --list

    Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"

    $env:EXPO_PUBLIC_API_BASE_URL = $api
    $env:EXPO_NO_DOTENV = "1"
    $env:EXPO_OFFLINE = "1"

    Remove-Item Env:EXPO_NO_CLIENT_ENV_VARS -ErrorAction SilentlyContinue

    Write-Host "QA_API=$api" -ForegroundColor Green

    & ".\node_modules\.bin\expo.cmd" start --localhost --port 8081 --clear
}
```

Chỉ sử dụng địa chỉ loopback của Backend QA.

Không sử dụng Production API trong quá trình kiểm thử nghiệp vụ QA.

## 10.5. Mở ứng dụng Android

Terminal 3:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081" -p host.exp.exponent
```

Điện thoại phải tiếp tục kết nối USB.

## 10.6. Kết thúc phiên QA

- Dừng Metro bằng Ctrl+C tại Terminal 2.
- Nhấn Enter tại Terminal 1 để đóng Session.
- Kiểm tra API Cleanup và Database Cleanup.
- Không dừng các tiến trình PostgreSQL hoặc Backend không thuộc phiên QA.

---

# 11. CÔNG VIỆC TIẾP THEO — QA-05

## 11.1. Nghiệm thu lại sáu vai trò

| Thứ tự | Vai trò | Trạng thái |
|---|---|---|
| 1 | Nhân viên vận hành | PENDING |
| 2 | Nhân viên quầy | PENDING |
| 3 | Nhân viên cửa hàng | PENDING |
| 4 | Quản lý khu vực | PENDING |
| 5 | Quản lý tổng | PENDING |
| 6 | Quản trị viên | PENDING |

Ưu tiên nhân viên vận hành vì đây là vai trò phát hiện nhiều vấn đề nhất trước bản R1.

Đối với mỗi vai trò, kiểm tra:

- Trang chủ.
- Công việc.
- Camera.
- Lịch sử.
- Tài khoản.
- Tiêu đề và phạm vi.
- Menu được phép.
- Menu không được phép.
- Khả năng mở màn hình.
- Dữ liệu được cấp quyền.
- Chặn truy cập ngoài phạm vi.
- Chuyển đổi tài khoản.
- Không giữ dữ liệu của phiên cũ.
- Giao diện và thao tác trên điện thoại thật.

Các tiêu chí chưa có dữ liệu hoặc điều kiện kiểm thử phải đánh dấu NOT_RUN, không tự động đánh dấu PASS.

## 11.2. Nghiệp vụ Mobile

Cần kiểm thử thực tế:

- Báo cáo bán hàng.
- Nhận hàng.
- Kiểm kê.
- Phê duyệt kiểm kê.
- Nhập nguyên liệu.
- Mẻ pha chế.
- Chuyến giao.
- Xác nhận giao nhận.
- Lịch làm việc.
- Đăng ký lịch rảnh.
- Phê duyệt G6/G7/G8 theo quyền.
- Tra cứu Catalog.
- Đổi mật khẩu.
- Logout và Login lại.

Không mở rộng chức năng tạo yêu cầu G7/G8 trên Mobile nếu chưa có yêu cầu thay đổi phạm vi.

## 11.3. Camera & GPS

- Camera Permission.
- Location Permission.
- Permission Denied Handling.
- Chụp ảnh thực tế.
- GPS thực tế.
- Timestamp.
- Logo thương hiệu.
- Evidence Preview.
- Evidence Upload.
- Evidence Retrieval.
- SHA256 Integrity.
- Evidence Record Scope.
- Retry khi có lỗi.
- Xử lý mất kết nối.
- Không truy cập ảnh ngoài quyền.

Không sử dụng ảnh fixture làm bằng chứng Camera/GPS thực tế đã PASS.

---

# 12. QA-06 — SECURITY & PRODUCTION READINESS

| Mã | Nội dung | Trạng thái |
|---|---|---|
| SEC-01 | Authentication Security | PENDING |
| SEC-02 | Authorization & RBAC | PENDING |
| SEC-03 | API Data Scope | PENDING |
| SEC-04 | Token & Session Security | PENDING |
| SEC-05 | Password Security | PENDING |
| SEC-06 | Input Validation | PENDING |
| SEC-07 | SQL Injection Protection | PENDING |
| SEC-08 | File Upload Security | PENDING |
| SEC-09 | Evidence Integrity | PENDING |
| SEC-10 | CORS Configuration | PENDING |
| SEC-11 | HTTPS & TLS | PENDING |
| SEC-12 | Environment Variables | PENDING |
| SEC-13 | Secrets & Credentials | PENDING |
| SEC-14 | Database Access Control | PENDING |
| SEC-15 | Prisma Migration History | PENDING |
| SEC-16 | Database Schema Drift | PENDING |
| SEC-17 | Server Startup & Health | PENDING |
| SEC-18 | Backup & Restore | PENDING |
| SEC-19 | AI Service Security | PENDING |
| SEC-20 | Production Configuration | PENDING |

Cần kiểm tra và xác nhận việc thay thế credentials Aiven từng bị lộ nếu chưa thực hiện.

Không ghi thông tin bí mật vào báo cáo kiểm thử.

Các kết quả bảo mật từ QA trước có thể tái sử dụng làm bằng chứng lịch sử, nhưng phải đánh giá lại trên mã nguồn và cấu hình triển khai cuối.

---

# 13. QA-07 — FINAL REPAIR & REGRESSION

- Tổng hợp toàn bộ lỗi còn tồn tại.
- Xác định mức độ nghiêm trọng.
- Xác định nguyên nhân gốc.
- Sửa Backend, Web, Mobile hoặc Database nếu cần.
- Bổ sung Regression Tests.
- Hoàn tất ca Thursday Positive Registration.
- Hoàn thành các ca nghiệp vụ còn NOT_RUN.
- Chạy lại Backend TypeScript và tests.
- Chạy lại Web TypeScript, build và tests.
- Chạy lại Mobile TypeScript, lint và tests.
- Kiểm tra Migration.
- Kiểm tra RBAC.
- Kiểm thử lại các nghiệp vụ bị ảnh hưởng.
- Kiểm thử lại Android.
- Review Git diff.
- Kiểm tra secrets.
- Chuẩn bị báo cáo nghiệm thu cuối.

**Trạng thái: PENDING.**

---

# 14. QA-08 — WAVEHOUSE V2 ACCEPTANCE

Điều kiện nghiệm thu:

- Sáu vai trò hoạt động đúng.
- Web UI hoạt động đúng.
- Mobile UI hoạt động đúng.
- Hoàn thành các quy trình nghiệp vụ WF01–WF16 theo phạm vi đã thống nhất.
- Phân quyền Backend và phạm vi dữ liệu được xác minh.
- Không còn lỗi nghiêm trọng chưa xử lý.
- Camera, GPS và Evidence được kiểm thử thực tế.
- Database nhất quán.
- AI và B7 fallback được xác minh theo phạm vi.
- Backup/Restore được kiểm chứng.
- Security & Production Readiness hoàn tất.
- Final Regression đạt.
- Tài liệu vận hành đầy đủ.
- Các giới hạn còn lại được ghi rõ và được chủ dự án chấp nhận.
- Chủ dự án phê duyệt phát hành.

Không tuyên bố AI2, AI4 hoặc AI5 đã hoạt động trên Production chỉ dựa vào mocked tests, fixture hoặc B7 fallback.

**Trạng thái: PENDING.**

---

# 15. PRODUCTION PREPARATION & DEPLOYMENT

Chỉ thực hiện sau khi QA-08 được phê duyệt.

## 15.1. Production Preparation

- Review mã nguồn cuối.
- Review nhánh `test`.
- Chuẩn bị commit và pull request.
- Xác minh Git SHA triển khai.
- Backup PostgreSQL Production.
- Kiểm tra Restore trên môi trường độc lập.
- Kiểm tra Migration History.
- Kiểm tra Schema Drift.
- Chuẩn bị Migration Plan.
- Chuẩn bị Rollback Plan.
- Kiểm tra database credentials.
- Kiểm tra Aiven CA Certificate.
- Kiểm tra Render Environment Variables.
- Kiểm tra Vercel Configuration.
- Kiểm tra Production CORS.
- Phê duyệt triển khai.

## 15.2. Production Deployment

- Merge `test` vào `main` sau phê duyệt.
- Thực hiện migration theo kế hoạch đã phê duyệt.
- Deploy Backend trên Render.
- Deploy Web trên Vercel.
- Xác minh Database Aiven.
- Xác minh runtime Git SHA.
- Kiểm tra tương thích giữa Backend, Database và Web.

Thứ tự migration và deployment phải tuân thủ kế hoạch tương thích dữ liệu thực tế.

Không tự động chạy destructive migration, seed hoặc database reset.

## 15.3. Production Verification

- Backend Health.
- HTTPS.
- Vercel Rewrite.
- Database Connection.
- Prisma Migration.
- Authentication.
- Six Role RBAC.
- Web UI.
- Mobile API.
- Server Logs.
- Business Workflow.
- AI và fallback.
- Production Acceptance.

**Trạng thái: PENDING — V2 NOT DEPLOYED.**

---

# 16. ANDROID APK RELEASE

## 16.1. Cấu hình hiện tại

| Hạng mục | Giá trị |
|---|---|
| Application Name | ĐỘC LẬP CÀ PHÊ |
| Package Name | vn.doclapcoffee.wavehouse |
| Version | 2.0.0 |
| Version Code | 1 — cần xác nhận khi Release |
| Platform | Android |
| Distribution | Internal APK |
| Google Play | Không triển khai giai đoạn đầu |
| App Store | Không triển khai giai đoạn đầu |

Cần kiểm tra lại App Icon và Splash Screen theo logo thương hiệu mới nhất của ĐỘC LẬP CÀ PHÊ.

Không mặc định logo hiện tại trong source đã là logo được chủ dự án phê duyệt cuối cùng.

## 16.2. Release Build

- Cấu hình Production API qua HTTPS.
- Kiểm tra Release Environment.
- Kiểm tra Android Permissions.
- Kiểm tra App Icon.
- Kiểm tra Splash Screen.
- Kiểm tra Package Name.
- Kiểm tra Version Code.
- Chuẩn bị Android Signing Keystore.
- Bảo quản signing credentials an toàn.
- Build Signed APK.
- Verify APK Signature.
- Tạo APK SHA256 Checksum.
- Lưu Release Metadata.

## 16.3. APK Acceptance

Ứng dụng sau khi cài APK phải hoạt động độc lập:

- Không yêu cầu Expo Go.
- Không yêu cầu Metro.
- Không yêu cầu VS Code.
- Không yêu cầu máy tính.
- Không yêu cầu USB.
- Kết nối Backend Production qua Internet.
- Hoạt động qua Wi-Fi.
- Hoạt động qua dữ liệu di động.
- Đăng nhập và đăng xuất.
- Đổi mật khẩu.
- Sáu vai trò.
- Nghiệp vụ Mobile.
- Camera và GPS.
- Evidence Upload.
- Khởi động lại ứng dụng.
- Kiểm tra cập nhật APK.

## 16.4. Internal Distribution

- Phân phối APK đã ký cho nhân viên.
- Hướng dẫn cài đặt.
- Hướng dẫn sử dụng theo vai trò.
- Quản lý phiên bản.
- Quản lý cập nhật APK.
- Bảo quản khóa ký.
- Tiếp nhận lỗi thực tế.
- Bảo trì và nâng cấp.

**Trạng thái: PENDING — APK NOT BUILT.**

---

# 17. DESIGN SYSTEM & BRAND IDENTITY

Tiếp tục sử dụng nhận diện thương hiệu ĐỘC LẬP CÀ PHÊ.

| Thành phần | Màu sắc |
|---|---|
| Primary Burgundy | #5B070D |
| Accent Orange | #D64027 |
| Cream | #F0DCBC |
| Warm Background | #FBF6EE |
| Main Text | #242424 |
| Border | #E8E0D5 |
| White | #FFFFFF |

Yêu cầu:

- Đồng nhất Web và Mobile.
- Nội dung người dùng bằng tiếng Việt.
- Giao diện rõ ràng theo từng vai trò.
- Ưu tiên thao tác nghiệp vụ.
- Không hiển thị chức năng không được cấp quyền.
- Không tạo dữ liệu giả trên Dashboard.
- Không để chữ tràn màn hình hoặc che nút.
- Kiểm tra trên điện thoại Android thực tế.
- Sử dụng logo thương hiệu cuối cùng được phê duyệt.

---

# 18. FINAL MASTER ROADMAP

| STT | Giai đoạn | Trạng thái hiện tại |
|---:|---|---|
| 01 | Development Part 1–4 | IMPLEMENTED |
| 02 | Repair R1–R4 | IMPLEMENTED |
| 03 | Completion A | IMPLEMENTED |
| 04 | Completion B | IMPLEMENTED |
| 05 | Completion C | IMPLEMENTED |
| 06 | Completion D — R1 | IMPLEMENTED |
| 07 | Feature Freeze | REMOVED |
| 08 | QA-01 Full Regression | PASS ON PREVIOUS SOURCE |
| 09 | QA-02 PostgreSQL Migration | PASS 21/21 |
| 10 | QA-03 HTTP & RBAC | PASS 54/55 — 1 NOT_RUN |
| 11 | QA-04A Business Smoke | PASS 49/49 |
| 12 | QA-04B Business Smoke | PASS 50/50 |
| 13 | QA-04C Business Smoke | PASS 53/53 |
| 14 | QA-04C Backend Repair R1 | PASS |
| 15 | QA-05.1 Android Preflight | PASS |
| 16 | QA-05.2 Device Connection | PASS |
| 17 | QA-05.3 Mobile Runtime | PASS ON PRE-R1 SOURCE |
| 18 | Mobile Role UI Completion R1 | IMPLEMENTED |
| 19 | Mobile R1 Typecheck | PASS |
| 20 | Mobile R1 Lint | PASS |
| 21 | Mobile R1 Regression | PASS 475/475 |
| 22 | QA Session R2 | PREPARED |
| 23 | QA-05.4 Six Role Acceptance | IN_PROGRESS |
| 24 | QA-05.5 Mobile Business QA | PENDING |
| 25 | QA-05.6 Camera & GPS | PENDING |
| 26 | QA-06 Security & Production Readiness | PENDING |
| 27 | QA-07 Final Repair & Regression | PENDING |
| 28 | QA-08 V2 Acceptance | PENDING |
| 29 | Production Preparation | PENDING |
| 30 | Production Backup & Restore | PENDING |
| 31 | Production Migration | PENDING |
| 32 | Production Deployment | PENDING |
| 33 | Production Verification | PENDING |
| 34 | Android Release Configuration | PENDING |
| 35 | Signed APK Build | PENDING |
| 36 | APK Acceptance | PENDING |
| 37 | Internal Distribution | PENDING |
| 38 | Version Management | PENDING |

---

# 19. HANDOVER — CURRENT CHECKPOINT

## Đã hoàn thành

- Phát triển các nhóm chức năng chính WaveHouse V2.
- Completion A/B/C/D.
- QA-01 Full Regression trên mã nguồn trước các bản vá.
- QA-02 PostgreSQL Migration Smoke.
- QA-03 với một ca chưa chạy.
- QA-04A/B/C Business Smoke.
- Backend QA-04C Repair R1.
- Kết nối Redmi Note 11.
- Mobile Runtime và đăng nhập trước bản R1.
- Cài đặt Mobile Role UI Completion R1.
- Mobile TypeScript.
- Mobile Lint.
- Mobile Regression 475/475.

## Chưa hoàn thành

- Thursday Positive Registration.
- Xác minh QA Session R2.
- Nghiệm thu lại sáu vai trò sau bản Mobile R1.
- Mobile Business Workflow Acceptance.
- Camera và GPS thực tế.
- Nghiệm thu toàn bộ nghiệp vụ WF01–WF16.
- QA-06.
- QA-07.
- QA-08.
- Production V2 Deployment.
- Signed Android APK Release.

## Next Action

1. Khởi động `WaveHouse-QA05-Session-R2.cjs`.
2. Xác nhận Backend QA và dữ liệu fixture R2.
3. Khởi động Metro sử dụng địa chỉ QA mới và `--clear`.
4. Mở ứng dụng trên Redmi Note 11.
5. Đăng nhập `ops@example.invalid`.
6. Kiểm tra Trang chủ, Công việc, Camera, Lịch sử và Tài khoản.
7. Kiểm thử lại các tiêu chí FAIL của nhân viên vận hành.
8. Kiểm thử năm vai trò còn lại.
9. Tiếp tục Mobile Business Workflow Acceptance.
10. Tiếp tục Camera & GPS Acceptance.
11. Hoàn tất QA-05.
12. Thực hiện QA-06, QA-07 và QA-08.
13. Chuẩn bị và triển khai Production sau phê duyệt.
14. Build Signed Android APK.
15. Nghiệm thu APK độc lập.
16. Phân phối APK nội bộ.

---

**CURRENT PHASE:** CONSOLIDATED QA

**CURRENT TASK:** QA-05.4 — MOBILE ROLE ACCEPTANCE

**LATEST PATCH:** MOBILE ROLE UI COMPLETION R1

**MOBILE TYPECHECK:** PASS

**MOBILE LINT:** PASS

**MOBILE AUTOMATED TESTS:** 475/475 PASS

**QA SESSION R2:** PREPARED — RUNTIME NOT VERIFIED

**ANDROID R1 ACCEPTANCE:** PENDING

**PRODUCTION V2:** NOT DEPLOYED

**PRODUCTION RELEASE:** NOT APPROVED

**SIGNED APK:** NOT BUILT

**FEATURE FREEZE:** REMOVED

**NEXT TASK:** START QA SESSION R2 AND VERIFY ALL SIX MOBILE ROLES

**FINAL TARGET:** WaveHouse Management V2 hoạt động chính thức trên Web, Backend, Database Production và ứng dụng Android APK độc lập dành cho toàn bộ nhân viên ĐỘC LẬP CÀ PHÊ.

<!-- END WAVEHOUSE-CHECKPOINT-20261210-MOBILE-ROLE-UI-R1 -->

---


---

<!-- BEGIN WAVEHOUSE-ROOT-CHECKPOINT-20261210-APK-R1 -->
## CHECKPOINT 10/12/2026 — ANDROID APK BUILT, PRODUCTION LOGIN PENDING

Checkpoint này cập nhật trạng thái mới hơn các checkpoint trước đó; giữ nguyên lịch sử phát triển và QA. Mục tiêu hiện tại: đưa Android vào vận hành nội bộ sớm, phát triển iOS sau. Không yêu cầu Google Play Console; không khôi phục Feature Freeze.

### 1. Tiến độ xác nhận

| Công việc | Trạng thái | Ghi chú |
|---|---|---|
| QA01 | PASS theo lần chạy trước R1 | 1.067 lượt kiểm thử tự động, không phải 1.067 nghiệp vụ đã nghiệm thu |
| QA02 | PASS local | 21/21 migration trên PostgreSQL kiểm thử, chưa phải Production |
| QA03 | 54 PASS / 0 FAIL / 1 NOT_RUN | Còn đăng ký lịch tuần trong khung giờ thứ Năm |
| QA04A/B-R1/C-R1 | 152/152 PASS | 49 + 50 + 53 kiểm thử HTTP nghiệp vụ; chưa thay thế nghiệm thu UI |
| Mobile Role UI R1 | IMPLEMENTED | Installer đã sửa 52 file, TypeScript/Lint PASS, 475/475 test PASS, 19 suites |
| QA05 trước R1 | PARTIAL | Quầy 12/12 PASS, cửa hàng 14/14 PASS, vận hành 8 PASS / 8 FAIL / 1 NOT_RUN |
| QA05 sau R1 | PENDING | Chưa có kết quả nghiệm thu sáu vai trò; không mặc định các lỗi trước R1 đã hết |
| EAS Project | PASS | `@doclapgroup/wavehouse` |
| Build Archive R2 | PASS sàng lọc | 165 file, chỉ mobile-app và .easignore ở root; kiểm tra tên file và mẫu secrets không phát hiện |
| Android Keystore | CREATED | EAS tạo trên cloud; chưa xác nhận sao lưu độc lập |
| Signed Android APK | BUILD_FINISHED | EAS build hoàn tất, CLI đã tải file |
| Emulator WaveHouse_API36 | FAIL / DEFERRED | Lỗi khởi động emulator sau build; không làm mất APK |
| Redmi Note 11 | INSTALL + LAUNCH PASS | Chủ dự án xác nhận đã tải, cài và truy cập giao diện |
| Production login trên Redmi | FAIL | Chưa có thông báo lỗi chi tiết; chưa xác định nguyên nhân |
| QA06 / QA07 / QA08 | PENDING | Bảo mật, regression cuối và nghiệm thu |
| Database / Backend / Web Production V2 | PENDING | Chưa có bằng chứng triển khai/đồng bộ V2 |
| Phát hành cho nhân viên | BLOCKED | Chờ xử lý đăng nhập và nghiệm thu tối thiểu |
| iOS | DEFERRED | Chủ dự án quyết định phát triển sau |

### 2. Thông tin bản APK đầu tiên

- Tên ứng dụng: Độc Lập Cà Phê.
- Phiên bản cấu hình: `2.0.0`, Android `versionCode: 1` (cần đối chiếu metadata APK thực tế).
- Android package: `vn.doclapcoffee.wavehouse`.
- Expo account: `leo_tran`; organization: `doclapgroup`; slug: `wavehouse`.
- Project ID: `7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839`.
- EAS CLI: `28.2.0`; profile `internal`; environment được resolve: `preview`; build type `apk`.
- Build ID: `f79cdecf-beb9-447a-99ee-c7205a94cb7e`.
- Build dashboard: https://expo.dev/accounts/doclapgroup/projects/wavehouse/builds/f79cdecf-beb9-447a-99ee-c7205a94cb7e
- Tên lưu APK đề xuất: `DocLapCoffee-V2.0.0.apk`; chưa có SHA256/certificate fingerprint hoặc vị trí file APK lưu trữ lâu dài được xác nhận.
- API cấu hình trong EAS: `https://wavehousemanagement.onrender.com/api`.
- Archive R2: `C:\Users\ADMIN\Documents\WaveHouse-EAS-Clean-R2-20261210-111844`.
- Log: `ARCHIVE_FILES=165`, `SECRET_PATTERN_SCAN=PASS`, `Created keystore`, `Compressed project files 3s (759 KB)`, `Uploaded to EAS`, `Computed project fingerprint`, `Build finished`.
- Lỗi emulator: `WaveHouse_API36 exited with non-zero code: 1` sau khi build hoàn tất và tải app. Không cần khắc phục emulator để nghiệm thu điện thoại thật.

APK là release candidate, chưa được phê duyệt dùng dữ liệu nghiệp vụ thật. Không suy ra rằng Backend V2 đã deploy chỉ vì APK build thành công.

### 3. Blocker hiện tại: không đăng nhập được trên APK

Đã xác nhận: ứng dụng cài và mở trên Redmi; đăng nhập không thành công. Chưa biết HTTP status, thông báo UI, tài khoản dùng thử, trạng thái health endpoint hoặc log Backend tương ứng. Các giả thuyết gồm Backend cũ không tương thích, hồ sơ workforce thiếu, sai tài khoản Production, lỗi mạng/TLS hoặc lỗi xác thực. Chưa kết luận nguyên nhân.

Bước tiếp theo chỉ đọc, không sửa Production:

```powershell
curl.exe -i --max-time 90 "https://wavehousemanagement.onrender.com/health"
curl.exe -i --max-time 90 "https://wavehousemanagement.onrender.com/api/health"
```

- Kiểm tra tài khoản Production hợp lệ trên Web và đối chiếu lỗi Mobile (không gửi mật khẩu/token, che dữ liệu cá nhân). Tài khoản fixture local không mặc định tồn tại trên Aiven.
- Đối chiếu request đăng nhập, response status/body đã che thông tin nhạy cảm, API contract, runtime commit Render và schema thực tế theo quyền được cấp. Một health endpoint trả 404 không tự chứng minh toàn bộ Backend bị lỗi.
- Nếu lỗi thuộc Backend/Database và API Mobile hiện tại tương thích sau sửa, không cần build APK mới. Nếu lỗi thuộc client/config hoặc contract cần đổi, sửa có kiểm thử rồi phát hành APK versionCode cao hơn.
- Không reset, seed, db push, chạy migration Production khi chưa phê duyệt và chưa có backup/khả năng restore.

### 4. Hướng tới phát hành nội bộ

1. Chẩn đoán login; xác minh phiên bản Backend/Web và schema Production.
2. Kiểm tra regression và bảo mật thiết yếu, phân quyền sáu vai trò, dữ liệu chéo phạm vi; rà soát lỗi QA05 còn lại.
3. Chuẩn bị backup Aiven và xác nhận phương án restore; kiểm tra migration history, kế hoạch triển khai/rollback; xử lý credentials đã từng lộ nếu chưa thực hiện.
4. Sau phê duyệt, triển khai Backend V2 trên Render và Web V2 trên Vercel từ source/commit được kiểm soát, theo thứ tự tương thích migration. Xác minh HTTPS, API, CORS, runtime version, dữ liệu và phân quyền.
5. Kiểm tra bản APK độc lập trên Redmi (không Metro/Expo Go/USB), login, các nghiệp vụ thiết yếu, Camera/GPS/evidence và đồng bộ Web–Mobile. Dữ liệu test Production phải được phê duyệt và kiểm soát.
6. Kiểm tra metadata, chữ ký, SHA256; lưu APK/release notes và backup keystore an toàn. Thử cập nhật tại chỗ trước khi triển khai bản cập nhật cho nhân viên.
7. Pilot nội bộ rồi phân phối APK qua kênh được kiểm soát khi đủ điều kiện. Sau phát hành tiếp tục cải tiến Android; iPhone để giai đoạn sau.

### 5. Quy định repo / Production

- Repo local `D:\code\DoAn\WaveHouseManagement`, nhánh làm việc theo checkpoint trước: `test`, nhánh Production: `main`; xác minh lại Git status trước khi triển khai.
- Web: https://wavehouse-web-iota.vercel.app/ ; Backend: https://wavehousemanagement.onrender.com/ ; Mobile API: https://wavehousemanagement.onrender.com/api ; DB: Aiven PostgreSQL (`wavehouse_dev` là Production theo cấu hình trước đó, không nhầm với DB QA local).
- Không tự động commit, push, merge hoặc deploy. Không `git add .`, reset/clean phá hủy dữ liệu, bỏ xác minh TLS hoặc upload secrets.
- `.easignore` ở root đã được dùng cho build thành công; lưu lại quy tắc `!/mobile-app` (không dấu `/` cuối). Không thay đổi phạm vi build nếu chưa cần; kiểm tra lại archive mỗi lần mã nguồn thay đổi.
- Hướng dẫn build/cập nhật APK chi tiết: `mobile-app/README.md`, checkpoint cùng ngày.

**CURRENT CHECKPOINT:** `APK_BUILD=PASS | PHYSICAL_INSTALL=PASS | APP_LAUNCH=PASS | PRODUCTION_LOGIN=FAIL | PRODUCTION_V2=PENDING | RELEASE=BLOCKED | IOS=DEFERRED`.

**NEXT TASK:** Diagnose Production login on Redmi Note 11; prepare controlled Production V2 deployment. Không build lại APK hoặc sửa emulator chỉ vì lỗi hiện tại.

<!-- END WAVEHOUSE-ROOT-CHECKPOINT-20261210-APK-R1 -->

<!-- BEGIN WAVEHOUSE-V21-TEACHER-FEEDBACK-20261214 -->
# WaveHouse V2.1 — Kế hoạch nâng cấp sau phản biện đồ án

> ĐỘC LẬP CÀ PHÊ | Kế hoạch cập nhật ngày 14/12/2026
>
> **Trạng thái: PROPOSED — Chờ chủ dự án duyệt.** Đây là phần bổ sung vào README hiện tại, không thay thế lịch sử phát triển, các checkpoint và kết quả QA trước đó. Chưa triển khai thay đổi mã nguồn, Database hay dịch vụ.

## 1. Mục tiêu và phạm vi đã xác nhận

WaveHouse tiếp tục phát triển trên nền tảng quản lý vận hành chuỗi F&B hiện có. Phiên bản V2.1 tập trung giải quyết feedback của giảng viên bằng một bản nâng cấp MVP có thể kiểm thử và trình diễn trong **4 ngày**, với **ngân sách phát sinh mục tiêu 0 đồng**.

| Feedback / yêu cầu | Giải pháp V2.1 | Ưu tiên |
|---|---|---|
| Bảo mật thời gian, vị trí camera; tham khảo nguyên lý điểm danh của e-HUTECH | Secure Capture: các phiên chụp theo nghiệp vụ, mã phiên Server, GPS, geofence và nhật ký xác minh | P0 |
| AI phải học từ dữ liệu, nhận mục tiêu và phản hồi để tạo lộ trình cá nhân hóa; không chỉ RAG | Adaptive Operations Planner: Ridge Regression hiện có + bộ lập kế hoạch theo điểm bán + ghi nhận kết quả và tái huấn luyện có kiểm soát | P0 |
| Có tính năng mới, sử dụng và chế biến API bên ngoài | Weather Intelligence: chuyển thời tiết theo giờ thành chỉ số rủi ro theo ca và đề xuất chuẩn bị hàng | P0 |
| Quan tâm chi phí và tính ứng dụng thực tế | Tính giá vốn theo công thức, đơn giá nhập; so sánh chi phí của các phương án vận hành; thử nghiệm tại điểm bán được phép | P0 cho tính toán cơ bản; P1 cho báo cáo mở rộng |
| URL có chữ ChatGPT | Xóa tham số `utm_source=chatgpt.com`; giữ nguyên tên miền Vercel hiện tại | P0 |
| Nhóm sinh viên không có kinh phí bổ sung | Không mua domain, không mua API AI, không nâng gói hosting; có phương án chạy local | Ràng buộc bắt buộc |
| Chỉ còn 4 ngày để hoàn tất và rà soát | Cắt giảm phạm vi, tận dụng code/model đã có; ngày cuối dành cho QA và trình diễn | Ràng buộc bắt buộc |

P0: bắt buộc cho bản trình diễn MVP. P1: chỉ thực hiện nếu P0 đã đạt và còn nguồn lực. Không tuyên bố sản phẩm đã sẵn sàng vận hành thương mại chỉ dựa trên kết quả demo.

## 2. Hiện trạng và tài sản tái sử dụng

- Web (Vite/React): `https://wavehouse-web-iota.vercel.app/`.
- Backend: Render, `https://wavehousemanagement.onrender.com/`; PostgreSQL Aiven, database `wavehouse_dev`.
- Mobile: Expo/React Native Android APK nội bộ; iOS không thuộc phạm vi 4 ngày.
- AI Service: Python, FastAPI; đã chạy local tại `127.0.0.1:8010`, có model artifact và xác thực `X-WaveHouse-AI-Key`.
- Repo local: `D:\code\DoAn\WaveHouseManagement`; nhánh làm việc đã dùng trước đây là `test`, cần xác minh lại trước khi sửa.
- Dữ liệu Demo Aiven đã nghiệm thu: 58 bảng, 18 tài khoản, 5 điểm bán, 22 nguyên liệu, 12 công thức Demo kích hoạt, 447 báo cáo đã duyệt/450 ca, 5.358 dòng bán hàng, 45.268 ly, doanh thu giả lập 1.124.083.000đ, 3 phiếu nhập, 9 mẻ sản xuất, 139 biến động kho điểm bán.
- Mô hình Ridge Regression hiện có: 6.480 dòng bán hàng giả lập trong 180 ngày, 72 mô hình, 23 đặc trưng, 1.872 dự báo trên tập kiểm thử 26 ngày. Model artifact chưa được xác nhận sẵn sàng Production.
- WAPE tập giả lập, theo `metrics.json`: g 9,90% (baseline 19,56%), ml 11,36% (baseline 19,71%), piece 9,65% (baseline 19,48%). Đây là kết quả thực nghiệm đã ghi nhận, không phải chỉ tiêu chắc chắn trên dữ liệu thật.
- Backup ngày 13/12/2026: `WaveHouse-Demo-Final-20261213-133526/wavehouse_dev.dump`, `pg_restore --list` PASS; chưa thử phục hồi đầy đủ trên DB riêng. Không đưa file dump, secrets hoặc dữ liệu nhân viên lên GitHub.

### 2.1. Giới hạn đã biết

- Mô hình hiện có chỉ bao phủ 2 điểm bán giả lập; định danh trong registry không mặc định trùng ID nghiệp vụ của 5 điểm bán.
- Dữ liệu bán hàng Demo chưa ghi nhận tiêu hao thực tế vào sổ kho. Dự báo tồn đủ 30 ngày không phải bằng chứng rằng cửa hàng thật còn đủ hàng.
- Công thức lịch sử, chi phí thực tế, quyền sử dụng ảnh và tọa độ cần được xác minh. Không biến dữ liệu giả lập thành dữ liệu thật bằng cách đổi nhãn.
- Backend Render không truy cập được AI chạy ở `127.0.0.1` trên máy cá nhân. Login/QA Mobile, Web, AI tích hợp phải kiểm tra lại ở commit thực tế.
- Tài liệu này đã đối chiếu bản lưu source ngày 09/12/2026, README checkpoint ngày 10/12 và `metrics.json`; chưa xác minh HEAD Git hay cấu hình deployment hiện hành.

## 3. WH21-01 — Sửa URL (P0, xử lý ngay ngày 1)

### 3.1. Xác định đúng nguyên nhân

Ảnh minh họa của chủ dự án cho thấy URL:

```text
https://wavehouse-web-iota.vercel.app/?utm_source=chatgpt.com
```

Phần sau dấu `?` là query parameter dùng để ghi nhận nguồn truy cập, có thể được gắn khi mở liên kết từ ChatGPT. Nó không phải tên miền của WaveHouse, không chứng minh website được tạo bởi ChatGPT và không phải lỗi cấu hình domain Vercel. Chưa xác minh chính xác thành phần nào đã gắn tham số trong lần truy cập cụ thể.

**URL chuẩn tiếp tục sử dụng:**

```text
https://wavehouse-web-iota.vercel.app/
```

### 3.2. Cách sửa

1. Dùng URL chuẩn trong README, slide, QR, tài liệu nhóm và bookmark; copy trực tiếp chuỗi URL sạch vào thanh địa chỉ.
2. Kiểm tra source và cấu hình redirect có tự thêm tham số hay không. Nếu không có, vẫn bổ sung xử lý tự động xóa đúng tham số UTM gây vấn đề ngay khi Web khởi động.
3. Với Vite/React hiện tại, điểm tích hợp đề xuất là `web/src/main.tsx`, trước `createRoot(...).render(...)`. Đoạn dưới là thiết kế tham khảo, chưa sửa repo:

```ts
const url = new URL(window.location.href);
if (url.searchParams.get('utm_source') === 'chatgpt.com') {
  url.searchParams.delete('utm_source');
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`,
  );
}
```

Không xóa toàn bộ query string, không xóa tham số nghiệp vụ, không làm hỏng deep link, token callback hay hash, không đổi domain, không cần DNS và không phát sinh chi phí. Không đưa token vào URL hoặc log khi test.

**Nghiệm thu:** URL có UTM được làm sạch; truy cập URL sạch không thay đổi; URL có query nghiệp vụ và hash vẫn giữ nguyên các giá trị; refresh, login, điều hướng và API proxy Vercel hoạt động; không có vòng lặp redirect. Nếu mở từ ChatGPT và tham số bị gắn lại, Web vẫn tự làm sạch sau khi load. Không cam kết xóa dấu vết attribution ở log truy cập ban đầu.

## 4. WH21-02 — Secure Capture: các phiên chụp nghiệp vụ (P0)

### 4.1. Tận dụng hệ thống Camera hiện có

Source ngày 09/12/2026 đã có `mobile-app/src/field/timestamp/TimestampCameraScreen.tsx`, `location.ts`, `stamp.model.ts`, và `backend/src/services/evidence.service.ts`. Camera chụp trực tiếp, lấy GPS foreground, khóa metadata khi chụp; Backend kiểm tra thời gian do thiết bị báo, độ mới GPS, tính SHA-256 từ ảnh, kiểm tra ảnh trùng theo target và cung cấp thời gian nhận từ Server. Thời gian thiết bị hiện chưa phải thời gian đáng tin cậy tuyệt đối. Phiên chụp nghiệp vụ, geofence và tín hiệu chống GPS giả cần bổ sung/kiểm tra ở HEAD hiện tại.

Học nguyên lý phiên điểm danh theo tài khoản, thời gian, địa điểm và phiên nghiệp vụ từ ứng dụng trường HUTECH; không tuyên bố biết thuật toán chống giả mạo nội bộ của trường.

### 4.2. Danh sách phiên chụp cần hỗ trợ

Tạo một cơ chế phiên chụp dùng chung, không viết sáu màn Camera riêng. Mỗi phiên gắn với nhân viên, điểm bán, ngày kinh doanh và ca đã phân công; số ảnh tối thiểu đề xuất là 1, có thể cấu hình sau.

| Mã loại phiên (đề xuất) | Tên hiển thị | Mục đích / bằng chứng | Điều kiện nghiệp vụ đề xuất |
|---|---|---|---|
| `ARRIVAL` | Chụp thời gian đến | Ghi nhận thời điểm nhân viên tới | Trước hoặc trong khung giờ đầu ca; ghi nhận đến trễ, không sửa giờ |
| `CHECK_IN` | Check-in địa điểm | Xác nhận hiện diện tại điểm bán | Sau ARRIVAL; GPS trong vùng điểm bán |
| `STOP_ACCEPTING_CUSTOMERS` | Xác nhận ngưng nhận khách | Ghi nhận thời điểm ngưng phục vụ khách mới | Sau CHECK_IN, theo giờ kết thúc phục vụ của điểm bán |
| `END_SHIFT_ICE` | Chụp thùng đá cuối buổi | Bằng chứng tình trạng đá cuối ca | Giai đoạn cuối ca, trước khi vệ sinh thùng đá |
| `CLEANUP` | Chụp sau vệ sinh và dọn dẹp | Bằng chứng vệ sinh, sắp xếp khu vực | Sau các bước cuối buổi theo quy trình cửa hàng |
| `CHECK_OUT` | Check-out | Ghi nhận rời điểm bán / kết thúc ca | Sau các phiên bắt buộc cuối ca |

Có thể thêm loại phiên khác (giao nhận hàng, kiểm kê, sự cố) bằng cấu hình; giữ các chức năng evidence hiện có. Quy trình trên là đề xuất cần chủ dự án xác nhận: có ca không đóng cửa, ca bàn giao, ca ở kho hoặc nhân viên được đổi điểm bán. Không bắt buộc mọi loại phiên đối với mọi vai trò/ca. ARRIVAL và CHECK_IN là hai sự kiện riêng theo yêu cầu; có thể liên kết nhưng không âm thầm gộp.

Luồng nhân viên cửa hàng đóng ca mẫu:

```text
ARRIVAL → CHECK_IN → làm việc trong ca → STOP_ACCEPTING_CUSTOMERS
        → END_SHIFT_ICE → CLEANUP → CHECK_OUT
```

Màn hình Mobile hiển thị checklist phiên bắt buộc, trạng thái từng phiên, thời gian xác minh và nút chụp tiếp. Web quản lý có bảng lọc theo ngày, ca, điểm bán, nhân viên, loại phiên và trạng thái. Không tự xác nhận hình ảnh đã vệ sinh sạch hoặc thùng đá đúng số lượng chỉ dựa vào GPS/hash; quản lý kiểm tra nội dung ảnh.

### 4.3. Luồng xác thực kỹ thuật

1. Nhân viên chọn loại phiên; Backend xác thực tài khoản, vai trò, phân công và điểm bán. Server tạo challenge ngẫu nhiên, dùng một lần, gắn với `userId`, `branchId`, ca, ngày kinh doanh, loại phiên và hạn sử dụng.
2. Mobile lấy GPS mới ở foreground, nhận thông tin độ chính xác và cờ mock nếu nền tảng hỗ trợ; chụp trực tiếp qua Camera. Hiển thị metadata đã khóa; không sử dụng ảnh thư viện cho ảnh xác minh.
3. Mobile gửi challenge, ảnh và metadata về Backend qua HTTPS, kèm phiên đăng nhập. Không gửi API key AI hoặc secret Backend xuống client.
4. Backend kiểm tra quyền, challenge hết hạn/chưa dùng, điều kiện nghiệp vụ, tọa độ, khoảng cách Haversine, GPS freshness, tín hiệu mock và SHA-256 tự tính từ bytes nhận được.
5. Ghi ảnh/bằng chứng, kết quả xác minh và tiêu thụ challenge trong giao dịch nhất quán; unique/idempotency chống replay và ghi trùng khi retry. Khi lỗi lưu ảnh không đánh dấu phiên hoàn tất.
6. Quản lý xem kết quả; trường hợp mất mạng, sai số cao, thiếu GPS hoặc trường hợp ngoại lệ chuyển `PENDING_REVIEW`, không tự đánh dấu xác minh. Duyệt ngoại lệ phải có người duyệt, lý do và timestamp; không sửa dữ liệu gốc.

### 4.4. Chính sách kỹ thuật đề xuất (cấu hình, không coi là quy định đã chốt)

| Chính sách | Giá trị MVP |
|---|---|
| Hạn challenge | 120 giây từ Server; ảnh nhận trong hạn hoặc phải xử lý ngoại lệ |
| GPS freshness | Tối đa 30 giây tại lúc chụp; thời gian GPS là tín hiệu thiết bị báo |
| Bán kính geofence | Mặc định 100 m, tùy tọa độ và khảo sát từng điểm bán |
| Sai số GPS | Tối đa 50 m; ưu tiên đạt `distance + accuracy <= radius` |
| Múi giờ nghiệp vụ | `Asia/Ho_Chi_Minh`; lưu UTC, hiển thị giờ Việt Nam |
| Tọa độ chuẩn | Quản lý xác nhận tại từng điểm bán; không đoán từ địa chỉ |
| Dữ liệu vị trí | Chỉ thu khi người dùng chủ động thực hiện phiên; không theo dõi nền |
| Trạng thái | `VERIFIED`, `PENDING_REVIEW`, `REJECTED`; lưu riêng kết quả duyệt ngoại lệ |

Thời gian Server phát hành challenge và nhận ảnh tạo ra khoảng thời gian xác thực; không chứng minh tuyệt đối thời điểm shutter. SHA-256 kiểm tra toàn vẹn bytes sau nhận, không chứng minh ảnh chưa bị chỉnh trước khi gửi. Cờ mock location không phát hiện được mọi trường hợp thiết bị can thiệp. Không yêu cầu Play Integrity, dịch vụ bản đồ trả phí, nhận diện khuôn mặt hoặc liveness AI trong 4 ngày.

### 4.5. Thiết kế dữ liệu và API (đề xuất, chưa phải contract đã triển khai)

- Tái sử dụng bảng evidence và phân quyền hiện có; bổ sung entity phiên chụp/metadata xác minh nếu schema hiện tại không đáp ứng. Migration additive, không xóa dữ liệu cũ, không nâng cấp ảnh cũ thành VERIFIED.
- Các trường cần lưu: `captureType`, `userId`, `branchId`, `businessDate`, `shift`, `issuedAt`, `expiresAt`, `usedAt`, `deviceCapturedAt`, `serverReceivedAt`, `latitude`, `longitude`, `accuracyMeters`, `distanceMeters`, `mockSignal`, `sha256`, `verificationStatus`, `reasonCodes`; tham chiếu evidence và nhật ký review. Chỉ lưu hash của challenge nếu phù hợp; không ghi token vào log.
- API dự kiến: `POST /api/capture-sessions`, `POST /api/capture-sessions/:id/complete`, `GET /api/capture-sessions`, endpoint review riêng cho quản lý. Đối chiếu router và contract hiện hữu trước khi đặt tên thật.
- RBAC: nhân viên chỉ tạo/xem phiên của mình trong phạm vi được phân công; quản lý khu vực/cửa hàng chỉ xem phạm vi được cấp; kiểm tra quyền ở Backend, không chỉ ẩn nút Web.
- Bảo vệ ảnh và tọa độ nhân viên: giới hạn người xem, không URL ảnh công khai, có chính sách thời gian lưu/xóa được phê duyệt; không thu ảnh của khách hoặc thông tin cá nhân không cần thiết.

**Nghiệm thu P0:** đủ 6 loại phiên trên cùng workflow, ít nhất một ca mẫu hoàn tất trên Android; đúng/sai GPS, sai số cao, hết hạn, replay, sai ca/điểm bán, đổi đồng hồ, mất mạng, không quyền xem ảnh đều có kết quả đúng; Web hiển thị bằng chứng thật từ Backend. Nếu tín hiệu mock không khả dụng, lưu UNKNOWN, không tuyên bố đã chống GPS giả hoàn toàn.

## 5. WH21-03 — Adaptive AI: dự báo và lập lộ trình vận hành cá nhân hóa (P0)

### 5.1. Mục tiêu

Giữ Machine Learning thực sự, không biến hệ thống thành chatbot/RAG. Cá nhân hóa theo từng điểm bán và mục tiêu do người quản lý nhập. AI dự báo nhu cầu từ dữ liệu đã học; một bộ lập kế hoạch xác định phương án theo ngân sách và nguồn lực; kết quả người dùng cung cấp trở thành dữ liệu phản hồi để đánh giá và tái huấn luyện. Không mô tả AI là có ý thức hoặc tự suy nghĩ như con người.

```text
Dữ liệu bán hàng đã xác thực + lịch sử theo ca + công thức
   → Feature engineering → Ridge Regression → dự báo nhu cầu
   → Mục tiêu + ngân sách + tồn kho + giới hạn vận hành
   → Bộ lập kế hoạch → phương án riêng cho từng điểm bán
   → Quản lý chọn/chỉnh kế hoạch → ghi nhận kết quả thực tế
   → Đánh giá sai số → tái huấn luyện → so sánh model mới/cũ
   → Chỉ kích hoạt model mới nếu đạt tiêu chí
```

### 5.2. Phạm vi thực hiện trong 4 ngày

- Giữ artifact Ridge đã train và pipeline hiện có; không xây LLM, RAG, deep learning hay hệ thống AutoML mới.
- Chọn 2 điểm bán có series phù hợp để demo AI đã train (dự kiến HS-1, HS-2, cần kiểm tra mapping trong registry). Không gán model của điểm này sang điểm khác một cách tùy tiện. 3 điểm còn lại có thể hiển thị baseline SQL 30 ngày với nhãn `BASELINE`, không giả mạo dự báo ML.
- Web cho quản lý chọn điểm bán, ngày/ca, mục tiêu (ưu tiên giảm thiếu hàng, hao hụt hoặc giới hạn chi phí), ngân sách nguyên liệu, tồn kho xác nhận và nhân sự nếu có dữ liệu năng lực. Không yêu cầu mục tiêu tăng doanh thu phải đạt bằng mọi giá.
- Backend gọi AI Service; AI trả dự báo từng nguyên liệu/ca, `modelVersion`, nguồn dữ liệu, thời điểm dự báo và cảnh báo. Không dùng đơn giá/quantity chưa xác thực mà không gắn nhãn Demo.
- Bộ lập kế hoạch MVP: tạo ít nhất 2 phương án (tiết kiệm/tiêu chuẩn hoặc mức dự trữ khác nhau), tính lượng chuẩn bị từ nhu cầu dự báo, tồn khả dụng, giá vốn và ngân sách; xếp hạng phương án khả thi, báo rõ khi không đủ ngân sách. Có thể dùng thuật toán xác định/linear programming nhỏ nếu đủ dữ liệu; đây là lớp quyết định, tách biệt với mô hình đã học. Không tự động tạo đơn nhập, phân ca hay thay đổi tồn kho.
- Hiển thị lý do đề xuất bằng số liệu đầu vào, giới hạn bị vi phạm, dự báo theo ca và chi phí; không cần LLM trả lời văn bản.

### 5.3. Vòng phản hồi và tự học có kiểm soát

| Giai đoạn | Yêu cầu |
|---|---|
| Ghi kế hoạch | Lưu dự báo ban đầu, model version, mục tiêu, phương án đề xuất và lựa chọn quản lý |
| Nhận kết quả | Ghi sản lượng thực tế đã duyệt (hoặc dữ liệu mô phỏng có nhãn), chi phí/hao hụt nếu có, phản hồi chấp nhận/chỉnh/từ chối |
| Tạo dữ liệu học | Ghép dự báo với kết quả theo điểm bán/ngày/ca; tránh trùng, loại dữ liệu không hợp lệ, không dùng feedback chấp nhận làm nhãn nhu cầu thật |
| Tái huấn luyện | Chạy Python local theo lệnh, giữ pipeline và holdout theo thời gian; lưu artifact version mới |
| Kiểm thử | So sánh MAE/WAPE theo đơn vị, cùng holdout; không rò rỉ dữ liệu sau thời điểm dự báo |
| Kích hoạt | Chỉ thay model khi đạt tiêu chí đã xác định; lưu bản cũ để rollback, không tự ghi đè model đang phục vụ |

Trong 4 ngày phải trình diễn được một lượt train/retrain có tái lập trên dữ liệu kiểm thử có nhãn, kể cả khi chưa có đủ dữ liệu vận hành thật. Không cam kết hệ thống sẽ tự học liên tục 24/7. Feedback thực tế thiếu thì lưu lại để tích lũy; chỉ chạy model mới trên demo hoặc giữ model cũ. Dữ liệu thật không đủ điều kiện thì không dùng để tuyên bố độ chính xác thật.

**Nghiệm thu P0:** hiển thị kết quả từ model artifact thật; 2 điểm bán/mục tiêu khác nhau có phương án khác nhau hợp lý; ngân sách không khả thi được cảnh báo; feedback lưu được; có lệnh retrain, báo cáo model trước/sau và quyết định giữ/thay minh bạch. Nếu kết quả mới không tốt hơn, giữ model cũ vẫn là đúng thiết kế. Không gọi kết quả baseline hay quy tắc thời tiết là ML.

## 6. WH21-04 — Weather Intelligence: API bên ngoài được chế biến thành thông tin nghiệp vụ (P0)

### 6.1. Lý do chọn

Điểm bán cà phê, đặc biệt quầy ngoài trời, có thể chịu ảnh hưởng của mưa và nắng nóng. Thời tiết là nguồn dữ liệu ngoài có thể lấy miễn phí cho mục đích đồ án phi thương mại. Chỉ dùng một API bên ngoài trong 4 ngày, tránh mở rộng sang bản đồ định tuyến, giá hàng hóa và nhiều nguồn khác.

Nguồn: [Open-Meteo Forecast API](https://open-meteo.com/en/docs). Backend lấy dữ liệu theo tọa độ điểm bán đã xác nhận, múi giờ Việt Nam, dùng nhiệt độ, lượng mưa và xác suất mưa theo giờ. Không truyền tọa độ GPS nhân viên hoặc dữ liệu cá nhân đến API thời tiết.

### 6.2. Chế biến dữ liệu (MVP)

```text
Open-Meteo → kiểm tra schema / cache / thời điểm lấy dữ liệu
           → tổng hợp theo giờ mở cửa và ca của từng điểm bán
           → chỉ số mưa, nhiệt độ, giờ rủi ro cao
           → kết hợp dự báo nhu cầu + kiểu điểm bán + tồn kho
           → cảnh báo / phương án chuẩn bị hàng / chi phí chênh lệch
```

- Tổng hợp xác suất mưa cao nhất, tổng lượng mưa, nhiệt độ trung bình/cực đại theo ca. Phân biệt xác suất mưa từng giờ và xác suất mưa cả ca; không cộng phần trăm xác suất mưa.
- Xếp mức rủi ro minh họa theo ngưỡng cấu hình: ví dụ xác suất mưa theo giờ từ 70% trở lên → cảnh báo ca có giờ rủi ro cao. Đây là quy tắc cảnh báo, không phải kết quả học ML.
- Kết hợp dự báo ML với rủi ro thời tiết để trình bày phương án chuẩn bị bình thường và phương án thận trọng do quản lý điều chỉnh/duyệt. Ví dụ: giảm lượng bán thành phẩm chuẩn bị nếu có nguy cơ nhu cầu giảm; phải ghi rõ tỷ lệ điều chỉnh là giả định kịch bản nếu chưa có model đã học thời tiết. Không tự đặt mưa làm giảm doanh thu 22% rồi gọi là AI.
- Hiển thị nguồn, giờ cập nhật, độ mới, forecast vs scenario; khi API lỗi dùng cache còn hạn (đề xuất 30–60 phút) hoặc báo dữ liệu chưa khả dụng. Có timeout/retry hữu hạn; không gọi API mỗi lần render. Dữ liệu cache cũ phải đánh dấu STALE.
- Giai đoạn sau: nếu đủ lịch sử doanh thu và thời tiết phù hợp, bổ sung đặc trưng thời tiết, kiểm thử ablation có/không weather và so sánh holdout. Chỉ dùng thông tin thời tiết đã có tại thời điểm dự báo; không dùng thời tiết thực tế tương lai trong kiểm thử.

**Nghiệm thu P0:** lấy API thật ít nhất một lần; hiển thị dữ liệu tổng hợp đúng ca; hai điều kiện thời tiết cho ra cảnh báo/phương án khác nhau; có test lỗi API; kết quả tạo thêm giá trị nghiệp vụ, không chỉ là widget thời tiết. Nếu dùng dữ liệu fixture cho kịch bản mưa/nắng thì ghi rõ `SIMULATED`.

## 7. WH21-05 — Chi phí và tính ứng dụng (P0 cơ bản)

### 7.1. Chi phí kinh doanh

Tận dụng `warehouse_receipts`, `warehouse_receipt_items`, `production_batches`, đầu vào/đầu ra sản xuất, công thức pha chế, báo cáo bán hàng và kiểm kê đã có.

| Chỉ số | Công thức MVP / điều kiện |
|---|---|
| Đơn giá nguyên liệu | Giá bình quân gia quyền của các dòng nhập đã POSTED trong phạm vi xác định: Σ(quantity × unit_cost) / Σ(quantity). Đây là đơn giá tham chiếu, không mặc định là phương pháp kế toán hàng tồn chính thức |
| Đơn giá bán thành phẩm | Tổng giá trị đầu vào mẻ / sản lượng đầu ra cùng đơn vị; chỉ dùng mẻ có thể xác định đầu ra, không đếm trùng giá nguyên liệu gốc và bán thành phẩm |
| Giá vốn định mức một ly | Σ(lượng nguyên liệu theo công thức × đơn giá tham chiếu), gồm bao bì có trong recipe |
| Lãi gộp ước tính | Doanh thu thuần − giá vốn định mức theo sản lượng bán |
| Chi phí chênh lệch kiểm kê | Số lượng thiếu đã duyệt × đơn giá tham chiếu; hiển thị riêng để tránh đếm hai lần |
| Điểm hòa vốn | Chi phí cố định / (giá bán đơn vị − biến phí đơn vị), chỉ tính khi có đủ chi phí và số dư đảm phí dương |
| So sánh phương án AI | Chi phí chuẩn bị theo phương án chuẩn − chi phí phương án đề xuất; không mặc định khoản chênh là tiết kiệm thực tế |

P0: tính giá vốn một số sản phẩm/size, lãi gộp ước tính và chi phí hai phương án AI. P1: chi phí nhân công, mặt bằng, điện nước, giao hàng và điểm hòa vốn (chỉ khi có số liệu thực tế hoặc nhập giả định có nhãn). Không xây module kế toán đầy đủ trong 4 ngày.

- Dùng hóa đơn hoặc bảng giá do chủ dự án cung cấp, ghi ngày, đơn vị và nguồn. Không bịa chi phí thực. Nếu chỉ có đơn giá seed, toàn bộ kết quả mang nhãn DEMO/ESTIMATE.
- Thiếu đơn giá hoặc đơn vị không tương thích phải báo thiếu, không gán giá 0 rồi tuyên bố có lãi. Không ghi nhận tiêu hao giả lịch sử để làm đẹp số liệu tồn kho.
- Trong MVP, AI dùng tồn kho xác nhận do quản lý cung cấp hoặc dữ liệu Demo có cảnh báo; sửa nghiệp vụ tiêu hao bán hàng đầy đủ và snapshot công thức lịch sử là công việc sau 4 ngày, trừ khi code hiện tại đã có và chỉ cần bật theo đúng quy trình.

### 7.2. Thử nghiệm thực tế

Thử trên một điểm bán được chủ dự án cho phép: nhân viên thử các phiên Camera, quản lý mở Web xem kết quả; đối chiếu 1–2 công thức với giá nhập được phép sử dụng; chạy một kế hoạch AI theo dữ liệu demo hoặc dữ liệu thật đủ điều kiện. Không yêu cầu thu thập nhiều ngày kinh doanh để tuyên bố hiệu quả. Ghi nhận thời gian thao tác, phản hồi và lỗi thực tế; phân biệt kết quả pilot và kịch bản minh họa ROI.

## 8. Ngân sách: mục tiêu không phát sinh chi phí

| Thành phần | Phương án 0 đồng / điều kiện | Dự phòng |
|---|---|---|
| Domain | Giữ `wavehouse-web-iota.vercel.app` | Không mua domain |
| Web | Giữ Vercel hiện tại trong phạm vi gói được phép dùng cho đồ án | Vite local nếu quota/deployment không khả dụng |
| Backend | Tận dụng Render hiện tại nếu còn free/quota và được phép | Node.js local |
| AI Service | Python/FastAPI/Ridge chạy CPU, không mua GPU, không gọi API ChatGPT | Local cùng Backend; chỉ thử Render free nếu quota/RAM đủ |
| Database | Giữ Aiven hiện tại nếu gói đang sử dụng không phát sinh thêm phí | PostgreSQL local, restore bản backup vào DB riêng; không reset Aiven |
| Weather | Open-Meteo free phi thương mại; cache và giới hạn số lần gọi | Cache/fixture ghi nhãn hoặc phương án không có dữ liệu thời tiết |
| GPS / camera | Dùng quyền thiết bị, Haversine, Expo và cơ chế evidence hiện có | Kiểm thử Android thật; không mua Google Maps/Play Console |
| APK | Dùng EAS free còn quota nếu phù hợp hoặc Android SDK/Gradle local đã cấu hình | Expo/dev build chỉ phục vụ test nếu chưa tạo được APK mới; ghi rõ hạn chế |
| Ảnh | Tận dụng storage evidence hiện có với dung lượng ảnh giới hạn, test ít ảnh | Local demo; không mua dịch vụ lưu trữ mới |

Không bật gói trả phí, thêm phương thức thanh toán hoặc kích hoạt dịch vụ có khả năng phát sinh phí khi chưa được chủ dự án duyệt. Mục tiêu 0đ là **chi phí bổ sung cho đồ án**, không phải khẳng định mọi dịch vụ hiện tại đều miễn phí hoặc đủ tài nguyên.

Vercel Hobby và Open-Meteo free có điều kiện phi thương mại; Render free có giới hạn tài nguyên/cold start và không bảo đảm production. Cần kiểm tra gói Aiven/Render/Vercel/EAS thực tế ngay ngày 1. Khi dùng thương mại tại ĐỘC LẬP CÀ PHÊ, phải đánh giá lại giấy phép, chi phí hạ tầng và yêu cầu bảo mật. Không lách điều khoản dịch vụ.

### 8.1. Kiến trúc demo không phát sinh chi phí

Ưu tiên giữ Web/Backend hiện tại nếu có thể kết nối AI free an toàn và ổn định. Backend phải gọi AI qua URL thực sự truy cập được; giữ `WAVEHOUSE_AI3_SHARED_KEY` ở Server. Không gọi AI localhost từ Render, không công khai port máy cá nhân hoặc nhúng secret vào bundle Web.

Phương án dự phòng chắc chắn hơn cho buổi trình diễn: Web + Backend + AI + PostgreSQL local trên máy nhóm (hoặc Backend/AI local và Aiven nếu kết nối phù hợp); Android test qua cấu hình LAN/dev được kiểm soát nếu cần. URL Vercel vẫn giữ nguyên, nhưng không tuyên bố AI đã tích hợp trên Vercel nếu chỉ demo local. Chuẩn bị sẵn artifact, seed demo, backup và video ngắn nếu cần đối phó lỗi mạng; video không thay thế kiểm thử thật.

## 9. Roadmap 4 ngày (14–17/12/2026, nếu bắt đầu ngày 14/12)

Đây là lịch phân bổ theo deadline của chủ dự án, không phải cam kết chắc chắn mọi tính năng Production hoàn thành trong 4 ngày. Nếu ngày duyệt thay đổi, dịch chuyển lịch tương ứng; không kéo dài phạm vi thành 21 ngày.

| Ngày | Công việc trọng tâm | Kết quả bàn giao / điều kiện qua ngày |
|---|---|---|
| **Ngày 1 — 14/12** | Chốt scope, rà soát Git/DB/deploy/quota, sửa URL; xác nhận login Web/Mobile; thiết kế phiên Camera, migration/API, chuẩn bị tọa độ điểm bán; kiểm tra artifact AI | URL sạch; môi trường test chạy; schema/API contract chốt; danh sách phiên và chính sách chụp được duyệt; artifact nạp được |
| **Ngày 2 — 15/12** | Backend challenge/geofence/RBAC, Mobile checklist 6 phiên, Web xem ảnh; nhóm AI làm planner và feedback song song; nhóm Web tính giá vốn | Luồng Camera end-to-end trên Android, test replay/sai vị trí/sai giờ; AI trả forecast thật và phương án cơ bản; tính giá vốn mẫu |
| **Ngày 3 — 16/12** | Kết nối AI–Backend–Web, API thời tiết và tổng hợp theo ca, retrain/evaluation, xử lý ngoại lệ, hoàn thiện chi phí; chuẩn bị APK nếu cần | Demo AI cá nhân hóa + feedback + so sánh model; Weather API tạo cảnh báo/phương án; tích hợp chạy được ở môi trường đã xác định |
| **Ngày 4 — 17/12** | Feature freeze, regression, kiểm thử bảo mật, kiểm thử Android/Web, pilot nhỏ, backup/rollback, tài liệu và rehearsal | Báo cáo PASS/FAIL/NOT_RUN, bản demo có thể chạy lại, video dự phòng, README cập nhật, không còn lỗi P0 chặn trình diễn hoặc có fallback được ghi rõ |

### 9.1. Phân công song song

- Mobile: checklist phiên chụp, Camera, GPS, trạng thái và build/test Android.
- Backend/Data: challenge, geofence, RBAC, migration, API evidence, giá vốn, backup và regression.
- AI: mapping series, planner, feedback, retrain/evaluation, weather integration.
- Web: URL cleanup, UI evidence, AI planner, weather, cost; QA có thể chia cho cả nhóm.

Vai trò là đề xuất, chưa biết số lượng người và thời gian khả dụng. Nếu nhóm ít người, làm theo thứ tự P0 và cắt P1; không dồn toàn bộ QA sang phút cuối.

### 9.2. Quy tắc cắt phạm vi nếu không đủ thời gian

1. Bỏ đổi domain, iOS, Play Integrity, nhận diện khuôn mặt, tracking nền, tối ưu tuyến giao hàng, chatbot/RAG, deep learning, mô hình mới LightGBM, tự động phân ca và kế toán toàn diện.
2. Giữ 6 loại phiên Camera dùng chung, tối giản UI; giữ xác thực Server, RBAC và kiểm tra replay. Không bỏ bảo mật để kịp demo.
3. Giữ mô hình Ridge, tối đa 2 điểm bán ML có mapping hợp lệ; các điểm còn lại baseline. Retrain theo lệnh thay vì scheduler/MLOps tự động.
4. Weather API chỉ một nguồn, tổng hợp theo ca, một chỉ số rủi ro và phương án so sánh. Không train weather model nếu dữ liệu không đủ.
5. Giá vốn cơ bản và chi phí phương án; hoãn module P&L đầy đủ và tiêu hao lịch sử. Dùng local nếu online bị giới hạn free; ghi rõ điều chưa nghiệm thu.

## 10. Checklist nghiệm thu bắt buộc

| ID | Hạng mục | Điều kiện PASS | Trạng thái ban đầu |
|---|---|---|---|
| URL-01 | URL sạch | Xóa đúng UTM, giữ domain/query/hash khác, login/API không lỗi | PENDING |
| CAM-01 | Phiên nghiệp vụ | Hiển thị đủ 6 loại, phân công đúng ca, hoàn tất ca mẫu trên thiết bị | PENDING |
| CAM-02 | Thời gian | Challenge Server có hạn, sai giờ/phiên hết hạn không tự VERIFIED | PENDING |
| CAM-03 | Vị trí | GPS trong vùng hợp lệ; ngoài vùng, thiếu GPS, sai số cao bị từ chối hoặc review | PENDING |
| CAM-04 | Toàn vẹn | Replay/challenge dùng lại và ảnh trùng được xử lý; hash Server khớp | PENDING |
| CAM-05 | Phân quyền | Không tạo/xem ảnh trái quyền; ngoại lệ có lý do và người duyệt | PENDING |
| CAM-06 | Ngoại lệ | Mất mạng, mock signal/UNKNOWN, retry và lỗi upload có trạng thái trung thực | PENDING |
| AI-01 | Học từ dữ liệu | Forecast sử dụng artifact thật, modelVersion và mapping được xác minh | PENDING |
| AI-02 | Cá nhân hóa | Thay đổi điểm bán/mục tiêu/ngân sách làm thay đổi phương án phù hợp | PENDING |
| AI-03 | Phản hồi | Lưu kế hoạch, lựa chọn, kết quả và nhãn nguồn dữ liệu | PENDING |
| AI-04 | Tái huấn luyện | Chạy lại được, báo cáo MAE/WAPE cùng holdout, chọn/giữ model có lý do | PENDING |
| EXT-01 | API ngoài | Fetch thật, tổng hợp theo ca, nguồn/giờ cập nhật, cache/fallback | PENDING |
| EXT-02 | Chế biến dữ liệu | Cảnh báo và phương án nghiệp vụ thay đổi theo điều kiện; tách ML và rule | PENDING |
| COST-01 | Chi phí | Đối chiếu giá vốn mẫu, không sai đơn vị, ghi rõ actual/demo/estimate | PENDING |
| INT-01 | Tích hợp | Web–Backend–AI–DB chạy ở môi trường demo được khai báo | PENDING |
| QA-01 | Hồi quy | Login, phân quyền, báo cáo, kho, evidence cũ không bị phá vỡ | PENDING |
| QA-02 | An toàn | Backup mới, kiểm tra restore trên DB riêng nếu đủ điều kiện, rollback và không lộ secrets | PENDING |
| DEMO-01 | Thực tế | Một ca mẫu tại điểm bán được phép hoặc lab mô phỏng ghi rõ; checklist trình diễn đầy đủ | PENDING |

Mỗi test ghi commit, môi trường, ngày/giờ, kết quả quan sát, bằng chứng đã che thông tin nhạy cảm. `NOT_RUN` không được quy đổi thành PASS. Các chỉ số nghiệm thu SQL cũ vẫn có giá trị đối với dữ liệu cũ, không tự chứng minh thay đổi V2.1 đã chạy đúng.

## 11. Kịch bản báo cáo lại với giảng viên (đề xuất 6–8 phút)

1. Mở URL Vercel sạch, giới thiệu WaveHouse và bài toán quản lý chuỗi F&B.
2. Nhân viên chụp ARRIVAL/CHECK_IN ở điểm bán; thử một tình huống sai vị trí hoặc phiên hết hạn. Web quản lý hiển thị kết quả xác minh; trình bày checklist đóng ca và ảnh cuối buổi.
3. Chọn hai điểm bán hoặc hai mức ngân sách trên AI Planner, xem dự báo từ mô hình Ridge và phương án cá nhân hóa; minh họa cảnh báo khi ngân sách không đủ.
4. Ghi nhận một phản hồi/kết quả có nhãn, mở báo cáo retrain, so sánh model với baseline và giải thích vì sao giữ/thay model.
5. Lấy API thời tiết, trình bày dữ liệu theo ca, cảnh báo và phương án chuẩn bị hàng; so sánh chi phí theo hai phương án. Nêu rõ phần nào là dữ liệu live, ML, rule hoặc mô phỏng.
6. Trình bày giá vốn, lợi ích thực tế có thể đo, ngân sách hạ tầng phát sinh 0đ trong phạm vi đồ án và giới hạn khi triển khai thương mại.

## 12. Quy tắc triển khai và phê duyệt

- Kiểm tra `git status`, nhánh, HEAD và source thực tế; không tự động commit/push/merge/deploy trước khi được phép. Tạo nhánh tính năng hoặc checkpoint trên nhánh được duyệt, giữ lịch sử cũ.
- Backup trước migration, test trên DB local/riêng, migration additive có phương án rollback; không `db push` phá hủy dữ liệu, không sửa trigger append-only để vượt kiểm tra.
- Không thay đổi 447 báo cáo Demo đã duyệt, 5 phiếu kiểm kê và số dư kho đã đối soát chỉ để làm đẹp demo; dữ liệu V2.1 phải có marker và phạm vi rõ ràng.
- Không commit `.env`, password, token, API key, dump, ảnh nhân viên hoặc tọa độ nhạy cảm. Không tắt TLS để xử lý lỗi kết nối.
- Mỗi ngày chốt kết quả, ưu tiên lỗi P0; giữ ngày 4 cho QA, không thêm tính năng mới nếu chưa đạt P0.

### Phê duyệt trước khi bắt đầu

- [ ] Duyệt phạm vi 4 ngày và ngân sách phát sinh mục tiêu 0đ.
- [ ] Duyệt 6 loại phiên Camera, quy tắc ca và ngoại lệ; xác nhận tọa độ điểm bán được phép test.
- [ ] Duyệt sửa UTM, giữ nguyên URL Vercel.
- [ ] Duyệt AI Ridge + cá nhân hóa + feedback/retrain, 2 điểm bán ML cho MVP.
- [ ] Duyệt Open-Meteo + dữ liệu tổng hợp theo ca + phương án kinh doanh; phân biệt rule và ML.
- [ ] Duyệt chi phí cơ bản, nguồn số liệu thực tế được phép dùng hoặc nhãn DEMO.
- [ ] Duyệt phương án local nếu dịch vụ free không đáp ứng; không mua thêm dịch vụ.

**CURRENT CHECKPOINT:** `V21_PLAN=PROPOSED | DEADLINE=4_DAYS | ADDITIONAL_BUDGET_TARGET=0_VND | DOMAIN=UNCHANGED | IMPLEMENTATION=NOT_STARTED`.

**NEXT TASK (sau khi duyệt):** kiểm tra repo/commit và môi trường hiện hành, sửa UTM, chốt contract Secure Capture và bắt đầu P0 theo lịch ngày 1. Chưa phê duyệt thì không triển khai.

## 13. Tài liệu tham chiếu

Nguồn nội bộ đã xem trong lập kế hoạch: ảnh URL do chủ dự án gửi; `WaveHouse-V2-Current-Source-20261209_191718.zip` (Camera, evidence, AI internal API, Web entrypoint, Vercel config); `WaveHouse-README-Checkpoint-20261210.md`; `metrics.json`; các kết quả SQL và backup đã được chủ dự án báo cáo. Không xem các snapshot cũ là bằng chứng HEAD hiện hành.

Tài liệu kỹ thuật/điều kiện sử dụng bên ngoài (đối chiếu ngày 14/12/2026):

- [Open-Meteo API](https://open-meteo.com/en/docs), [Pricing & licensing](https://open-meteo.com/en/pricing) — free API cho mục đích phi thương mại, có giới hạn và không bảo đảm uptime.
- [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Fair Use Guidelines](https://vercel.com/docs/limits/fair-use-guidelines) — kiểm tra điều kiện sử dụng và quota.
- [Render Free](https://render.com/docs/free) — giới hạn free service, cold start và tài nguyên.
- [MDN URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams), [History.replaceState](https://developer.mozilla.org/en-US/docs/Web/API/History/replaceState) — xử lý query và URL phía client.
- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/), [Expo Camera](https://docs.expo.dev/versions/latest/sdk/camera/) — đối chiếu SDK thực tế trước khi dùng tín hiệu GPS mock và Camera.

<!-- END WAVEHOUSE-V21-TEACHER-FEEDBACK-20261214 -->
