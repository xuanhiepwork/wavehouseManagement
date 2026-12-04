# WaveHouse V2 — Part 3: Lịch bán hàng và vận hành

Ngày cập nhật: 03/12/2026. Baseline: ZIP production 9715f91 + các gói V2 Part 1 và Part 2 đã áp dụng. Trạng thái: mã đã viết, **chưa nghiệm thu toàn hệ thống**.

## Quy tắc nghiệp vụ

- Nhân viên quầy (`STAFF/SALES`, có `areaId`) được xếp linh hoạt giữa các quầy mang đi trong khu vực. Nhân viên cửa hàng (`STAFF/STORE`, có `branchId`) làm tại cửa hàng được giao. Nhân viên vận hành (`STAFF/KITCHEN_DELIVERY`) có lịch riêng cho bếp, kho, giao hàng; một ca có 1–3 loại nhiệm vụ, không phải 3 tài khoản.
- Cả ba nhóm đăng ký tối thiểu 4 buổi khác nhau vào thứ 5, cho tuần thứ 2–chủ nhật kế tiếp (UTC+7). Dùng `StaffAvailability`; không cho bỏ buổi đã có phân công nháp hoặc chính thức trong hai nhóm lịch. Không chuyển đăng ký rảnh thành ca chính thức tự động.
- `Branch.siteKind`: `UNCLASSIFIED` (cũ/chưa xác định), `COUNTER` (quầy mang đi), `STORE` (cửa hàng). Không tự gán loại cho dữ liệu cũ. Quản trị viên chọn loại tại trang Chi nhánh; cửa hàng mới phải được phân loại trước khi tạo tài khoản nhân viên cửa hàng. Điểm bán phải thuộc khu vực hoạt động. API chặn thay đổi loại/vô hiệu hóa nếu còn lịch tương lai có hiệu lực hoặc ràng buộc nhân viên cửa hàng; cần xử lý trường hợp tồn đọng trước.
- Mở từng ca hoạt động theo điểm bán/ngày/loại ca. Không giả định tất cả quầy hoạt động 21 ca/tuần. Lịch nháp có thể trống; khi công bố, mỗi ca hoạt động quầy phải có 1–3 nhân viên; cửa hàng tối thiểu 1 người, chưa giới hạn tối đa (quyết định triển khai tạm thời).
- `ShiftAssignment.status`: `DRAFT` (nháp), `SCHEDULED` (chính thức), `CANCELLED` (hủy). Dữ liệu `SCHEDULED` cũ giữ nguyên. Công bố tuần theo khu vực, tất cả ca nháp thuộc phạm vi trong một giao dịch `Serializable`; kiểm tra lại phạm vi, nhân sự, lịch rảnh, trùng ca giữa hai nhóm và sức chứa. Nhân viên chỉ xem ca chính thức; các API tác nghiệp cũ dùng `SCHEDULED` nên nháp không cấp quyền bán hàng/kiểm kê. Giữ các ràng buộc `userId/businessDate/shift` hiện có. Cạnh tranh đồng thời có thể trả 409, cần tải lại.
- Nhân viên vận hành chỉ xem lịch chính thức của bản thân; Quản lý tổng và Quản trị viên lập, xem, công bố lịch vận hành trung tâm toàn chuỗi. Quản lý khu vực không được lập lịch vận hành trung tâm mặc định. Nhiệm vụ trong ca KHÔNG thay thế quyền kho, quyền chuyến giao hoặc quyền duyệt chứng từ đang có.
- Part 3 chỉ cho lập/công bố ca ngày tương lai theo lịch Việt Nam. Chưa áp dụng khung giờ thực tế của từng loại ca. Lịch đã công bố được khóa ở luồng sửa nháp; chưa có quy trình điều chỉnh ca chính thức/thay ca khẩn cấp. Không tự hủy lịch hoặc thay đổi dữ liệu bán hàng để sửa lịch.

## API và dữ liệu

Giữ các endpoint đăng ký và phân ca cũ của Part 1/2, nhưng POST phân công giờ lưu DRAFT; PATCH nhận DRAFT/CANCELLED, không tự cấp SCHEDULED. Client cũ phải được đồng bộ trước rollout.

