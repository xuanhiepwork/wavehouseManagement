# V2 — Feature freeze và kế hoạch nghiệm thu tập trung

Ngày 07/12/2026. Batch A/B được chủ dự án báo đã áp dụng. Batch C được chuẩn bị từ source snapshot, chưa chạy ứng dụng. Kế hoạch này không phải báo cáo PASS.

## Phân chia chức năng đã chọn

- Web tiếp tục là nơi quản trị cấu hình, catalog, điều phối/lập kế hoạch, tạo yêu cầu G7 thu hồi và G8 hủy hàng. Mobile có các chức năng thực địa, kho bếp, lịch, theo dõi và duyệt G6/G7/G8 trong phạm vi Backend. Không tự mở rộng quyền cho nhân viên quầy/cửa hàng. Nếu chủ dự án cần tạo yêu cầu G7/G8 trên điện thoại, đó là phần scope cần hoàn thiện trước freeze.
- Giữ AI2/B7, AI4/AI5 hiện có; kiểm tra integration và fallback trong QA. Không khẳng định AI đã hoạt động Production.
- Giữ 21 migration; không chạy trên Aiven trong QA. Không sửa constraint để làm test pass.
- APK nội bộ, chỉ HTTPS trong release, package `vn.doclapcoffee.wavehouse`, icon/version là dự thảo A. Không tạo signing key, không đưa secret vào EXPO_PUBLIC_* hoặc README. Preview có guard `__DEV__`; xác minh trong release thực tế. Quyền Camera/GPS/album, chính sách Android distribution, xác minh developer và quản lý ký/cập nhật cần kiểm tra trước phát hành.

## Trước Feature Freeze

1. Đối chiếu source thật trên branch test (HEAD và cả working tree), manifest A/B/C, đặc tả và route/permission. Không dùng reset hoặc ghi đè tùy tiện.
2. Rà soát chức năng thiếu, đặc biệt tạo chứng từ G7/G8 trên Mobile nếu bắt buộc, quyền nghiệp vụ cũ, lịch trong ngày, UI audit, AI, tính nhất quán ngôn ngữ và release. Chốt phạm vi với chủ dự án.
3. Kiểm tra đầy đủ danh sách file/lockfiles, cả file ngoài baseline; fingerprint toàn bộ source snapshot cuối (không .env, keys, credentials, node_modules, dữ liệu thật). Khi source đổi, cập nhật baseline bằng review có kiểm soát, không tắt hash guard.
4. Chỉ khi scope chốt mới chạy QA. Không dùng báo cáo ngày 05–06/12 để chứng nhận A/B/C.

## QA tự động

Gói C có `qa/Run-QA-Recovery.ps1` dùng với `-Repository` và `-PostgresBin` (đọc param của script trước khi dùng). Chạy Full QA → Migration Native → HTTP/RBAC. Runner cũ có giới hạn: SQL smoke không xác minh Prisma migration history, HTTP smoke dùng createApp thay vì server.ts, positive đăng ký lịch thứ Năm chưa chạy nếu không đúng ngày, baseline không fingerprint toàn bộ source. Các bước dưới đây bổ sung, không coi QA_RECOVERY=PASS là nghiệm thu.

## Business, device và release acceptance — tất cả NOT RUN

