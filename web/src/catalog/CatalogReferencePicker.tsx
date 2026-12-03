import { useCallback, useId, useState } from 'react'
import type { CatalogClient, Ingredient, PageEnvelope, Product } from '../api/catalog'
import { useCatalogRead } from './useCatalogRead'

export type CatalogReferenceClient = {
  products: Pick<CatalogClient['products'], 'list'>
  ingredients: Pick<CatalogClient['ingredients'], 'list'>
}

interface SharedProps {
  client: CatalogReferenceClient
  selectedIds?: readonly string[]
  disabled?: boolean
  visible?: boolean
}

export type CatalogReferencePickerProps = SharedProps & (
  | { kind: 'product'; onSelect: (product: Product) => void }
  | { kind: 'ingredient'; onSelect: (ingredient: Ingredient) => void }
)

interface SelectionQuery {
  search: string
  available: boolean
  page: number
  limit: number
}

// Hiding or changing picker kind unmounts its read state; the parent owns selections and quantities.
export default function CatalogReferencePicker(props: CatalogReferencePickerProps) {
  return props.visible === false ? null : <ReferencePicker key={props.kind} {...props} />
}

function ReferencePicker(props: CatalogReferencePickerProps) {
  const { client, kind, disabled = false, selectedIds = [] } = props
  const id = useId()
  const plural = kind === 'product' ? 'sản phẩm' : 'nguyên liệu'
  const title = kind === 'product' ? "Chọn sản phẩm" : "Chọn nguyên liệu"
  const [search, setSearch] = useState('')
  const [available, setAvailable] = useState(true)
  const [query, setQuery] = useState<SelectionQuery>({ search: '', available: true, page: 1, limit: 10 })
  const load = useCallback(async (): Promise<PageEnvelope<Product | Ingredient>> => {
    const paging = { page: query.page, limit: query.limit, search: query.search || undefined }
    return kind === 'product'
      ? client.products.list({ ...paging, isAvailable: query.available })
      : client.ingredients.list({ ...paging, isActive: query.available })
  }, [client, kind, query])
  const state = useCatalogRead(load)
  const selected = new Set(selectedIds.map(value => value.toLowerCase()))

  function apply() {
    setQuery(previous => ({ ...previous, search: search.trim(), available, page: 1 }))
  }

  function select(item: Product | Ingredient) {
    if (disabled || selected.has(item._id.toLowerCase())) return
    if (props.kind === 'product' && 'prices' in item) props.onSelect(item)
    else if (props.kind === 'ingredient' && 'costPrice' in item) props.onSelect(item)
  }

  return <section className="reference-picker" aria-label={title}>
    <h3>{title}</h3>
    <fieldset disabled={disabled}>
      <legend className="sr-only">{title} bộ lọc và kết quả</legend>
      <div className="reference-filters">
        <label htmlFor={`${id}-search`}>Tìm kiếm {plural}
          <input id={`${id}-search`} type="search" value={search} placeholder="Mã hoặc tên"
            onChange={event => setSearch(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') { event.preventDefault(); apply() }
            }} />
        </label>
        <label htmlFor={`${id}-status`}>{kind === 'product' ? "Tình trạng bán" : "Trạng thái nguyên liệu"}
          <select id={`${id}-status`} value={String(available)} onChange={event => setAvailable(event.target.value === 'true')}>
            <option value="true">{kind === 'product' ? "Đang bán (mặc định)" : "Đang hoạt động (mặc định)"}</option>
            <option value="false">{kind === 'product' ? "Ngừng bán" : "Ngừng hoạt động"}</option>
          </select>
        </label>
        <button type="button" onClick={apply}>Áp dụng bộ lọc {plural}</button>
      </div>
      {!query.available && <p className="reference-warning">
        {kind === 'product'
          ? "Sản phẩm ngừng bán có thể dùng trong bản nháp chưa hoạt động; chưa xác nhận đủ điều kiện kích hoạt."
          : "Nguyên liệu ngừng hoạt động có thể dùng trong bản nháp; chưa xác nhận đủ điều kiện kích hoạt."}
      </p>}
      <div aria-busy={state.loading}>
        {state.loading && <p className="feedback" role="status">Đang tải {plural} để lựa chọn…</p>}
        {state.error && <div className="feedback error-state" role="alert">
          <p>Không thể tải dữ liệu {plural} để lựa chọn. {state.error}</p>
          <button type="button" onClick={state.retry}>Thử lại {plural} lựa chọn</button>
        </div>}
        {state.data && (state.data.data.length === 0
          ? <p className="feedback empty-state">Không tìm thấy {plural} phù hợp bộ lọc.</p>
          : <div className="table-scroll" role="region" aria-label={`Kết quả ${title}`} tabIndex={0}>
            <table>
              <caption className="sr-only">{title} kết quả</caption>
              <thead><tr><th scope="col">Mã / Tên</th><th scope="col">Danh mục</th>
                <th scope="col">{kind === 'product' ? "Kích cỡ hỗ trợ" : "Đơn vị tính"}</th>
                <th scope="col">{kind === 'product' ? "Tình trạng bán" : "Trạng thái"}</th>
                <th scope="col"><span className="sr-only">Chọn {plural}</span></th></tr></thead>
              <tbody>{state.data.data.map(item => {
                const isSelected = selected.has(item._id.toLowerCase())
                const active = 'isAvailable' in item ? item.isAvailable : item.isActive
                return <tr key={item._id}>
                  <th scope="row"><span className="record-name">{item.name}</span><span className="record-code">{item.code}</span><code>{item._id}</code></th>
                  <td>{item.category}</td>
                  <td>{'prices' in item
                    ? (['S', 'M', 'L'] as const).filter(size => item.prices.some(price => price.size === size)).join(', ')
                    : item.unit}</td>
                  <td><span className={`status ${active ? 'positive' : 'neutral'}`}>
                    {kind === 'product' ? (active ? "Đang bán" : "Ngừng bán") : (active ? "Đang hoạt động" : "Ngừng hoạt động")}
                  </span></td>
                  <td><button type="button" disabled={disabled || isSelected} aria-pressed={isSelected}
                    aria-label={`${isSelected ? "Đã chọn" : kind === 'product' ? "Chọn" : "Thêm"} ${item.name}`}
                    onClick={() => select(item)}>
                    {isSelected ? (kind === 'product' ? "Đã chọn" : "Đã thêm") : kind === 'product' ? "Chọn" : "Thêm"}
                  </button></td>
                </tr>
              })}</tbody>
            </table>
          </div>)}
      </div>
      <footer className="pagination" aria-label={`Phân trang ${title}`}>
        <label htmlFor={`${id}-limit`}>{kind === 'product' ? "Sản phẩm" : "Nguyên liệu"} mỗi trang
          <select id={`${id}-limit`} value={query.limit} onChange={event => {
            const limit = Number(event.target.value)
            setQuery(previous => ({ ...previous, page: 1, limit }))
          }}>
            {[10, 20, 50].map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <span aria-live="polite">{state.data
          ? `Trang ${state.data.pagination.page} of ${state.data.pagination.totalPages || 1}`
          : `Trang ${query.page}`}</span>
        <div><button type="button" aria-label={`Trước ${plural} page`} disabled={disabled || query.page <= 1 || state.loading}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page - 1 }))}>Trước</button>
          <button type="button" aria-label={`Sau ${plural} page`}
            disabled={disabled || !state.data || query.page >= state.data.pagination.totalPages || state.loading}
            onClick={() => setQuery(previous => ({ ...previous, page: previous.page + 1 }))}>Sau</button></div>
      </footer>
    </fieldset>
  </section>
}