| Method | Path dưới /api/scheduling | Ý nghĩa |
|---|---|---|
| GET | /registration-window | Lịch đăng ký theo giờ Việt Nam |
| POST | /availability/week | Đăng ký tối thiểu 4 buổi |
| GET | /plans?areaId=&weekStart= | Ca hoạt động tuần (manager) |
| POST | /plans | Mở/đóng ca nháp (`branchId,businessDate,shift,open`) |
| POST | /assignments | Tạo phân công nháp, ca phải được mở |
| PATCH | /assignments/:id | Hủy, chuyển, khôi phục phân công nháp, kiểm tra expectedVersion |
| POST | /publish | `areaId,weekStart`: công bố các ca nháp tuần khu vực |
| GET | /operations/roster?weekStart= | Nhân sự vận hành và lịch rảnh (chain manager) |
| GET | /operations/assignments?from=&to= | Lịch vận hành trong phạm vi |
| POST | /operations/assignments | `userId,businessDate,shift,tasks`: ca vận hành nháp |
| PATCH | /operations/assignments/:id | `expectedVersion,status?,tasks?`: sửa/hủy/khôi phục nháp |
| POST | /operations/publish | `weekStart`: công bố lịch vận hành |

Migration mới: `backend/prisma/migrations/20261203140000_schedule_publication/migration.sql`. Bổ sung `site_kind`, `schedule_slots`, `operation_shifts`, `operation_shift_changes`; mở rộng CHECK status/action của bảng lịch cũ. Không xóa bảng hoặc bản ghi, không chuyển role cũ. Phải chạy sau migration Part 2 và kiểm chứng với PostgreSQL QA. Không chạy migration trong script cài file.

## Web và Mobile

Web: trang Chi nhánh có loại điểm bán; tạo nhân viên cửa hàng lọc đúng loại. Trang Lịch làm việc có lịch bán hàng và lịch vận hành cho quản lý toàn chuỗi. Quản lý mở ca, chọn người đã rảnh, lưu/hủy/khôi phục/chuyển phân công nháp, xem ca thiếu người và công bố. Nhân viên vận hành có màn hình đăng ký/xem ca riêng. Mỗi ca vận hành chọn một hoặc nhiều nhiệm vụ.

Mobile: cập nhật hiển thị trạng thái nháp/chính thức, đăng ký cho nhóm vận hành, chuyển xem lịch vận hành với quản lý toàn chuỗi. Roster bán hàng hỗ trợ mở ca, lưu/hủy nháp, xem độ phủ tuần và công bố. Sửa nhiệm vụ vận hành và các thao tác chuyển/đóng ca nâng cao thực hiện trên Web ở bản này.

## Kiểm tra và giới hạn

- 17 file TS/TSX được kiểm tra cú pháp bằng TypeScript transpile; không thay thế full typecheck.
- Compile strict 3 module chính sách thuần; 10/10 test chính sách Part 3, 12/12 test handler với Prisma/Router doubles; 7/7 test lịch tuần Part 1 và 14/14 test chính sách quyền Part 2. Test doubles không xác nhận giao dịch PostgreSQL thật, schema Prisma, HTTP auth hoặc concurrency.
- Chưa có dependencies đúng phiên bản/đầy đủ source bảo mật (`password.service.ts` bị lọc khỏi ZIP ban đầu). Chưa full build, chưa validate Prisma bằng CLI phiên bản khóa, chưa chạy migration, chưa chạy Windows installer, chưa QA trình duyệt/điện thoại/HTTP.
- Các bài test cũ có thể cần cập nhật hợp đồng DRAFT/PUBLISHED, siteKind và tiếng Việt; không bỏ qua test thất bại.
- Cần hoàn thiện quy trình sửa lịch chính thức, chính sách thay ca/đổi vai trò và đối chiếu dữ liệu cũ (không tự suy đoán). Khung giờ ca chưa xác định; trùng được kiểm tra bằng ngày/ca enum, chưa thể kiểm tra giao nhau theo giờ thực tế. Các quyền bếp/kho/điều phối và điều chuyển của Quản lý tổng vẫn cần audit endpoint riêng; không mở rộng bằng cách bỏ guard. Chưa hoàn thiện Việt hóa toàn bộ/Cài đặt. Không coi đây là V2 sẵn sàng production.

## Bước tiếp theo

Tiếp tục nhánh `test`, không dùng Codex, không tạo nhánh GitHub mới. Hoàn thiện các phần còn lại, sau đó QA tổng thể Web/Backend/Mobile và ma trận 6 vai trò trên database cô lập, kiểm tra migration/sao lưu/rollback, kiểm thử đồng thời 4 người/quầy, ca thiếu người, phạm vi khu vực/cửa hàng, đổi tài khoản, kiểm thử các ca đã công bố. Không commit/push/deploy từ script Part 3. Không chạy lệnh migrate/reset/db push/seed vào Aiven production. Chỉ merge `test` → `main` sau khi có phê duyệt và đủ evidence.
