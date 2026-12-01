# Nghiệp vụ và quy tắc vận hành WaveHouse

**Mục đích:** Bàn giao bối cảnh nghiệp vụ của chuỗi quầy ĐỘC LẬP Cà Phê để người tiếp nhận hiểu **vì sao** hệ thống được thiết kế như vậy. Đây là **quy tắc nghiệp vụ và yêu cầu** tổng hợp từ tài liệu gốc, **không phải danh sách chức năng đã nghiệm thu**.

## 1. Mô hình tổ chức

Hệ thống phục vụ ba cấp quản trị:

### 1.1. ADMIN — Quản trị toàn hệ thống

- Quản lý tài khoản, phân quyền, khu vực, quầy, dữ liệu danh mục và cấu hình.
- Giám sát hoạt động kinh doanh, doanh thu, tồn kho, giao hàng và xử lý phát sinh.
- Theo dõi và phân tích hoạt động của các quản lý khu vực.
- Quyền quản trị **không có nghĩa** được bỏ qua quy trình phê duyệt nghiệp vụ; không tự duyệt chứng từ do chính mình gửi nếu quy định cấm.

### 1.2. Quản lý khu vực

- Một khu vực có thể gồm **nhiều quầy**, có thể trải trên nhiều tuyến đường hoặc quận.
- Chịu trách nhiệm nhân viên, ca làm việc, vận hành quầy, báo cáo, tồn kho và sự cố trong khu vực được giao.
- Tiếp nhận thời gian rảnh của nhân viên, phân công quầy/ca, kiểm tra báo cáo cuối ca, phối hợp kho/giao hàng.
- Chỉ có quyền trên **khu vực/quầy được phân công**, trừ quyền mở rộng được cấp hợp lệ.
- Trong mã nguồn lịch sử, tên role `BRANCH_MANAGER` từng được dùng; về mặt nghiệp vụ cần hiểu là **Quản lý khu vực**, không đồng nghĩa chỉ quản lý một chi nhánh.

### 1.3. Nhân viên

| Nhóm | Trách nhiệm |
|---|---|
| Bán hàng | Bán hàng tại quầy, nhận nguyên liệu, đếm tồn, ghi thu chi, lập báo cáo cuối ca |
| Kho bếp | Nhận và bảo quản nguyên liệu, sơ chế/pha chế, chuẩn bị đơn, soạn hàng, kiểm đếm và xuất hàng |
| Giao hàng | Nhận chuyến, giao các quầy, bàn giao và ghi nhận thiếu/sai/hỏng/trễ |

**Hiện trạng nghiệp vụ:** Kho bếp và giao hàng có thể do **cùng một nhóm nhân sự** thực hiện. Kiến trúc nên cho phép tách vai trò sau này. Kế toán và marketing nằm trong hướng mở rộng.

## 2. Khu vực, quầy và nhân sự linh hoạt

### 2.1. Quan hệ tổ chức

```text
ADMIN
  ├── Khu vực A
  │   ├── Quản lý khu vực
  │   ├── Quầy 1, Quầy 2, Quầy 3, ...
  │   └── Nhóm nhân viên bán hàng
  ├── Khu vực B
  │   ├── Quản lý khu vực
  │   └── Các quầy, nhân viên tương ứng
  └── Kho bếp trung tâm / nhóm kho và giao hàng
```

- Một quầy thuộc **một khu vực tại một thời điểm**.
- Một khu vực có **nhiều quầy**.
- Một nhân viên bán hàng thường thuộc **khu vực**, không mặc định gắn cố định với một `branch_id`.
- Khi điều chuyển quầy/khu vực hoặc đổi người quản lý, cần **lưu lịch sử hiệu lực** và không thay đổi chứng từ cũ.

### 2.2. Đăng ký và xếp lịch

Nhân viên bán hàng có thể là sinh viên và chỉ làm khoảng 4–5 buổi/tuần; lịch học và thời gian rảnh có thể thay đổi. Quy trình mục tiêu:

1. **Đăng ký thời gian có thể làm việc.**
2. Quản lý khu vực xem yêu cầu nhân lực tại từng quầy, ca và ngày.
3. **Phân công** nhân viên vào quầy/ngày/ca phù hợp.
4. **Công bố** lịch cho nhân viên.
5. **Điều chỉnh** nếu nghỉ/đổi ca và giữ lịch sử thay đổi.

