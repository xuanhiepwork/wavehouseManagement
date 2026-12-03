# WaveHouse V2 — Checkpoint mã nguồn 03/12/2026

Baseline: ZIP xuất từ `main` commit `9715f91794c191b9044fbd923e370e91f0cf57fa`. Đây là bản cập nhật từng phần, chưa phải bản phát hành V2. Không chạy migration hay kết nối Aiven trong lúc tạo bản vá.

## Đã viết mã

- Web: bảng màu dùng chung BrandV2, nền sáng của shell, sidebar và AI; điều hướng danh mục Nguyên liệu/Sản phẩm/Công thức từ sidebar chính, bỏ sidebar lồng trong chế độ embedded; Cài đặt chỉ đọc; Việt hóa nhiều thành phần Catalog và nhãn nhân sự, AI.
- Backend: quy tắc đăng ký lịch rảnh theo tuần tiếp theo (thứ 2–CN), chỉ vào thứ 5 theo UTC+7, tối thiểu 4 ca phân biệt; đăng ký lại theo giao dịch serializable, không bỏ ca đã phân công. Endpoint POST cũ theo từng ca trả 409 yêu cầu cập nhật ứng dụng. Web/Mobile cùng sử dụng API đăng ký tuần mới.
- Backend: giới hạn tối đa 3 phân công đang hoạt động cho một branch/ngày/ca, kiểm tra khi tạo, đổi quầy hoặc khôi phục. Tận dụng unique user/ngày/ca và giao dịch serializable sẵn có. Hiện áp dụng cho mọi branch trong lịch bán hàng, vì chưa phân loại take-away và cửa hàng cố định.
- Backend: mở rộng đọc lịch phân công và báo cáo/kiểm kê cho nhân viên bán hàng có khu vực; giữ quyền ghi theo quy tắc hiện tại, không mở quyền sửa toàn khu vực. Nhân viên cũ có branch nhưng không có area sử dụng nhánh fallback ở một số luồng; cần kiểm thử và hoàn thiện quyền riêng cho nhân viên cửa hàng khi tách vai trò.

## Kiểm tra thực hiện trên bản sao

- Parser TypeScript: 24 file TS/TSX thay đổi, 0 lỗi cú pháp. Không đồng nghĩa typecheck toàn repo.
- Module weekly-schedule-policy: compile TypeScript strict độc lập; 7 bài kiểm tra Node PASS.
- Git diff --check: PASS. Bản vá được kiểm tra áp dụng trên snapshot sạch.
- Full build/test/lint và QA trình duyệt/thiết bị/database: chưa chạy được vì không có đúng dependencies đã khóa; npm ci offline thiếu package. Các test giao diện cũ có thể còn assert chuỗi tiếng Anh, các test API cũ có thể còn dùng đăng ký từng slot. Cập nhật test để phản ánh yêu cầu mới, không xóa test để đạt PASS.

## Phạm vi chưa hoàn thành — ưu tiên trước khi merge/deploy

1. Sáu vai trò thực tế: schema hiện tại ADMIN, BRANCH_MANAGER, STAFF và workKind SALES/KITCHEN_DELIVERY. Giữ enum cũ trong bản vá này; không gán Quản lý tổng thành ADMIN, không tự đổi tài khoản cũ. Cần thiết kế phân quyền, migration tương thích và mapping được xác nhận; không chỉ đổi nhãn dropdown.
2. Tách nhân viên quầy thuộc khu vực khỏi nhân viên cửa hàng cố định; bảo đảm dữ liệu lịch, báo cáo, kiểm kê chỉ đúng phạm vi; kiểm tra tất cả endpoint đọc/ghi và quyền theo bản ghi. Quản lý tổng xem toàn chuỗi nhưng không mặc nhiên có quyền quản trị tài khoản.
3. Ca vận hành riêng cho bếp/kho/giao hàng, phân nhiệm vụ; lịch nháp/công bố chính thức và tối thiểu 1 nhân viên cho mỗi quầy hoạt động khi công bố. Cần cấu hình khung giờ và quy tắc ngoại lệ. Không hard-code 6 quầy hay danh sách quận minh họa.
4. Bổ sung quyền đổi mật khẩu/cấu hình trong Cài đặt nếu API hỗ trợ; hiện chỉ đọc, không giả lưu. Việt hóa các module/chuỗi động còn lại, rà soát màu sắc và responsive thực tế. Không đổi thuật toán AI2/B7.
5. Kiểm thử hồi quy Web, Backend, Mobile; kiểm thử giao dịch phân ca đồng thời, đổi/huỷ/khôi phục ca, ngày giờ Việt Nam, quyền chéo khu vực/cửa hàng và tài khoản cũ. Chạy trên môi trường QA cô lập, không ghi dữ liệu thử nghiệm vào Aiven production.
6. Nghiệm thu chức năng Evidence, Camera, AI Service và Mobile production còn lại; đối chiếu QA_HANDOVER.md. Chưa coi mọi chức năng đã hoạt động chỉ vì HTTP 401 qua proxy.

## Quy trình

Làm trực tiếp trên `test`, không tạo nhánh mới, không Codex. Bảo toàn các thay đổi cục bộ ngoài danh sách bản vá. Hoàn thành các phần còn thiếu rồi QA tổng thể, PR test → main, deployment. Không force push, reset hard, git add . hoặc tự chạy migration/seed trên Aiven. Vercel Preview hiện có thể trỏ API production, không dùng để ghi dữ liệu QA.
