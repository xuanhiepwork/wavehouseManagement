# QA & bàn giao kiểm thử WaveHouse

**Mốc ghi nhận:** đến 29/11/2026 theo log người triển khai đã cung cấp; tài liệu cập nhật 30/11/2026. Các con số không tự đồng bộ với máy người dùng. **Đọc `progress.json` và `SUMMARY_E2.md` hiện tại trước khi báo cáo tiến độ.**

## 1. Triết lý nghiệm thu

- **Có code** không đồng nghĩa **đã chạy thật**.
- **TypeScript PASS** không đồng nghĩa mọi luồng nghiệp vụ PASS.
- **HTTP 401 không có token** chỉ chứng minh kiểm tra xác thực ẩn danh tại route; chưa xác minh phân quyền đúng theo vai trò và từng bản ghi.
- **Camera mở/chụp thành công** chưa chứng minh các ca GPS bị từ chối, timestamp không đổi, pixel JPEG thực tế và quyền album đều PASS.
- **SHA-256 `MATCH`** chỉ chứng minh bytes lưu trên server khớp hash lưu trữ; không chứng minh độc lập thời gian/GPS do thiết bị cung cấp.
- Không đánh PASS dựa trên kỳ vọng, không dùng dữ liệu Aiven thật làm sandbox.

## 2. Kết quả theo các giai đoạn

| Giai đoạn | Kết quả có bằng chứng | Giới hạn |
|---|---|---|
| A–C | Mobile navigation, form nghiệp vụ, danh sách/trạng thái, nhiều thành phần Backend và phân quyền đã được triển khai theo các gói bàn giao | Không có xác nhận E2E cho mọi luồng |
| D.1–D.5 | Context Evidence, Camera timestamp, 3 mẫu, logo, API/verify đã có bản mã nguồn và lịch sử migration | Cần quyền, upload và hash test riêng |
| E.1 Automated QA | `PASS=31`, `FAIL=0`, `SKIP=2`, `MANUAL=1` | 2 SKIP và 1 MANUAL là ngoại lệ cần theo dõi |
| E.2 Manual QA | Phiên 53 test case tạo 28/11/2026 | Chưa nghiệm thu đa số ca |
| E.3/E.3.1 | Fix TypeScript/Prisma Client/Bytes; local typecheck và generate đã PASS theo log | Không chứng minh DB thực tế |
| E.4.3–E.4.9 | Expo/iPhone, Safe Area, giao diện Công việc, Camera và lưu album được chỉnh | E.4.9 đã cài/typecheck/lint, chủ dự án hài lòng với UI; chưa có log hoàn tất toàn ma trận test |
| E.4.10 | Kiểm tra source guard + HTTP 401 cục bộ với Evidence | HTTPS qua Cloudflare không resolve; EVID-02 bị ghi PASS quá mức bằng chứng |
| E.4.11 | Công cụ Reconcile/Probe/UpdateMobileApi/AttestEvidence02 được chuẩn bị | **Chưa có log xác nhận đã chạy** |
| E.4.12, E.4.13, E.5 | Lộ trình tiếp theo được đề xuất | **Chưa bắt đầu nghiệm thu** |

## 3. Thống kê E.2 cuối cùng được gửi

```text
SESSION_DIR=...\Documents\WaveHouse_QA_E2\E2_20261128_000028
PASS=5
FAIL=0
BLOCKED=4
SKIP=0
NOT_RUN=44
P0_NOT_PASS=27
```

**Quan trọng:** Đây là tình trạng báo cáo trước khi `EVID-02` được Reconcile. `EVID-02 PASS` ghi chú sai rằng local **và HTTPS** đã trả 401, trong khi log HTTPS cho biết DNS `NameResolutionFailure`. Nếu Reconcile thay ca này về `BLOCKED` và các ca khác giữ nguyên thì dự kiến `PASS=4`, `BLOCKED=5`, `NOT_RUN=44`; phải xác minh bằng report mới, **không ghi số dự kiến như kết quả đã thực hiện**.

