# An toàn dữ liệu, secrets và môi trường Aiven

**Cảnh báo:** Các hành động sau có thể tác động trực tiếp đến dữ liệu nghiệp vụ. Tài liệu này thiên về **quy trình an toàn và kiểm tra chỉ đọc**, không phải sự cho phép triển khai migration.

## 1. Trạng thái Database đã biết

- Runtime Backend đã chuyển sang **PostgreSQL + Prisma**; hướng dẫn MongoDB/Mongoose trong README ban đầu là tài liệu lịch sử.
- Môi trường Cloud đã dùng **Aiven PostgreSQL**, tên database `wavehouse_dev` trong các log.
- Một số migration Camera/Evidence đã được người triển khai xác nhận áp dụng trong giai đoạn D; bản tài liệu bàn giao **chưa xác minh trực tiếp Aiven hiện tại**.
- Có cơ chế bảo vệ/kiểm tra môi trường trong cấu hình Prisma CLI ở một số lần QA; **không bypass** bằng cách sửa guard chỉ để chạy lệnh dễ hơn.
- Cần tách rõ Aiven đang có dữ liệu thật với **database QA tách biệt**. Tên `*_dev` không tự bảo đảm dữ liệu có thể xóa/sửa để kiểm thử.

## 2. Quy tắc tuyệt đối

1. **Không công bố** mật khẩu, tokens, chuỗi kết nối có credentials, ảnh cá nhân, private key trong README, issue, commit hoặc báo cáo QA.
2. Không chạy `migrate reset`, `db push --force-reset`, `DROP`, `TRUNCATE`, seed hay upload ảnh thử vào Aiven khi chưa có phê duyệt rõ ràng và môi trường cô lập.
3. Không chạy `migrate deploy` chỉ vì vừa pull source hoặc thấy migration chưa áp dụng.
4. Không tự đoán migration đã chạy trên Aiven từ danh sách file SQL trong repo.
5. Trước mọi thay đổi có ghi: **xác định host/database/user/environment**, xác nhận phạm vi, kế hoạch backup, kiểm chứng bản backup, phương án rollback và người phê duyệt.
6. Không lấy dữ liệu production làm mẫu để chia sẻ hoặc chụp màn hình bàn giao.
7. Không sao chép ảnh Camera chứa GPS của cá nhân vào tài liệu công khai nếu không được phép.

## 3. Vấn đề credentials trong README cũ

**README được cung cấp trước đó chứa tài khoản và mật khẩu dạng rõ chữ.** Bản cập nhật loại bỏ chúng hoàn toàn.

Hành động cần làm bởi người có quyền:

- **Đổi mật khẩu** của các tài khoản đã từng xuất hiện trong README; thu hồi token/phiên đăng nhập không còn tin cậy khi phù hợp.
- Kiểm tra README này từng được commit/push/chia sẻ ở đâu; nếu có, đánh giá khả năng lộ bí mật và xử lý lịch sử Git, bản sao, cache theo chính sách dự án.
- Lưu credentials trong kho bí mật hoặc chuyển trực tiếp cho người tiếp nhận qua kênh đã được phê duyệt.
- Chia riêng tài khoản QA theo vai trò; không dùng một tài khoản quyền cao cho mọi bước thử.
- Kiểm tra `.gitignore` và các file không được commit (`.env`, `.env.local`, `*.dump`, logs có token, ảnh minh chứng thật).

**Không bao giờ đặt thông tin đăng nhập mới vào tài liệu này.**

## 4. Kiểm tra kết nối không gây ghi

Ví dụ Backend đang chạy ở máy local và qua Cloudflare:

```powershell
curl.exe -i --max-time 10 "http://127.0.0.1:5001/api/auth/me"

curl.exe -i --max-time 15 "https://<tunnel-con-song>.trycloudflare.com/api/auth/me"
```

Với request **không có Bearer token**, `401` là hành vi mong đợi khi route yêu cầu đăng nhập. Nếu Tunnel không resolve, kết quả là **BLOCKED**, không được xem là PASS.

Một số endpoint Evidence list/image/verify cũng có thể kiểm tra GET ẩn danh bằng **UUID giả hợp lệ** trong runner E.4.10/E.4.11. Không truy vấn ảnh thật bằng ID lấy từ dữ liệu người khác.

## 5. Migration: quy trình phê duyệt

