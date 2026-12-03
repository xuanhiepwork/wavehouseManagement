export type CatalogErrorCode =
  | 'CONFIGURATION' | 'BAD_REQUEST' | 'NOT_FOUND' | 'CONFLICT' | 'SERVER_ERROR'
  | 'HTTP_ERROR' | 'NETWORK' | 'MALFORMED_RESPONSE' | 'TIMEOUT'

const messages: Record<CatalogErrorCode, string> = {
  CONFIGURATION: "Cấu hình VITE_API_BASE_URL bằng địa chỉ HTTP(S) cục bộ hợp lệ (tên miền hoặc /api).",
  BAD_REQUEST: "Yêu cầu danh mục không hợp lệ.",
  NOT_FOUND: "Không tìm thấy bản ghi danh mục.",
  CONFLICT: "Yêu cầu danh mục xung đột với dữ liệu hiện tại.",
  SERVER_ERROR: "Dịch vụ danh mục gặp lỗi.",
  HTTP_ERROR: "Yêu cầu danh mục thất bại.",
  NETWORK: "Không thể kết nối dịch vụ danh mục.",
  MALFORMED_RESPONSE: "Dịch vụ danh mục trả phản hồi không hợp lệ.",
  TIMEOUT: "Yêu cầu danh mục hết thời gian. Kết quả có thể chưa xác định.",
}

/** Contains no server body, request payload, URL, or original exception/cause. */
export class CatalogApiError extends Error {
  readonly code: CatalogErrorCode
  readonly status?: number

  constructor(code: CatalogErrorCode, status?: number) {
    super(messages[code])
    this.name = 'CatalogApiError'
    this.code = code
    this.status = status
  }
}

export function httpError(status: number): CatalogApiError {
  const code = status === 400 ? 'BAD_REQUEST' : status === 404 ? 'NOT_FOUND'
    : status === 409 ? 'CONFLICT' : status >= 500 ? 'SERVER_ERROR' : 'HTTP_ERROR'
  return new CatalogApiError(code, status)
}