Ví dụ (minh họa, không phải lịch thật):

| Ngày | Ca | Quầy |
|---|---|---|
| Thứ Hai | Sáng | Quầy A |
| Thứ Ba | Chiều | Quầy B |
| Thứ Tư | Nghỉ | — |
| Thứ Năm | Sáng | Quầy C |
| Thứ Sáu | Nghỉ | — |

**Quy tắc kiểm soát:** Không phân công hai ca trùng giờ; không thao tác tại mọi quầy chỉ vì thuộc cùng khu vực; quyền tác nghiệp phải liên hệ với phân công/địa điểm và thời điểm; lưu vết người đổi lịch. Có model hỗ trợ trong snapshot Backend, nhưng **chưa có bằng chứng E2E toàn bộ luồng lịch đã PASS**.

## 3. Kho bếp trung tâm

### 3.1. Hiện trạng và nhiệm vụ

Theo mô hình đã mô tả, hệ thống có **một kho bếp trung tâm cố định**. Nơi đây lưu trữ, tiếp nhận, sơ chế/pha chế, chuẩn bị, đóng gói và phân phối nguyên liệu cho các quầy. Kiến trúc nên mở rộng được thành nhiều kho.

### 3.2. Các loại vật tư cần phân biệt

- Nguyên liệu đầu vào; vật tư và bao bì.
- Bán thành phẩm và thành phẩm đã pha chế.
- Lô hàng, hạn dùng và điều kiện bảo quản.
- Hao hụt và sản lượng thực tế sau sơ chế/pha chế.

Quy trình định hướng:

```text
Nguyên liệu đầu vào
    → Kiểm tra số lượng/chất lượng
    → Sơ chế hoặc pha chế tại kho
    → Ghi nhận nguyên liệu thực dùng, hao hụt, sản lượng
    → Đóng gói và phân bổ theo nhu cầu quầy
```

Hệ thống cần truy vết người thực hiện, thời điểm, công thức/phiên bản, lượng đầu vào và sản phẩm đầu ra. Một phần đã có model kho và mẻ sản xuất trong snapshot; việc triển khai E2E cần kiểm tra tiếp.

## 4. Giao hàng buổi sáng

### 4.1. Quy trình nghiệp vụ

Mục tiêu giao đủ nguyên liệu **trước giờ quầy mở bán**. Một chuyến có thể giao nhiều quầy, kể cả qua nhiều khu vực khi đã được điều phối.

```mermaid
flowchart TD
    A[Tổng hợp tồn kho và nhu cầu quầy]
    B[Lập kế hoạch bổ sung]
    C[Người có thẩm quyền xác nhận]
    D[Kho chuẩn bị và soạn hàng]
    E[Kiểm đếm, xác nhận xuất kho]
    F[Nhân viên giao hàng nhận chuyến]
    G[Giao tới các quầy]
    H[Nhân viên quầy kiểm đếm thực nhận]
    I{Khớp chứng từ?}
    J[Xác nhận nhận hàng]
    K[Ghi nhận thiếu, sai, hỏng]
    L[Quản lý phối hợp xử lý]
    M[Hoàn tất và lưu lịch sử]
    A --> B --> C --> D --> E --> F --> G --> H --> I
    I -->|Có| J --> M
    I -->|Không| K --> L --> M
```

### 4.2. Trạng thái cần phân biệt

1. Đang chuẩn bị / đã soạn hàng.
2. Đã xác nhận **xuất kho**.
3. Đang vận chuyển.
4. Đã bàn giao thực tế tại quầy.
5. Đã xác nhận **thực nhận**.
6. Có chênh lệch cần xử lý hoặc đã hoàn tất.

**Quy tắc cốt lõi:** `Xuất hàng tại kho` **không đồng nghĩa** `quầy đã nhận đủ hàng`. Chỉ cập nhật số thực nhận theo phiếu/luồng xác nhận hợp lệ; không tự cộng toàn bộ kế hoạch vào tồn quầy.

### 4.3. Sự cố cần hỗ trợ

Giao thiếu, giao sai, hàng hỏng, giao trễ, quầy thiếu nguyên liệu đột xuất, không tìm thấy người nhận, chuyến giao không thể hoàn tất, hoặc phiếu giao lệch số kiểm đếm. Cần có ảnh minh chứng và sự kiện xử lý khi quy trình yêu cầu.