Các ca có log liên quan:

| Case | Bản ghi gần nhất | Nhận xét |
|---|---|---|
| `ENV-02` | PASS | Có báo cáo E.1 sau khi chạy lại |
| `ENV-03` | BLOCKED | Chưa nghiệm thu API Evidence/verify cùng migration trên môi trường đích |
| `ENV-04` | NOT_RUN | Chưa xác nhận tài khoản và dữ liệu QA cô lập |
| `NAV-01` | PASS | Người triển khai đã xác nhận 5 tab và Safe Area trên iPhone |
| `CAM-01` | BLOCKED | Người triển khai nói Camera hoạt động thực tế, nhưng chưa sửa trạng thái ca theo checklist này |
| `CAM-02` | NOT_RUN | Cần kiểm tra dấu thực nằm trong JPEG đã lưu ngoài app |
| `CAM-03` | BLOCKED | Chưa xác nhận đúng kịch bản từ chối GPS theo checklist |
| `CAM-04` | BLOCKED | Chưa xác nhận đúng kịch bản timestamp cố định sau chụp |
| `EVID-02` | PASS **cần Reconcile** | Local 401; HTTPS lỗi DNS |
| `EVID-03` | NOT_RUN | Phân quyền ảnh giữa account QA khác phạm vi |
| `EVID-04` | NOT_RUN | Verify SHA-256 bằng ảnh đã upload hợp lệ |
| `EVID-05` | NOT_RUN | Device capturedAt, serverReceivedAt, độ chính xác GPS |

## 4. Các report/runner đã có trong phiên Windows

Những đường dẫn từng xuất hiện trên máy đã thử nghiệm:

```text
%USERPROFILE%\Documents\WaveHouse_QA_E2\E2_20261128_000028\
├── progress.json
├── SUMMARY_E2.md
└── E4\
    ├── DEVICE_CONNECTIVITY_E4_3.txt
    └── EVIDENCE_READONLY_E4_10.txt

%USERPROFILE%\Documents\WaveHouse_QA_Tools\
├── E4_3\...
├── E4_9\...
└── E4_10\...
```

Đây là dữ liệu **nằm trên máy người kiểm thử**, không có sẵn chỉ vì tải code GitHub. Tài liệu này không chứa token, email đăng nhập QA hoặc ảnh có vị trí cá nhân.

## 5. Bước ưu tiên E.4.11 — Sửa sai lệch QA, rồi thử HTTPS

**Cần bộ công cụ E.4.11 đã được cấp cho chủ dự án.** Giải nén vào Documents và tìm runner thật, tránh hardcode sai thư mục:

```powershell
$ErrorActionPreference = "Stop"
$dest = "$env:USERPROFILE\Documents\WaveHouse_QA_Tools\E4_11"
$session = "$env:USERPROFILE\Documents\WaveHouse_QA_E2\E2_20261128_000028"

# Nếu chưa có, tải/giải nén ZIP E.4.11 vào $dest trước.
$found = @(Get-ChildItem -LiteralPath $dest -Recurse `
    -Filter 'Invoke-WaveHouse-E4-11.ps1' -File)
if ($found.Count -ne 1) { throw 'STOP: QA runner E4.11 not found or duplicated.' }
$runner = $found[0].FullName
Unblock-File -LiteralPath $runner

& $runner -Action Status -SessionDir $session
& $runner -Action Reconcile -SessionDir $session
```

Nếu công cụ xác nhận đúng sai lệch của `EVID-02`, sao lưu và sửa lại bằng:

```powershell
& $runner -Action Reconcile -SessionDir $session -Apply
```

Sau đó mở Cloudflare Quick Tunnel **được phép dùng cho QA**, chọn URL HTTPS mới còn sống và kiểm tra:

```powershell
# Ví dụ placeholder: phải thay bằng URL đang được cấp và đã kiểm tra
$api = "https://<domain-moi>.trycloudflare.com/api"

