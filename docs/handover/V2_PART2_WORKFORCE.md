# WaveHouse V2 — Part 2: Hồ sơ nhân sự và phân quyền

Cập nhật 03/12/2026. Baseline: source ZIP từ production commit `9715f91` + toàn bộ Part 1. Phát triển trên `test`; không chạy migration hoặc deploy trong gói cài. Các thay đổi bên dưới là **mã đã viết**, chưa nghiệm thu tích hợp.

## Quyết định kiến trúc

Không mở rộng enum Prisma `UserRole` ở đợt này vì rất nhiều service và client cũ phụ thuộc ba giá trị. Sáu vị trí nghiệp vụ được ánh xạ thành `role`, `workKind` và phạm vi lưu trong PostgreSQL. `workforce-policy.ts` định nghĩa phân loại và quyền quản lý tổng. Không coi quản lý tổng là ADMIN. Không tự cập nhật bản ghi người dùng cũ.

| Vị trí | role | workKind | Phạm vi khi tạo |
|---|---|---|---|
| Nhân viên quầy | STAFF | SALES | areaId; branchId trống |
| Nhân viên cửa hàng | STAFF | STORE | branchId; areaId trống |
| Nhân viên vận hành | STAFF | KITCHEN_DELIVERY | trung tâm; cấp phân công kho/chuyến giao riêng |
| Quản lý khu vực | BRANCH_MANAGER | SALES | areaId; branchId trống |
| Quản lý tổng | BRANCH_MANAGER | GENERAL_MANAGER | cả hai ID trống |
| Quản trị viên | ADMIN | SALES | cả hai ID trống |

Tài khoản cũ đã có khu vực/nhóm công việc vẫn giữ nguyên. Nhân viên SALES chỉ có branchId và quản lý cũ không có areaId không được tự động đổi vai trò; cần người quản trị xác minh. Marketing và kế toán chưa hỗ trợ.

## API và giao diện

- `POST /api/users/positions`: chỉ ADMIN, nhận `position`, email, displayName, password và areaId/branchId theo vai trò. Tạo ADMIN phải xác nhận `confirmAdmin: true`. Mật khẩu đi qua cơ chế hash hiện có. Không cho sửa/vô hiệu hóa ADMIN qua API quản lý nhân viên cũ. Lọc `GET /api/users?position=...`. Giao diện Web hỗ trợ 6 lựa chọn tiếng Việt, các trường phạm vi động.
- Chỉnh sửa tài khoản qua UI: tên, trạng thái, đặt lại mật khẩu cho tài khoản không phải ADMIN. Chuyển vai trò/phạm vi qua UI chưa triển khai; không cấp quyền mới thông qua thao tác này. API tương thích cũ vẫn tồn tại với hạn chế đối với profile mới/đã gán khu vực. Các tài khoản cũ cần kế hoạch chuyển đổi riêng.
- Quản lý tổng: kiểm tra danh sách API cho phép tại `requireAuth`; `requireAdmin` giữ nguyên. Cho xem dashboard, lịch, báo cáo bán hàng, kiểm kê, danh mục đọc, dự báo B7/AI và danh sách chi nhánh; phân ca và duyệt/trả báo cáo/kiểm kê theo điều kiện nghiệp vụ cũ. Không được tạo tài khoản, thay đổi cấu hình, sửa lịch B7, truy cập AI evidence/training export hoặc tự động cấp các quyền kho/giao hàng chưa audit. Không thay đổi thuật toán AI.
- Nhân viên cửa hàng: `STORE` chỉ có phạm vi branch, đăng ký tuần theo quy tắc Part 1; phân ca không được chuyển sang branch khác. Đọc báo cáo/kiểm kê tại cửa hàng; ghi nhận phải có phân công, sửa bản do mình tạo. Nhân viên quầy tiếp tục phạm vi khu vực khi đọc, phạm vi ca được phân công khi ghi. Bộ lọc báo cáo dùng AND với scope để tránh ghi đè điều kiện branch. Một số API cũ ngoài các luồng này vẫn cần audit.
- Web/Mobile đọc được workKind mới; giữ API role cũ để tương thích nội bộ. Mobile chỉ bổ sung khả năng nhận profile/nhãn và luồng lịch bán hàng; không coi mọi màn hình Mobile đã hỗ trợ đầy đủ quyền mới.

## Migration

`backend/prisma/migrations/20261203090000_workforce_profiles/migration.sql` mở rộng CHECK `users_work_kind_check` và quyền INSERT hai cột của runtime role `wavehouse_app`. Không xóa bảng, không UPDATE bản ghi user. `schema.prisma` đã dùng String cho workKind, nên không đổi enum. Migration phải được kiểm tra với database QA độc lập có đúng schema/role DB; không chạy trên Aiven hiện tại trước khi backup, duyệt và QA. Không chạy `db push`, `migrate reset`, seed hoặc `migrate deploy` tùy tiện. Việc tạo hồ sơ STORE hoặc GENERAL_MANAGER sẽ bị database cũ từ chối nếu chưa áp dụng migration.

## Kiểm tra tại thời điểm đóng gói

- Kiểm tra cú pháp các file TypeScript/TSX đã sửa; compile strict riêng hai module policy độc lập; unit tests workforce 14/14, weekly policy Part 1 7/7.
- Chưa chạy build đầy đủ, Prisma validate/migration, HTTP integration, cross-role QA, browser/mobile, Windows installer. Source ZIP thiếu dependency và một số file có tên bị bộ lọc export loại trừ, ví dụ `backend/src/services/password.service.ts`. Gói không ghi đè hoặc tạo lại file đó; repo local cần giữ nguyên file thật.
- Sau khi hoàn tất tất cả phần V2, chạy các lệnh script hiện có trong package.json; `node backend/scripts/test-workforce-policy.cjs` và `node backend/scripts/test-weekly-schedule-policy.cjs` sau backend build; cập nhật test hồi quy cũ theo contract mới. Kiểm tra với hai khu vực, quầy/cửa hàng khác nhau, staff/admin/GM riêng, tấn công filter/IDOR, kiểm tra SQL constraint và API allowlist.

## Chưa hoàn thành — điểm tiếp tục

1. Phân biệt loại địa điểm TAKE_AWAY/STORE trong dữ liệu Branch và giới hạn 1–3 chỉ cho quầy take away; giới hạn 3 hiện vẫn áp dụng mọi chi nhánh bán hàng. Chưa chuyển loại địa điểm tự động. Cửa hàng được chọn từ Branch hiện có, cần quản trị xác minh.
2. Lịch vận hành bếp/kho/giao hàng riêng, đăng ký lịch vận hành, điều phối theo nhiệm vụ; lịch nháp và công bố lịch theo tuần, kiểm tra tối thiểu một người/quầy hoạt động; không phá lịch cũ đã công bố/nghiệp vụ dựa vào SCHEDULED.
3. Hoàn thiện quyền quản lý tổng và khu vực cho kho, giao nhận, các luồng phê duyệt, dự báo AI theo khu vực và kiểm thử toàn bộ endpoint. Chưa cấp mặc định quyền unreviewed.
4. Quy trình điều chuyển hồ sơ cũ và lịch có sẵn, phân công kho trung tâm, cài đặt đổi mật khẩu thực sự, Việt hóa các màn còn lại, QA tổng thể và deployment.

Không đánh dấu PASS cho một tính năng chỉ vì có file hoặc unit test policy. Không tự push/merge, không đưa bản Preview vào database production. Đọc README cập nhật 03/12 và `V2_IMPLEMENTATION_STATUS.md` (Part 1); tài liệu này bổ sung và cập nhật trạng thái Part 2.