## 5. Nhập kho, tồn kho, xuất/điều chuyển và kiểm kê

### 5.1. Nhập kho

Lưu nhà cung cấp, phiếu nhập, mặt hàng, đơn vị, giá, số lượng dự kiến/thực nhận, người nhập, thời gian, lô và hạn dùng (nếu hỗ trợ). Sai lệch cần có hướng xử lý cụ thể.

### 5.2. Xuất kho và điều chuyển

Phân biệt xuất cho quầy, xuất phục vụ sản xuất, hàng trả nhà cung cấp, hàng hỏng/hết hạn. Từng phát sinh cần lý do, người thực hiện, nguồn, đích, loại chứng từ và trạng thái.

```text
Yêu cầu bổ sung/điều chuyển
    → Phê duyệt kế hoạch
    → Soạn và xác nhận xuất hàng
    → Giao hàng / vận chuyển
    → Quầy kiểm đếm, xác nhận số thực nhận
    → Cập nhật tồn kho theo chứng từ hợp lệ
```

### 5.3. Kiểm kê

- Theo dõi số đầu kỳ, nhập, xuất, tồn dự kiến.
- Ghi kết quả đếm thực tế và chênh lệch.
- Chứng minh hao hụt, hàng hỏng, sai lệch qua ghi chú/ảnh khi cần.
- Điều chỉnh tồn phải theo chính sách phê duyệt, không sửa lén số dư và không mất lịch sử.
- Theo dõi hạn sử dụng, kiểm soát hàng sắp hết hạn/hàng gần mức tối thiểu.

**Không đồng nhất báo cáo bán hàng với cập nhật tồn kho chính thức.** Việc trừ tồn phải dựa trên quy tắc được phê duyệt, công thức, chứng từ và lịch sử giao dịch.

## 6. Báo cáo bán hàng và đối soát theo ca

### 6.1. Trách nhiệm từng vai trò

- **Nhân viên bán hàng:** ghi số lượng bán theo sản phẩm/size, kênh thanh toán, thu chi, kiểm đếm tiền; lưu nháp hoặc gửi.
- **Quản lý khu vực:** xem báo cáo thuộc quầy/phạm vi mình quản lý, yêu cầu sửa hoặc duyệt.
- **ADMIN:** giám sát KPI, lịch sử và trạng thái toàn hệ thống.

### 6.2. Luồng trạng thái

```mermaid
flowchart TD
    A[Nhân viên lập báo cáo] --> B[DRAFT]
    B --> C[SUBMITTED]
    C --> D{Quản lý kiểm tra}
    D -->|Trả lại| E[RETURNED]
    E --> B
    D -->|Hợp lệ| F[APPROVED]
    F --> G[Dashboard số liệu chính thức]
```

### 6.3. Các trường dữ liệu mục tiêu

Quầy/chi nhánh, ngày kinh doanh, ca, người lập, sản phẩm/size, số lượng, đơn giá lịch sử, giảm giá, hoàn tiền, thu qua tiền mặt/chuyển khoản/kênh khác, chi phí vận hành, tiền đầu ca, tiền bàn giao, tiền thực đếm và ghi chú phát sinh.

### 6.4. Công thức nghiệp vụ tham chiếu

```text
Doanh thu gộp = Tổng (số lượng × đơn giá tại thời điểm bán)

Doanh thu kỳ vọng = Doanh thu gộp - giảm giá - hoàn tiền liên quan

Thu ròng ghi nhận = Tổng tiền thu qua các kênh - hoàn tiền/điều chỉnh liên quan

Chênh lệch doanh thu = Thu ròng ghi nhận - doanh thu kỳ vọng

Tiền mặt kỳ vọng = Tiền đầu ca + tiền mặt đã thu
                  - hoàn tiền mặt - chi tiền mặt - tiền đã bàn giao

Chênh lệch tiền mặt = Tiền thực đếm cuối ca - tiền mặt kỳ vọng
```

Các công thức là **mô tả nghiệp vụ gốc**, không mặc định phản ánh toàn bộ trường hợp đặc biệt trong code. **Backend và tài liệu đặc tả đã duyệt** phải xác định công thức chính thức.

### 6.5. Quy tắc xét duyệt

