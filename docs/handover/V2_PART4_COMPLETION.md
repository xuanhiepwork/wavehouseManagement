# WaveHouse V2 — Part 4: hoàn thiện nghiệp vụ và chuẩn bị QA

Cập nhật: 03/12/2026. Baseline: production `9715f91` + Part 1–3. Chỉ áp dụng trên nhánh `test`. Không chạy migration, push hay deploy trong bộ cài.

## Nội dung đã viết mã

- Quản lý tổng (`BRANCH_MANAGER` + `GENERAL_MANAGER`, không area/branch): mở rộng allowlist API cụ thể cho kho bếp, ghi sổ nhập kho và mẻ, danh sách chuyến, điều phối, G6 (kế hoạch/duyệt/chuyển chuyến/chênh lệch), G7 (đối soát và thu hồi), G8 (hao hụt) và G9 (đối soát tồn). Giữ ràng buộc độc lập người lập/duyệt hiện có. Không cấp `ADMIN`, không mở tài khoản, gán quyền kho, cấu hình, AI evidence/export, phiếu chuyển kho B5 cũ, tạo chuyến không qua luồng duyệt cho GM. Không tự mở thêm các API chưa rà soát. Web/Mobile hiển thị các module phù hợp; QA HTTP theo từng vai trò còn bắt buộc.
- Cài đặt Web: thông tin tài khoản và đổi mật khẩu thật qua `POST /api/auth/change-password`. Chỉ tài khoản hiện tại, xác minh mật khẩu cũ, dùng password service hiện có, mật khẩu mới 12–128 ký tự, giới hạn 5 lần thử/15 phút, conditional update và xóa phiên của tài khoản trong bộ nhớ tiến trình. Không log mật khẩu. Không giả lập lưu cấu hình công ty hoặc khung giờ. Chưa hỗ trợ đổi mật khẩu trên Mobile; chưa chứng minh thu hồi phiên đa tiến trình.
- Việt hóa bổ sung mã trạng thái, loại biến động, đơn vị và một số nhãn tại các trang Web. Chỉ dùng hàm `viLabel` khi trình bày, không gửi nhãn đã dịch lên API. Mã nghiệp vụ như B7, G6, SKU vẫn có thể xuất hiện. Chưa audit trực quan tất cả chuỗi, lỗi và màn hình Mobile.
- `POST /api/scheduling/assignments/:id/amend`: đổi nhân viên cùng điểm bán, ngày và ca đã công bố; người quản lý có phạm vi đúng; người mới đã đăng ký rảnh, đúng nhóm và địa điểm, không trùng ca; chỉ ngày tương lai theo UTC+7; từ 8–500 ký tự lý do; phiên bản phải khớp; không sửa ca đã phát sinh báo cáo bán hàng hoặc kiểm kê; giữ giới hạn 1–3 ở quầy. Hủy bản ghi cũ và tạo bản ghi mới trong một transaction Serializable; hai audit log cùng amendmentId. Không sửa userId của lịch cũ.
- `POST /api/scheduling/operations/assignments/:id/amend`: quản lý tổng/admin thay người hoặc đổi nhiệm vụ trong ca vận hành tương lai; kiểm tra lịch rảnh, vai trò, trùng lịch, phiên bản và chuyến giao liên quan trong ngày. Lưu lý do và mã điều chỉnh. Không tự cấp quyền kho/chuyến giao. Web có biểu mẫu tương ứng. Không hỗ trợ sửa ca hôm nay, đổi ngày/địa điểm lịch chính thức hoặc xóa chứng từ; chưa có trang lịch sử điều chỉnh chuyên biệt, Mobile xem lịch đã cập nhật qua API hiện hành.

## Migration

Các migration V2 theo thứ tự: `20261203090000_workforce_profiles`, `20261203140000_schedule_publication`, `20261203160000_schedule_amendment_audit`. Part 4 thêm cột nullable reason và amendment_id (UUID) + index cho hai bảng lịch sử. Không xóa dữ liệu. Chưa chạy Prisma CLI validate hoặc migrate; cần so sánh drift và lịch sử migration với database QA riêng, không dùng Aiven production làm sandbox.

## Kiểm tra trong môi trường đóng gói

- 4 module chính sách compile strict độc lập; 7 bài kiểm thử lịch tuần + 16 phân quyền + 10 công bố lịch + 6 điều chỉnh lịch = 39 bài PASS.
- 12 test handler công bố lịch + 6 test handler thay người bán hàng với Prisma doubles = 18 PASS. Không phải kiểm thử HTTP, PostgreSQL hay đồng thời thực tế. Luồng đổi mật khẩu và điều chỉnh ca vận hành còn cần kiểm thử tích hợp riêng.
- Mã nguồn gốc ZIP thiếu một số file được lọc theo tên (ví dụ password.service.ts), không có đầy đủ dependencies và Prisma Client đúng phiên bản; không tuyên bố full build, typecheck toàn dự án hoặc QA hoàn tất. Không chạy installer trên Windows trong môi trường này.

## Handoff / Part 5

1. Sau khi áp dụng, kiểm tra git status và diff trên test; bảo toàn README, .gitignore và các thay đổi ngoài phạm vi; không dùng git add . hoặc reset --hard.
2. Đối chiếu scripts thực tế trong package.json của backend/web/mobile, cài dependencies theo lockfile, generate Prisma và validate schema với môi trường QA cô lập; chạy full typecheck/lint/build/tests. Sửa fixture cũ nếu thay đổi contract có chủ đích, không bỏ test lỗi để đạt PASS.
3. Kiểm thử DB migration trên bản sao được phép sử dụng, xác minh rollback/backup; 6 tài khoản QA phân quyền theo 2 khu vực, 2 cửa hàng/quầy, cả quyền phủ định; kiểm tra G6–G9, trùng ca và concurrency, lịch nháp không cấp quyền, thay ca chính thức và audit, đổi mật khẩu/thu hồi phiên, Web/Mobile, Vietnamese UI, responsive.
4. Các phần chưa hoàn thiện: cấu hình hệ thống lưu DB, đổi mật khẩu Mobile, lịch sử điều chỉnh UI, khung giờ ca/ngoại lệ cùng ngày, quyền B5 cũ của GM, kiểm tra toàn bộ nội dung Việt hóa. Chốt chính sách trước khi mở thêm quyền; không đánh dấu hoàn thành khi chưa có bằng chứng.
5. Chỉ sau khi QA và migration plan được phê duyệt mới commit các file xác định, push test, PR test → main, triển khai theo kế hoạch. Không đẩy secrets, không migrate production tự động.
