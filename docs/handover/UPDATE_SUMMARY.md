# Ghi chú cập nhật README — 30/11/2026

Bộ tài liệu này được viết lại từ README đã được cung cấp, nhằm phục vụ người tiếp nhận dự án. **Không sửa mã nguồn, `.env`, migrations hay dữ liệu Aiven.**

## Nội dung đã hiệu chỉnh

| Nội dung README cũ | Trong bộ tài liệu mới |
|---|---|
| Mô tả runtime MongoDB, `docker-compose` như cách khởi động chính | Nêu rõ **PostgreSQL + Prisma** là runtime đã sử dụng; hướng dẫn MongoDB cũ không còn là luồng mặc định |
| Nhiều cổng Backend `5000` và `5001` lẫn nhau | Phân biệt **mặc định trong snapshot code 5000** với **QA local cấu hình 5001** |
| Tài liệu hướng tới Neon/Supabase | Ghi đúng môi trường đã dùng là **Aiven PostgreSQL**, không công bố credentials |
| Mô tả `Proposed Architecture` và một số module "chưa có" từ mốc cũ | Phân biệt **mô hình/yêu cầu**, **model đã thấy trong snapshot**, và **chưa nghiệm thu thực tế** |
| Cách chạy chung `npm run dev` cho mọi thành phần | Tách riêng Backend, Web, Mobile/Expo; AI service phải xác minh entrypoint |
| Hướng dẫn Git, Docker, Android debug và backup nằm rải rác | Tập trung ở `DEVELOPMENT_GUIDE.md` và `SECURITY_AND_DATABASE.md` |
| Phần mô hình kinh doanh dài và lẫn với hướng dẫn kỹ thuật | Chuyển sang `BUSINESS_RULES.md` với luồng và quy tắc rõ ràng |
| Thông tin tài khoản và **mật khẩu dạng rõ chữ** | **Loại bỏ hoàn toàn**; nhắc đổi credentials và kiểm tra lịch sử Git |
| Chưa có trạng thái QA mới | Thêm E.1 31 PASS, E.2 53 ca, E.4.10 Cloudflare DNS BLOCKED, E.4.11 chưa thực thi |
| Chưa nhấn mạnh khác biệt giữa hai Tunnel | Phân biệt Expo Tunnel cho Metro với Cloudflare Tunnel cho Backend API |
| Chức năng AI được nêu như tính năng hiện có | Phân biệt **định hướng AI** với kết quả đã được nghiệm thu |

## Những điều cố ý không làm

- Không copy lại thông tin đăng nhập hoặc host có credentials.
- Không tuyên bố toàn bộ hệ thống đã hoàn thành hoặc sẵn sàng sản xuất.
- Không đánh dấu `EVID-02` đã PASS hợp lệ khi báo cáo HTTPS còn `NameResolutionFailure`.
- Không bổ sung các bảng hay endpoint chưa đối chiếu như thể chúng đã có.
- Không hướng dẫn tự chạy `migrate deploy/reset/db push` lên Aiven.
- Không thay thế tài liệu nghiệp vụ bằng suy đoán về cách code phải hoạt động.

## Người nhận tài liệu cần xác minh tiếp

- Phiên bản/source hiện hành của từng module và migration.
- Lệnh khởi động `ai-service` và kết quả tích hợp AI.
- Cấu hình Web/Backend hiện chạy trên máy nhận bàn giao.
- Môi trường/tài khoản QA cô lập, quyền và khả năng backup/restore.
- QA session và trạng thái E.4.11 trở về sau.

Liên kết: [README](../../README.md) · [QA](QA_HANDOVER.md).