- Người gửi không được tự duyệt báo cáo của mình.
- STAFF không được tự duyệt.
- Quản lý chỉ được xem/duyệt trong phạm vi quyền.
- Mỗi lần chỉnh sửa/trả lại phải có lịch sử hoặc phiên bản.
- Báo cáo đã duyệt phải bảo toàn số liệu lịch sử; chỉ bản hợp lệ mới đưa vào KPI chính thức.

## 7. Camera và minh chứng nghiệp vụ

Ứng dụng dùng Camera trung tâm để ghi nhận ảnh giao nhận, kiểm kê, sự cố/hỏng hóc; có thể mở rộng quét QR/mã trong tương lai. Thiết kế đã triển khai dùng dấu giờ/ngày, logo, địa điểm/tọa độ, template và lưu ảnh vào album.

- Bản ảnh **đóng dấu** là dữ liệu cần lưu, không chỉ hiển thị overlay trong màn hình.
- Phân biệt ảnh **lưu vào album máy cá nhân** với Evidence **đã upload và được Server ghi nhận**.
- Từ chối GPS không được dẫn đến tự điền vị trí giả.
- Thời gian đóng dấu phải cố định tại lúc chụp; tách `capturedAt` của máy và `serverReceivedAt` khi đối chiếu.
- Người dùng chỉ được truy cập ảnh ở những phiếu/địa điểm mình có quyền.
- Hash file đảm bảo đối chiếu nội dung đang lưu; không chứng minh ảnh/định vị là bằng chứng độc lập không thể sửa.

## 8. Định hướng AI

AI được xác định là **công cụ hỗ trợ** quyết định, không phải cấp phê duyệt tự động:

| Hướng | Đầu vào | Đầu ra dự kiến |
|---|---|---|
| Dự báo nguyên liệu | Sản lượng bán, tồn kho, ngày trong tuần, ngày lễ | Dự báo nhu cầu từng quầy/nguyên liệu |
| Gợi ý bổ sung | Tồn quầy, tồn kho trung tâm, mức an toàn | Lượng đề xuất mua hoặc điều chuyển |
| Điều phối giao hàng | Lượng cần giao, địa điểm quầy, năng lực vận chuyển | Đề xuất gom hàng và tuyến giao |
| Phát hiện bất thường | Tiêu hao thực tế, lý thuyết, hao hụt | Cảnh báo cần rà soát |
| Hạn dùng/FEFO | Lô, hạn dùng, tồn kho | Ưu tiên sử dụng hàng gần hết hạn |
| Hỗ trợ nhập liệu | Hóa đơn/phiếu giao/nhãn | Bản nháp thông tin cần người kiểm tra |

```text
Dữ liệu bán hàng và tồn kho
   → AI phân tích nhu cầu từng quầy
   → Đề xuất số lượng cần chuẩn bị và phân bổ
   → Đề xuất gom hàng/tuyến giao
   → Người có thẩm quyền xem, chỉnh sửa và phê duyệt
   → Backend thực thi kế hoạch hợp lệ
```

Không dùng cảnh báo AI để kết luận nhân viên có sai phạm; mọi dữ liệu được AI trích xuất cần được xác minh trước khi lưu chính thức.

## 9. Những nguyên tắc không được phá vỡ

1. Nhân viên bán hàng **không** gắn cố định vào một quầy.
2. Quản lý khu vực **không** mặc định quản lý một quầy duy nhất.
3. Kho trung tâm khác quầy bán; nhân viên kho/giao hàng không thuộc cố định quầy bán.
4. Phiếu xuất kho khác phiếu nhận thực tế.
5. Không cập nhật tồn khi không có chứng từ/sự kiện hợp lệ.
6. Người lập báo cáo không được tự duyệt.
7. Không sửa dữ liệu giá bán trong các chứng từ lịch sử khi thay đổi catalog.
8. Không xóa dấu vết thay đổi lịch, tiền, tồn kho hoặc phê duyệt.
9. AI không tự ra quyết định gây thay đổi tồn kho chính thức.
10. Khi yêu cầu có vẻ thiếu so với code, **đối chiếu schema/route/test hiện tại** trước khi kết luận phải viết lại.

Liên kết: [README](../../README.md) · [Kiến trúc](ARCHITECTURE.md) · [Roadmap](ROADMAP.md).
