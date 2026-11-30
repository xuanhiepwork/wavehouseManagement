# Roadmap và phạm vi chưa nghiệm thu

**Cập nhật:** 30/11/2026. Mục tiêu hiện tại của nhóm là **tạm dừng tính năng mới**, tập trung QA và bàn giao; các hạng mục phát triển sau chỉ thực hiện nếu so với yêu cầu đồ án còn thiếu thực sự.

## 1. Trạng thái theo giai đoạn

| Giai đoạn | Phạm vi | Tình trạng |
|---|---|---|
| A–B | Foundation, Auth, navigation và Home/Backend integration | Có mã nguồn, các bước kiểm thử từng phần |
| C | Nghiệp vụ hiện trường, forms, lists, trạng thái | Có mã nguồn và bản vá; E2E toàn bộ chưa nghiệm thu |
| D.1–D.5 | Evidence backend, GPS/timestamp, logo/template, SHA-256 verification | Đã phát triển; kiểm thử tích hợp/bảo mật chưa hoàn tất |
| E.1 | Automated QA | 31 PASS, 0 FAIL, có 2 SKIP và 1 MANUAL |
| E.3–E.4.9 | Sửa build/CORS, QA trên iPhone, giao diện Camera/Công việc | Đã cập nhật, người triển khai xác nhận giao diện đạt kỳ vọng |
| **E.4.10** | Evidence anonymous GET read-only QA | Local PASS; Tunnel HTTPS BLOCKED do lỗi DNS |
| **E.4.11** | Reconcile QA + Tunnel probe + chuẩn hóa bằng chứng | Đã chuẩn bị runner, chưa có kết quả thực thi mới |
| E.4.12 | QA phân quyền Evidence và tính toàn vẹn ảnh | Chưa nghiệm thu |
| E.4.13 | QA tất cả vai trò và luồng nghiệp vụ | Chưa nghiệm thu |
| E.5 | Final Acceptance và tài liệu bảo vệ đồ án | Chưa bắt đầu |

## 2. Những việc cần làm ngay — không thêm tính năng

1. **E.4.11:** Reconcile `EVID-02`, kiểm tra lại Cloudflare domain hiện hành và tất cả endpoint ẩn danh.
2. **Thiết lập dữ liệu QA:** Có quyền và account/phiếu QA cô lập; không coi Aiven có dữ liệu vận hành là sandbox.
3. **Camera:** Hoàn tất các trường hợp chưa có bằng chứng riêng: GPS bị từ chối, timestamp cố định, dấu JPEG nằm trong pixel, thử Photos và ba template.
4. **Evidence:** Upload/view/verify đúng quyền; kiểm tra số lượng, giới hạn dung lượng, retry và metadata.
5. **Đa vai trò:** ADMIN, quản lý khu vực, nhân viên bán hàng, kho/giao hàng, phân quyền theo khu vực/quầy/ca.
6. **Nghiệp vụ:** Soát tuyến giao, nhận thiếu/hỏng, điều chỉnh tồn, kiểm kê, báo cáo và duyệt, đối soát tiền, lưu lịch sử.
7. **E.5:** Báo cáo cuối, danh sách ngoại lệ, backup/restore trên DB QA và tài liệu demo.

## 3. Những hạng mục cần đối chiếu với code trước khi quyết định viết thêm

README nghiệp vụ cũ đưa ra các yêu cầu dài hạn; snapshot Backend D.2 đã có nhiều model tương ứng, nên **không được đánh đồng "chưa nghiệm thu" với "chưa lập trình"**:

- **Khu vực và nhân sự linh hoạt:** `Area`, `StaffAvailability`, `ShiftAssignment`, `ScheduleChangeLog` xuất hiện trong snapshot. Cần kiểm tra UI, route, quyền và lịch sử hoạt động thực sự.
- **Kho trung tâm và sản xuất:** có model `Warehouse`, `WarehouseReceipt`, `ProductionBatch` trong snapshot. Cần kiểm tra mẻ pha chế, tồn kho, phân phối E2E.
- **Giao hàng nhiều điểm và xử lý sai lệch:** có `DeliveryTrip`, `DeliveryStop`, `DeliveryDiscrepancy` và model liên quan. Cần kiểm tra trạng thái, nhận hàng và xử lý chênh lệch.
- **Báo cáo và xét duyệt:** có `SalesReport`, revisions/payments/expenses/reconciliation. Cần xác minh quyền, workflow và KPI sau duyệt.
- **AI:** có định hướng Gemini/RAG và yêu cầu dự báo, gợi ý phân phối, nhưng chưa có báo cáo nghiệm thu tất cả chức năng AI.

## 4. Quy tắc quyết định hoàn thành

Một chức năng được coi là hoàn thành khi:

- Đáp ứng yêu cầu nghiệp vụ có người xác nhận.
- Có mã nguồn tích hợp đúng các tầng liên quan (Mobile/Web → API → DB/AI nếu cần).
- Có kiểm thử thành công **trên môi trường phù hợp**, bao gồm quyền và tình huống lỗi.
- Có bằng chứng không nhạy cảm và cập nhật tiến độ QA.
- Không gây sai lệch dữ liệu lịch sử hoặc bypass quy trình phê duyệt.

## 5. Hồ sơ bàn giao dự kiến

- README và `docs/handover/` cập nhật.
- Hướng dẫn cấu hình biến môi trường, nhận quyền secrets riêng tư.
- Danh sách API, schema và migrations thực tế tại thời điểm bàn giao.
- Báo cáo build/lint/test, E2 status, bằng chứng nghiệm thu P0.
- Quy trình backup và khôi phục trên môi trường QA.
- Video/demo thao tác theo vai trò (không chứa thông tin đăng nhập, dữ liệu thật hoặc vị trí cá nhân không được phép).
- Danh sách vấn đề còn lại, rủi ro và người phụ trách.

Liên kết: [README](../../README.md) · [QA](QA_HANDOVER.md) · [Nghiệp vụ](BUSINESS_RULES.md).
