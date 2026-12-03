/** Presentation-only translations; never use these values in API requests or filters. */
const codes: Record<string,string> = {
    DRAFT:'Nháp', SCHEDULED:'Chính thức', CANCELLED:'Đã hủy', PUBLISHED:'Đã công bố',
    SUBMITTED:'Chờ duyệt', APPROVED:'Đã duyệt', RETURNED:'Trả về chỉnh sửa', REJECTED:'Từ chối',
    POSTED:'Đã ghi sổ', CONVERTED:'Đã tạo chuyến', CREATED:'Đã tạo', UPDATED:'Đã cập nhật',
    REACTIVATED:'Đã khôi phục', RESOLVED:'Đã xử lý', OPEN:'Chờ xử lý', CLOSED:'Đã đóng',
    DISPATCHED:'Đã xuất hàng', RECEIVED:'Đã nhận hàng', IN_TRANSIT:'Đang giao hàng', COMPLETED:'Đã hoàn tất',
    OPENING:'Tồn đầu kỳ', TRANSFER_IN:'Nhập điều chuyển', TRANSFER_OUT:'Xuất điều chuyển', COUNT_ADJUSTMENT:'Điều chỉnh kiểm kê', RECIPE_CONSUMPTION:'Tiêu hao theo công thức', RECEIPT:'Nhập kho', ISSUE:'Xuất kho', TRANSFER:'Chuyển kho', PRODUCTION_INPUT:'Nguyên liệu sản xuất', PRODUCTION_OUTPUT:'Thành phẩm',
    DELIVERY_OUT:'Xuất giao hàng', DELIVERY_IN:'Nhận hàng giao', STOCK_COUNT:'Kiểm kê', ADJUSTMENT:'Điều chỉnh', WRITE_OFF:'Ghi giảm tồn',
    B7_FALLBACK:'Dự báo theo quy tắc B7', AI_OVERLAY_UNAVAILABLE:'Chưa có dự báo AI', AI2_ML:'Dự báo học máy', B7_HEURISTIC:'Quy tắc B7',
    MORNING:'Ca sáng', AFTERNOON:'Ca chiều', EVENING:'Ca tối',
    piece:'Cái', kg:'kg', g:'g', ml:'ml', l:'lít', liter:'lít', L:'lít', pcs:'Cái',
};
export function viLabel(value: unknown):string {
    if (typeof value !== 'string' || !value) return '—';
    return Object.prototype.hasOwnProperty.call(codes,value) ? codes[value] : 'Chưa xác định';
}
