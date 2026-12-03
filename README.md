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
