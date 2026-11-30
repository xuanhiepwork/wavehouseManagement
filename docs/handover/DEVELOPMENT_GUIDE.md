# Hướng dẫn phát triển, chạy thử và xử lý sự cố

**Mốc:** 30/11/2026 · Hệ điều hành trong các log: **Windows / PowerShell**. Các lệnh là hướng dẫn **local development**, không phải kịch bản production deployment được phê duyệt.

## 1. Bước chuẩn bị

Đọc [README](../../README.md) và [Bảo mật Database](SECURITY_AND_DATABASE.md). Xác nhận quyền truy cập repository, `.env` theo hướng dẫn nhóm, phiên bản Node/Python và tài khoản thử nghiệm **qua kênh riêng**.

**Không copy thông tin đăng nhập** từ README cũ. Không dùng lệnh `npm audit fix --force` chỉ vì npm báo cảnh báo; phải đánh giá tác động dependency trước khi nâng cấp.

## 2. Chạy các dịch vụ

Mở **ba cửa sổ PowerShell khác nhau** khi cần Web, Backend và Mobile.

### Backend

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\backend"
npm ci
.\node_modules\.bin\prisma.cmd generate
npm run dev
```

Backend cục bộ trong các lần QA đã cấu hình qua `PORT=5001`, `HOST=127.0.0.1` và `CORS_ORIGIN` gồm origin Web/Expo thực tế. Không chạy migration trừ khi có kế hoạch database riêng.

### Web

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\web"
npm ci
npm run dev
```

Dùng địa chỉ mà Vite thông báo. Phiên cũ dùng `localhost:3000`; nếu Vite đổi cổng, cần cập nhật `CORS_ORIGIN` đúng origin mới và khởi động lại Backend.

### Mobile

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
npm ci
npm run typecheck
npm run lint
.\node_modules\.bin\expo.cmd start --tunnel --clear
```

Expo SDK 58 đã được sử dụng cùng `expo-media-library` trong vòng E.4.7. Không nâng cấp SDK/library tùy tiện trước khi QA hồi quy.

### AI Service

Có mã nguồn Python/FastAPI và môi trường ảo riêng; entrypoint và lệnh khởi động phải đọc từ `ai-service` trên repository thực tế. Không tự giả định service AI đã tích hợp đầy đủ hoặc lộ API Gemini ra client.

## 3. Kiểm tra nhanh trạng thái Backend

```powershell
curl.exe -i --max-time 10 "http://127.0.0.1:5001/api/auth/me"
```

**401 khi không có token = đúng kỳ vọng.** `401` không nói gì về tính đúng của database, phân quyền liên vai trò hoặc upload file.

Nếu Web bị lỗi `Failed to fetch`, kiểm tra preflight CORS theo origin **thực tế**:

```powershell
curl.exe -i -X OPTIONS `
  -H "Origin: http://localhost:3000" `
  -H "Access-Control-Request-Method: POST" `
  -H "Access-Control-Request-Headers: content-type" `
  "http://127.0.0.1:5001/api/auth/login"
```

`204` với `Access-Control-Allow-Origin` đúng origin là kết quả phù hợp cho preflight; sau đó vẫn phải kiểm tra luồng đăng nhập thực tế bằng account QA.

## 4. Phân biệt hai loại Tunnel

### 4.1. Cloudflare Quick Tunnel — Backend

Chỉ dùng khi cần một HTTPS API endpoint tạm thời để demo/QA và đã được phép công khai dịch vụ thử nghiệm:

```powershell
cloudflared tunnel --url http://127.0.0.1:5001
```

- Cloudflare cấp địa chỉ `https://<ten-ngau-nhien>.trycloudflare.com` **mỗi lần tạo mới**.
- Giữ terminal `cloudflared` đang chạy.
- DNS/QUIC báo precheck PASS **chưa đủ**; kiểm tra HTTPS trực tiếp:

```powershell
curl.exe -i --max-time 15 "https://<tunnel-dang-hoat-dong>.trycloudflare.com/api/auth/me"
```

`401` không có token là bình thường; lỗi DNS, 530/1033, 502 là nhánh khác cần xử lý. `NameResolutionFailure` **không được ghi thành PASS**.

- Khi domain đổi, cập nhật `mobile-app/.env.local`:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://<tunnel-dang-hoat-dong>.trycloudflare.com/api
```

- Chỉ sửa API base URL, không copy DB credentials vào Mobile. Khởi động lại Expo sau khi đổi `.env.local`.
- Quick Tunnel **không bảo đảm uptime**, không dùng làm tên miền production.

### 4.2. Expo Tunnel — Metro/Expo Go

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
.\node_modules\.bin\expo.cmd start --tunnel --clear
```

Expo sẽ đưa URL `exps://...on.expo.app` để ứng dụng điện thoại tải bundle. **Không thay URL Expo thành URL Cloudflare**.

## 5. Metro báo cổng 8081 đã được dùng

Chỉ xác định tiến trình, không dừng hàng loạt Node services:

```powershell
Get-NetTCPConnection -LocalPort 8081 -State Listen `
    -ErrorAction SilentlyContinue |
    Select-Object LocalAddress, LocalPort, OwningProcess
```

Với một PID tìm được (thay số thực tế):

```powershell
Get-CimInstance Win32_Process -Filter "ProcessId = <PID>" |
    Select-Object ProcessId, Name, CommandLine