| ID | Luồng kiểm thử (dữ liệu tổng hợp, DB local độc lập) | Kỳ vọng |
|---|---|---|
| WF01 | Đăng nhập sáu vai trò, token cũ, đổi mật khẩu, refresh, quyền theo ID | Không lộ dữ liệu; không tự nâng quyền; xác minh phiên bị thu hồi |
| WF02 | Nhân viên đăng ký lịch thứ Năm VN, tối thiểu 4 buổi, ngày sai, tuần qua năm | Hợp lệ được chấp nhận, sai bị từ chối; dùng thời gian QA kiểm soát nếu cần |
| WF03 | Phân ca quầy/cửa hàng/vận hành, hai quản lý phân đồng thời, công bố, thay người, audit | Không trùng ca; 1–3 người/quầy; không tự áp trần cửa hàng; chỉ lịch công bố hiển thị |
| WF04 | Catalog, công thức, revision, nguyên liệu/sản phẩm | Dữ liệu nhất quán, không dùng revision sai |
| WF05 | Nhập kho, mẻ pha chế, ghi sổ, thiếu đầu vào, retry | Chỉ ghi khi hợp lệ; nguyên tử, không âm hoặc ghi trùng |
| WF06 | Lập kế hoạch bổ sung, duyệt khác người lập, tạo chuyến, xuất kho, nhận thực tế | Đúng phạm vi, cập nhật tồn đúng một lần, không tự xác nhận thay người nhận |
| WF07 | G6 kết luận sai lệch, người nhận tự kết luận, truy cập ID ngoài khu vực | Từ chối tự kết luận/ngoài scope; kết luận không đổi tồn |
| WF08 | G7 lập yêu cầu thu hồi trên Web, Mobile duyệt/từ chối, hàng hỏng, quá số thiếu | Không cộng trùng; chỉ tăng hàng thiếu thu hồi hợp lệ; người lập/người nhận không tự duyệt |
| WF09 | G8 lập yêu cầu trên Web, Mobile duyệt/từ chối, quá tồn, thiếu quyền | Chỉ ghi giảm tồn có thật khi duyệt; từ chối không đổi tồn |
| WF10 | Camera: quyền bị từ chối, ảnh nháp, tải lên, timeout, tải lại, SHA-256, logout | Không gửi tự động lại; giữ ranh giới phiên, dữ liệu nhạy cảm không lộ; GPS/thời gian thiết bị không được coi là chứng thực độc lập |
| WF11 | Doanh thu, fixture report/revision nguyên tử, duyệt, kiểm kê, đối soát Web/Mobile | Số liệu đúng, phạm vi đúng, kiểm tra password case chưa chạy ở báo cáo cũ |
| WF12 | AI B7 fallback, AI2, lỗi upstream, thiếu dữ liệu, đề xuất AI | Không tự ghi kho, fallback rõ, không tự sinh số liệu thật |
| WF13 | Mất mạng, 401/403/409/5xx, timeout sau commit, nhấn nhiều lần, chuyển tab | Không ghi trùng; trạng thái được tải lại; không hiển thị số liệu giả |
| WF14 | Android thật/API35 và API36 nếu có, safe area, bàn phím, camera/GPS, offline | UI không che nút, quyền được giải thích, không phụ thuộc Expo Web |
| WF15 | Release APK ký, package/version, HTTPS, không Metro/Expo Go, preview, upgrade | Chạy độc lập; không chứa secret; preview không hoạt động; cập nhật cùng signing key |
| WF16 | Production startup mô phỏng an toàn, Prisma history, role/ACL, backup/restore | Không dùng Production để thử; xác minh compatibility trước migration thật |

Mỗi test ghi ngày, source fingerprint, role, fixture ID giả lập, bước chạy, kết quả mong đợi/thực tế, PASS/FAIL/BLOCKED/NOT RUN, bằng chứng không chứa secret. Sau khi QA tập trung sửa lỗi, chạy regression phù hợp. Chỉ phát hành khi các gate bắt buộc đạt, không còn lỗi chặn và được phê duyệt.

## Final Completion — bổ sung 07/12/2026

- Audit lịch: hai GET `/api/scheduling/assignments/:id/history` và `/api/scheduling/operations/assignments/:id/history`. Kiểm thử người quản lý đúng/sai khu vực, nhân viên bị từ chối, quản lý tổng/admin, ID sai, lịch đã hủy, lý do và cặp amendmentId. Web và Mobile phải tra cứu được, không sửa lịch sử. Giới hạn 100 sự kiện gần nhất/phân công; không phải lịch sử toàn chuỗi.
- Socket.IO: vô hiệu hóa relay client không xác thực (không có client Web/Mobile trong source đã rà soát). Kiểm thử REST vẫn hoạt động, namespace từ chối kết nối. Nếu có tích hợp ngoài repo dùng relay, phải thay bằng hợp đồng realtime có xác thực/phạm vi quyền trước phát hành.
- AI3: từ chối redirect để tránh chuyển tiếp header key đến host khác. Giữ nguyên AI B7/AI2/AI4/AI5, kiểm tra fallback và upstream lỗi/redirect bằng fixture, không gọi dịch vụ thật trong QA offline.
- Giữ G7/G8 tạo chứng từ trên Web, Mobile xem/duyệt. Giữ điều chỉnh ca chính thức ngày tương lai; chưa có giờ ca chính xác để cho phép đổi ca trong ngày an toàn.
- Fingerprint: `qa/freeze-source.cjs` lưu danh sách hash raw của các file source tracked/untracked không bị ignore trong backend/web/mobile-app/ai-service và docs/handover, bỏ qua .env, key, generated, dependencies, dữ liệu local; kiểm tra lại trước/sau mỗi gate. Không phải kiểm tra secret hay ký chứng nhận; báo cáo chỉ có giá trị cho fingerprint thực tế.
- Các gate tự động vẫn chỉ là Full Regression, SQL smoke và HTTP smoke; các nhóm WF01–WF16 chưa chạy cho source cuối. Chỉ phát hành sau khi hoàn thành business/device/Prisma history/startup/production security và release acceptance.
