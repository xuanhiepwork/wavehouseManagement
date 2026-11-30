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