```

Nếu đây chính xác là Expo Metro cũ, ưu tiên `Ctrl+C` trong terminal cũ. Chỉ `Stop-Process` đúng PID sau khi xác nhận. Không đụng Backend/Cloudflare đang chạy.

## 6. iPhone không mở được Expo Go hoặc không tải được dự án

1. Xác định **Expo Go không mở được**, hay **Expo Go mở được nhưng dự án không tải**.
2. Nếu dùng LAN, cả hai thiết bị cùng Wi-Fi; Safari trên iPhone thử `http://<LAN_IP_MAY_TINH>:8081/status`.
3. Máy tính trả `packager-status:running` **không** chứng minh iPhone truy cập được địa chỉ đó.
4. Kiểm tra quyền *Local Network* của Expo Go, Wi-Fi/VPN/router isolation, firewall Private.
5. Thử `expo start --tunnel --clear` khi LAN gặp vấn đề.
6. Nếu Expo Go yêu cầu tài khoản, đăng nhập cùng tài khoản Expo CLI/Expo Go; **không chia sẻ mật khẩu**.
7. Giữ Metro còn chạy khi quét QR; nếu có `Stopped server`, QR cũ không phải bằng chứng phiên hiện tại hoạt động.
8. Khi gặp màn hình lỗi đỏ, đối chiếu thông báo JavaScript và terminal Metro; không tự cập nhật toàn bộ dependencies.

## 7. iOS Camera, GPS và Album

- Camera trên Mobile có thể cần quyền Camera, GPS và quyền **thêm ảnh vào Photos**.
- Đã tích hợp `expo-media-library` trong giai đoạn E.4.7; phải kiểm tra quyền và file JPEG thực tế trên iPhone.
- Lưu JPEG vào **Photos** khác với **upload Evidence** lên Backend.
- GPS không khả dụng/không được cấp quyền không được hiển thị địa chỉ giả hoặc đánh dấu đã xác minh.
- Khi người dùng từ chối quyền, ứng dụng phải phản hồi phù hợp; chụp được một ảnh không đồng nghĩa tất cả case CAM đã PASS.

## 8. Kiểm tra build và lint

Mobile:

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
npm run typecheck
npm run lint
```

Backend:

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\backend"
.\node_modules\.bin\prisma.cmd generate
.\node_modules\.bin\tsc.cmd --noEmit
```

Trong log đã bàn giao: Mobile TypeScript PASS, lint **0 errors, 3 warnings** với `ReadonlyArray` ở các file `FieldFormControls.tsx`, `FieldFormFeedback.tsx`, `FieldFormLayout.tsx`. Các warning này cần lên kế hoạch sửa nhưng không phải lỗi build ngay lúc đó.

Các bước kiểm tra **không** thay thế integration/E2E tests.

## 9. Android debugging (tùy chọn)

Nếu thiết bị Android bật **Wireless Debugging**, có thể dùng ADB tương thích Android SDK. Địa chỉ IP, pairing port và connection port thay đổi theo thiết bị/phiên; **không dùng lại** ví dụ tĩnh trong README cũ.

```powershell
$adb = 'C:\Android\Sdk\platform-tools\adb.exe'
& $adb pair <IP_DIEN_THOAI>:<PAIR_PORT>
& $adb connect <IP_DIEN_THOAI>:<CONNECT_PORT>
& $adb devices -l
```

Không nhầm ADB pairing port với port kết nối. `adb reverse` chỉ cấu hình theo nhu cầu đã xác nhận và nên gỡ mapping thử nghiệm sau khi sử dụng.

## 10. Quy trình Git cho người cộng tác

README cũ dùng nhánh `main`, `test` và một số nhánh theo phạm vi công việc. **Phải xem cấu trúc nhánh đang dùng thật trước khi merge.** Không tự chạy `git merge backend` nếu chưa biết quy định nhánh hiện tại.

Quy ước đề xuất:

| Prefix | Khi dùng | Ví dụ |
|---|---|---|
| `feature/` | Thêm tính năng | `feature/mobile-history` |
| `fix/` | Sửa lỗi | `fix/mobile-camera-safe-area` |
| `refactor/` | Đổi cấu trúc, giữ hành vi | `refactor/backend-inventory` |
| `chore/` | Cấu hình/bảo trì | `chore/backend-eslint` |
| `docs/` | Tài liệu | `docs/readme-handover` |
| `tests/` | Kiểm thử | `tests/evidence-rbac` |

Kiểm tra status, thay đổi và `.gitignore` trước commit. **Không commit** `node_modules/`, virtualenv, `.env*`, logs QA chứa thông tin nhạy cảm, bản backup Database hay ảnh thật. Không đưa credentials vào commit message.

## 11. Tài liệu, công cụ và scripts đặc biệt

- `backend/docs/postgresql-runtime-audit.md`: tài liệu runtime PostgreSQL nếu có trong branch được nhận.
- `backend/prisma/schema.prisma`: nguồn schema thực tế.
- `backend/package.json`, `web/package.json`, `mobile-app/package.json`: lệnh script và versions đáng tin hơn ví dụ trong README.
- `Documents\WaveHouse_QA_E2\...`: phiên kiểm thử thủ công trên máy đã chạy, không mặc định có trên máy người khác.
- Các gói E.4.x ở `Documents\WaveHouse_QA_Tools` là **công cụ QA**, không phải dependency runtime.
- Hướng dẫn Swagger ở `http://localhost:5000/api-docs` xuất hiện trong README rất cũ; **xác minh route và port đang chạy** trước khi hướng dẫn sử dụng.

Liên kết: [README](../../README.md) · [QA](QA_HANDOVER.md) · [Bảo mật](SECURITY_AND_DATABASE.md).