**Không có lệnh tự động triển khai Aiven trong hướng dẫn bàn giao.** Khi thực sự cần migration:

1. Xác định migration mới từ review mã nguồn và so sánh schema.
2. Dùng **database QA riêng** để thử migration và rollback.
3. Xác nhận môi trường đích bằng cách kiểm tra thông tin kết nối **không in mật khẩu**.
4. Backup với `pg_dump --format=custom` do người có quyền chạy; không đưa bản backup vào Git/Chat.
5. Kiểm tra file backup không rỗng và có thể liệt kê bằng `pg_restore --list`.
6. Phê duyệt kế hoạch downtime/rollback và người chịu trách nhiệm.
7. Chỉ sau đó thực hiện migration với cấu hình Aiven đã được kiểm toán.
8. Verify schema, chạy smoke test và kiểm tra tác động nghiệp vụ sau deploy.

`prisma generate` chỉ tạo client TypeScript, **không** làm biến đổi schema Database. `prisma migrate status` là lệnh quan sát nhưng vẫn cần xác minh cấu hình DB trước khi chạy.

## 6. Quy trình backup tham khảo (chỉ khi được phân quyền)

Công cụ cần có: `pg_dump` và `pg_restore` phù hợp máy PostgreSQL đang dùng. Ví dụ placeholder, **không** chứa host/user/password thật:

```powershell
# Người có quyền tự cấu hình biến môi trường hoặc .pgpass bảo mật ở ngoài repo.
# Chỉ dùng khi đã xác minh đích và được cho phép backup.
$backupDir = Join-Path $env:USERPROFILE "Documents\WaveHouseBackups"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
$backupFile = Join-Path $backupDir ("prechange_" + (Get-Date -Format 'yyyyMMdd_HHmmss') + '.dump')

# Thay các placeholder bằng thông tin đã được cấp qua kênh bảo mật:
# & pg_dump --host=<HOST> --port=<PORT> --username=<USER> --dbname=<DB> `
#   --format=custom --file=$backupFile
# & pg_restore --list $backupFile | Out-Null
```

Không dùng mã `--no-password` khi chưa có cơ chế cung cấp credential hợp lệ; không in mật khẩu trong terminal log. **Liệt kê archive không phải thử restore hoàn chỉnh**; kiểm tra restore phải thực hiện trên database QA độc lập theo kế hoạch.

## 7. Evidence và bảo mật truy cập

- Mọi endpoint lưu/lấy/verify ảnh phải kiểm tra Auth và quyền **đối với từng phiếu/địa điểm**.
- Kiểm thử quyền cần **ít nhất hai tài khoản QA có phạm vi khác nhau**, với ảnh và phiếu QA được cho phép.
- `401` cho request ẩn danh không thay thế kiểm thử `403/404` (theo hợp đồng API) cho tài khoản không đúng phạm vi.
- Không để ảnh bytes/metadata lọt qua response khi người gọi không có quyền.
- SHA-256 kiểm tra **tính toàn vẹn file lưu trên server**, không chứng nhận thiết bị không gian lận GPS/giờ chụp.
- Dữ liệu `capturedAt`, `serverReceivedAt`, GPS accuracy và thông tin quyền cần được tách biệt để dễ đối soát.
- Trường hợp mô phỏng corrupt bytes chỉ thực hiện trên database/nguồn ảnh QA **cô lập**, không phá dữ liệu Aiven.

## 8. Cloudflare Quick Tunnel có rủi ro gì?

- Tạo HTTP(S) endpoint công khai đến Backend cục bộ, nên phải cân nhắc trước khi mở.
- Tên miền tạm thời có thể không còn phân giải được sau khi Tunnel dừng; không hardcode vào tài liệu hoặc dùng cho production.
- Theo log, Quick Tunnel đã từng đăng ký kết nối QUIC thành công nhưng gặp `DNS local resolver i/o timeout`; E.4.10 ghi nhận `NameResolutionFailure` cả 4 endpoint HTTPS.
- Lớp bảo vệ bằng Backend Auth vẫn bắt buộc, không phụ thuộc Cloudflare.
- Không chuyển tiếp các dịch vụ quản trị Database hoặc bí mật lên Tunnel.

Liên kết: [README](../../README.md) · [QA](QA_HANDOVER.md) · [Phát triển](DEVELOPMENT_GUIDE.md).