& $runner -Action Probe -SessionDir $session -ApiBaseUrl $api
```

Chỉ khi **8/8 route trả đúng HTTP 401**, report có `ALL_EIGHT_401=TRUE`, domain khớp và người kiểm thử đã xem bằng chứng thì mới xem xét `UpdateMobileApi` và `AttestEvidence02` theo checklist công cụ. **Không tự chạy xác nhận PASS nếu một endpoint BLOCKED/FAIL**.

Việc đổi `EXPO_PUBLIC_API_BASE_URL` cần restart Metro để ứng dụng Mobile cập nhật domain. Trình QA E.4.11 có bước kiểm tra và backup `.env.local`; đừng thay domain khi chưa có kết quả Probe đúng.

## 6. Các ca Camera/Evidence nên kiểm thử tiếp

| Case | Phương pháp | Có ghi DB không? |
|---|---|---|
| `CAM-01` | Mở Camera, xác nhận quyền và đồng hồ preview | Không |
| `CAM-02` | GPS mới, chụp JPEG và mở trong Photos hoặc viewer khác để kiểm tra pixel | Không nếu chỉ lưu cục bộ |
| `CAM-03` | Từ chối GPS và thử luồng nghiệp vụ bắt buộc vị trí | Không nếu không upload |
| `CAM-04` | Chụp ảnh, giữ preview, xác nhận timestamp đã chụp không đổi | Không |
| `CAM-05/06` | Kiểm tra mẫu, logo, cấu hình theo tài khoản QA | Thường chỉ local; đối chiếu luồng lưu thực tế |
| `EVID-02` | GET list/image/verify không có token | Không |
| `EVID-03` | Account QA khác phạm vi truy cập ảnh/phiếu QA | Có dữ liệu QA được phê duyệt từ trước |
| `EVID-04` | Verify JPEG QA đã upload hợp lệ -> `MATCH` | Cần dữ liệu QA hợp lệ |
| `EVID-05` | So sánh thời gian thiết bị / máy chủ / GPS accuracy | Cần dữ liệu QA hợp lệ |
| `EVID-10` | Mô phỏng bytes hỏng và verify báo `MISMATCH` | **Chỉ DB QA riêng**, không Aiven vận hành |

### Những nguyên tắc ghi kết quả

- PASS khi đã thực hiện đủ steps và đối chiếu expected, có bằng chứng không nhạy cảm.
- BLOCKED khi thiếu điều kiện kiểm thử, môi trường hoặc quyền; đừng coi là FAIL của tính năng nếu chưa chạy.
- FAIL khi thực sự chạy test và kết quả không đúng yêu cầu.
- `NOT_RUN` khi chưa bắt đầu.
- Một ca cần upload/cập nhật trạng thái chỉ chạy trên **môi trường/tài khoản/phiếu QA được phê duyệt**.

## 7. Cổng vào E.5 — Final Acceptance

Không kết luận "đã hoàn thành dự án" chỉ dựa trên `31 PASS E.1`. Trước nghiệm thu cuối cần:

1. Không còn P0 chưa có kết luận (PASS hoặc ngoại lệ/giới hạn được người có trách nhiệm chấp nhận).
2. Kiểm thử đúng quyền cho các vai trò, cả trường hợp truy cập chéo.
3. Kiểm thử nghiệp vụ tích hợp Mobile → Backend → PostgreSQL trên dữ liệu QA cô lập.
4. Kiểm tra Camera, JPEG trong Photos, Evidence upload/verify/metadata.
5. Kiểm tra sai lệch, mất mạng, thử lại, lỗi API và lịch sử chứng từ.
6. Xác định rõ những mục AI/nhân sự/kho trung tâm chưa đạt yêu cầu đồ án nếu có.
7. Báo cáo test có thời điểm, môi trường, người kiểm thử và bằng chứng; không chèn secrets.

Liên kết: [README](../../README.md) · [An toàn Database](SECURITY_AND_DATABASE.md) · [Roadmap](ROADMAP.md).
