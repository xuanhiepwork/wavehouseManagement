import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { CatalogApiError } from '../api/catalog'
import type { CatalogClient, Ingredient, PageEnvelope, ProductSize, Recipe } from '../api/catalog'
import { useCatalogRead } from './useCatalogRead'
import type { RecipeLifecycleModel } from './useRecipeLifecycle'
import './RecipeLifecycle.css'

// History reads remain separate from the explicitly opened lifecycle review.
type HistoryClient = {
  products: Pick<CatalogClient['products'], 'list' | 'detail'>
  ingredients: Pick<CatalogClient['ingredients'], 'detail'>
  recipes: Pick<CatalogClient['recipes'], 'list'>
}
export interface RecipeHistoryContext { productId: string; size?: ProductSize }
const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
const focusHeading = (node: HTMLHeadingElement | null) => { node?.focus() }

function ReadError({ message, retry, label }: { message: string; retry: () => void; label: string }) {
  return <div className="error-state" role="alert"><p>{message}</p><button type="button" onClick={retry}>{label}</button></div>
}

function ProductPicker({ client, context, onChange }: {
  client: HistoryClient; context?: RecipeHistoryContext; onChange: (context?: RecipeHistoryContext) => void
}) {
  const id = useId()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ search: '', page: 1 })
  const load = useCallback(() => client.products.list({ search: query.search || undefined, page: query.page, limit: 20 }), [client, query])
  const state = useCatalogRead(load)
  const selectedProduct = state.data?.data.find(product => context && sameId(product._id, context.productId))
  return <section className="history-product-picker" aria-label="Chọn sản phẩm xem lịch sử">
    <h3>Chọn sản phẩm</h3>
    <div className="history-product-search">
      <label htmlFor={`${id}-search`}>Tìm sản phẩm xem lịch sử<input id={`${id}-search`} type="search" value={search}
        placeholder="Mã hoặc tên" onChange={event => setSearch(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setQuery({ search: search.trim(), page: 1 }) } }} /></label>
      <button type="button" onClick={() => setQuery({ search: search.trim(), page: 1 })}>Tìm sản phẩm</button>
    </div>
    <p className="muted">Bao gồm sản phẩm đang bán và ngừng bán. Thông tin sản phẩm là dữ liệu hiện tại.</p>
    {state.loading && <p role="status">Đang tải sản phẩm xem lịch sử…</p>}
    {state.error && <ReadError message={state.error} retry={state.retry} label="Tải lại sản phẩm xem lịch sử" />}
    <label htmlFor={`${id}-product`}>Sản phẩm xem lịch sử<select id={`${id}-product`} value={selectedProduct?._id ?? context?.productId ?? ''}
      onChange={event => onChange(event.target.value ? { productId: event.target.value } : undefined)}>
      <option value="">Chọn sản phẩm</option>
      {context && !selectedProduct
        && <option value={context.productId}>{context.productId} (sản phẩm đã chọn)</option>}
      {state.data?.data.map(product => <option key={product._id} value={product._id}>
        {product.code} / {product.name}{product.isAvailable ? '' : " (ngừng bán)"}
      </option>)}
    </select></label>
    {state.data?.data.length === 0 && <p>Không tìm thấy sản phẩm phù hợp.</p>}
    <footer className="pagination" aria-label="Phân trang chọn sản phẩm">
      <span aria-live="polite">Trang sản phẩm {state.data?.pagination.page ?? query.page} / {state.data?.pagination.totalPages || 1}</span>
      <div><button type="button" aria-label="Trang sản phẩm trước" disabled={query.page <= 1 || state.loading}
        onClick={() => setQuery(previous => ({ ...previous, page: previous.page - 1 }))}>Trước</button>
        <button type="button" aria-label="Trang sản phẩm sau" disabled={!state.data || query.page >= state.data.pagination.totalPages || state.loading}
          onClick={() => setQuery(previous => ({ ...previous, page: previous.page + 1 }))}>Sau</button></div>
    </footer>
  </section>
}

// Share current Ingredient metadata within these reads. Failures remain independently retryable.
function ingredientReader(client: HistoryClient) {
  const pending = new Map<string, Promise<Ingredient>>()
  return (id: string) => {
    const key = id.toLowerCase()
    let result = pending.get(key)
    if (!result) {
      result = Promise.resolve().then(() => client.ingredients.detail(id)).then(({ data }) => {
        if (!sameId(data._id, id)) throw new CatalogApiError('MALFORMED_RESPONSE')
        return data
      }).catch(error => { pending.delete(key); throw error })
      pending.set(key, result)
    }
    return result
  }
}
function IngredientReference({ id, read }: { id: string; read: ReturnType<typeof ingredientReader> }) {
  const load = useCallback(() => read(id), [read, id])
  const state = useCatalogRead(load)
  return <div className="history-reference">
    <code>{id}</code>
    {state.loading && <span role="status">Đang tải thông tin nguyên liệu hiện tại…</span>}
    {state.error && <ReadError message={`Không tải được thông tin nguyên liệu hiện tại. ${state.error}`} retry={state.retry} label={`Tải lại nguyên liệu ${id}`} />}
    {state.data && <><strong>{state.data.name}</strong><span>Mã hiện tại: {state.data.code} · Đơn vị hiện tại: {state.data.unit}</span>
      <span className={`status ${state.data.isActive ? 'positive' : 'neutral'}`}>{state.data.isActive ? "Nguyên liệu đang hoạt động" : "Nguyên liệu ngừng hoạt động"}</span></>}
  </div>
}
function RecipeData({ recipe, read }: { recipe: Recipe; read: ReturnType<typeof ingredientReader> }) {
  return <>
    <dl className="history-version-fields">
      <div><dt>Mã công thức (UUID)</dt><dd><code>{recipe._id}</code></dd></div>
      <div><dt>Mã sản phẩm (UUID)</dt><dd><code>{recipe.productId}</code></dd></div>
      <div><dt>Kích cỡ</dt><dd>{recipe.size}</dd></div>
      <div><dt>Ngày tạo</dt><dd><time dateTime={recipe.createdAt}>{recipe.createdAt}</time></dd></div>
      <div><dt>Ngày cập nhật</dt><dd><time dateTime={recipe.updatedAt}>{recipe.updatedAt}</time></dd></div>
    </dl>
    <h4>Nguyên liệu và định lượng</h4>
    {recipe.ingredients.length === 0 ? <p>Công thức lịch sử không có nguyên liệu. Danh sách trống là dữ liệu lịch sử hợp lệ.</p>
      : <ul className="history-ingredients">{recipe.ingredients.map(item => <li className="history-ingredient" key={item.ingredientId}>
        <IngredientReference id={item.ingredientId} read={read} />
        <p>Định lượng trong công thức: <span className="decimal">{item.quantity}</span></p>
      </li>)}</ul>}
  </>
}

function validateContext(rows: Recipe[], productId: string, size: ProductSize) {
  if (rows.some(row => !sameId(row.productId, productId) || row.size !== size)
    || new Set(rows.map(row => row._id.toLowerCase())).size !== rows.length
    || new Set(rows.map(row => row.version)).size !== rows.length) throw new CatalogApiError('MALFORMED_RESPONSE')
}

function HistoryReads({ client, productId, size, onViewRecipe, lifecycle, managementShown }: {
  client: HistoryClient; productId: string; size: ProductSize; onViewRecipe: (id: string, button: HTMLButtonElement) => void
  lifecycle?: RecipeLifecycleModel; managementShown: boolean
}) {
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  // Keep the focused refresh control mounted while replacing read state and its reference cache.
  return <>
    <div className="history-read-heading"><h3>Lịch sử kích cỡ {size}</h3>
      <button type="button" disabled={lifecycle?.locked} onClick={() => setRevision(value => value + 1)}>Tải lại lịch sử và phiên bản đang hoạt động</button></div>
    <HistoryPage key={revision} client={client} productId={productId} size={size} page={page} onPageChange={setPage}
      onViewRecipe={onViewRecipe} lifecycle={lifecycle} managementShown={managementShown} />
  </>
}

function HistoryPage({ client, productId, size, page, onPageChange, onViewRecipe, lifecycle, managementShown }: {
  client: HistoryClient; productId: string; size: ProductSize; page: number
  onPageChange: (page: number) => void
  onViewRecipe: (id: string, button: HTMLButtonElement) => void
  lifecycle?: RecipeLifecycleModel; managementShown: boolean
}) {
  const loadHistory = useCallback(async (): Promise<PageEnvelope<Recipe>> => {
    const result = await client.recipes.list({ productId, size, page, limit: 20 })
    validateContext(result.data, productId, size)
    const expected = Math.min(20, Math.max(0, result.pagination.total - (page - 1) * 20))
    if (result.pagination.page !== page || result.pagination.limit !== 20 || result.data.length !== expected) {
      throw new CatalogApiError('MALFORMED_RESPONSE')
    }
    return result
  }, [client, productId, size, page])
  const loadActive = useCallback(async () => {
    const result = await client.recipes.list({ productId, size, isActive: true })
    validateContext(result.data, productId, size)
    if (result.pagination.page !== 1 || result.pagination.total > 1 || result.data.length !== result.pagination.total
      || result.data.some(row => !row.isActive)) throw new CatalogApiError('MALFORMED_RESPONSE')
    return result.data[0] ?? null
  }, [client, productId, size])
  const history = useCatalogRead(loadHistory)
  const active = useCatalogRead(loadActive)
  const read = useMemo(() => ingredientReader(client), [client])
  const rows = history.data?.data
  const currentActive = active.data
  const completeHistory = history.data && history.data.pagination.total <= 20 && page === 1
  const conflicting = rows && currentActive !== undefined && (
    (completeHistory && currentActive !== null && !rows.some(row => sameId(row._id, currentActive._id)))
    || rows.filter(row => row.isActive).length > 1
    || (currentActive !== null && rows.some(row => row.version === currentActive.version && !sameId(row._id, currentActive._id)))
    || rows.some(row => row.isActive
      ? !currentActive || !sameId(row._id, currentActive._id) || row.version !== currentActive.version
      : currentActive && sameId(row._id, currentActive._id))
  )
  const lifecycleDisabled = !!(lifecycle?.locked || lifecycle?.blockedByCreation || conflicting)
  const activeValidated = !!(currentActive && rows && !history.loading && !history.error && !active.loading && !active.error && !conflicting)
  const confirmedReadWarning = lifecycle?.confirmed ? " Máy chủ đã xác nhận thao tác; dữ liệu hiển thị có thể chưa cập nhật. Chỉ tải lại dữ liệu." : ''
  return <>
    {conflicting && <p className="history-reference-warning" role="alert">Lịch sử và phiên bản đang hoạt động không khớp. Dữ liệu có thể đã thay đổi giữa các lần tải. Hãy tải lại để xác minh.</p>}
    <section className="history-active" aria-label="Công thức đang hoạt động" aria-busy={active.loading}>
      <h3>Phiên bản đang hoạt động</h3>
      {active.loading && <p role="status">Đang tải phiên bản đang hoạt động…</p>}
      {active.error && <ReadError message={`Chưa xác định phiên bản đang hoạt động. ${active.error}${confirmedReadWarning}`} retry={active.retry} label="Tải lại phiên bản đang hoạt động" />}
      {active.data === null && <p role="status">{conflicting ? "Không thấy công thức hoạt động trong kết quả hiện tại, nhưng lịch sử không khớp." : "Chưa có công thức đang hoạt động cho sản phẩm và kích cỡ này."}</p>}
      {active.data && <><p><strong>{conflicting ? "Kết quả tải phiên bản đang hoạt động" : "Công thức đang hoạt động:"} v{active.data.version}</strong></p>
        <RecipeData recipe={active.data} read={read} />
        {managementShown && lifecycle && activeValidated && !rows?.some(recipe => sameId(recipe._id, active.data!._id))
          && <div className="history-lifecycle-actions"><button type="button" disabled={lifecycleDisabled}
            onClick={event => { void lifecycle.begin('deactivate', active.data!, event.currentTarget) }}>Ngừng kích hoạt phiên bản {active.data.version}</button></div>}</>}
    </section>
    <section aria-label="Lịch sử phiên bản công thức" aria-busy={history.loading}>
      <h3>Tất cả phiên bản công thức</h3>
      <p className="muted">Phiên bản đang và ngừng hoạt động theo thứ tự máy chủ. Trạng thái được ghi nhận tại mỗi lần tải.</p>
      {history.loading && <p className="feedback" role="status">Đang tải lịch sử công thức…</p>}
      {history.error && <ReadError message={`Không tải được lịch sử công thức. ${history.error}${confirmedReadWarning}`} retry={history.retry} label="Tải lại lịch sử" />}
      {rows && (rows.length === 0 ? <p className="feedback empty-state" role="status">{history.data!.pagination.total === 0
        ? "Chưa có lịch sử công thức cho sản phẩm và kích cỡ này." : "Trang này không còn phiên bản. Chọn Trước để xem trang trước."}</p>
        : <ol className="history-version-list">{rows.map(recipe => <li className="history-version" key={recipe._id}>
          <article aria-label={`Phiên bản lịch sử ${recipe.version}`}>
            <header><h4>Phiên bản {recipe.version}</h4><span className={`status ${recipe.isActive ? 'positive' : 'neutral'}`}>{recipe.isActive ? "Hoạt động tại lúc tải lịch sử" : "Ngừng hoạt động tại lúc tải lịch sử"}</span>
              {!conflicting && active.data && recipe.isActive && sameId(active.data._id, recipe._id) && <strong>Phiên bản đang hoạt động</strong>}</header>
            <RecipeData recipe={recipe} read={read} />
            <div className="history-lifecycle-actions">
              <button type="button" disabled={lifecycle?.locked} onClick={event => onViewRecipe(recipe._id, event.currentTarget)}>Xem chi tiết phiên bản {recipe.version}</button>
              {managementShown && lifecycle && (!recipe.isActive
                ? <button type="button" disabled={lifecycleDisabled || recipe.ingredients.length === 0}
                  onClick={event => { void lifecycle.begin('activate', recipe, event.currentTarget) }}>Kích hoạt phiên bản {recipe.version}</button>
                : activeValidated && currentActive && sameId(recipe._id, currentActive._id)
                  && <button type="button" disabled={lifecycleDisabled}
                    onClick={event => { void lifecycle.begin('deactivate', recipe, event.currentTarget) }}>Ngừng kích hoạt phiên bản {recipe.version}</button>)}
            </div>
            {managementShown && !recipe.isActive && recipe.ingredients.length === 0 && <p className="muted">Không thể kích hoạt phiên bản không có nguyên liệu.</p>}
          </article>
        </li>)}</ol>)}
    </section>
    <footer className="pagination" aria-label="Phân trang lịch sử công thức">
      <span aria-live="polite">Trang lịch sử {history.data?.pagination.page ?? page} / {history.data?.pagination.totalPages || 1} · 20 phiên bản mỗi trang</span>
      <div><button type="button" aria-label="Trang lịch sử trước" disabled={page <= 1 || history.loading || lifecycle?.locked} onClick={() => onPageChange(page - 1)}>Trước</button>
        <button type="button" aria-label="Trang lịch sử sau" disabled={!history.data || page >= history.data.pagination.totalPages || history.loading || lifecycle?.locked} onClick={() => onPageChange(page + 1)}>Sau</button></div>
    </footer>
  </>
}

function SelectedProduct({ client, context, onChange }: {
  client: HistoryClient; context: RecipeHistoryContext; onChange: (context: RecipeHistoryContext) => void
}) {
  const id = useId()
  const load = useCallback(async () => {
    const { data } = await client.products.detail(context.productId)
    if (!sameId(data._id, context.productId)) throw new CatalogApiError('MALFORMED_RESPONSE')
    return data
  }, [client, context.productId])
  const state = useCatalogRead(load)
  const focusSize = useCallback((node: HTMLSelectElement | null) => { if (!context.size) node?.focus() }, [context.size])
  const sizes = (['S', 'M', 'L'] as const).filter(size => state.data?.prices.some(price => price.size === size))
  return <section className="history-context" aria-label="Chi tiết sản phẩm xem lịch sử">
    <h3>Thông tin sản phẩm hiện tại</h3><code>{context.productId}</code>
    {state.loading && <p role="status">Đang tải thông tin sản phẩm hiện tại…</p>}
    {state.error && <ReadError message={`Không tải được thông tin sản phẩm hiện tại. ${state.error} Vẫn có thể đọc lịch sử theo UUID.`} retry={state.retry} label="Tải lại chi tiết sản phẩm" />}
    {state.data && <><p><strong>{state.data.name}</strong> · Mã hiện tại: {state.data.code} · {state.data.isAvailable ? "Đang bán" : "Ngừng bán"}</p>
      <label htmlFor={`${id}-size`}>Kích cỡ xem lịch sử<select id={`${id}-size`} ref={focusSize} value={context.size ?? ''}
        onChange={event => onChange({ productId: context.productId, size: (event.target.value || undefined) as ProductSize | undefined })}>
        <option value="">Chọn kích cỡ được hỗ trợ</option>
        {context.size && !sizes.includes(context.size) && <option value={context.size}>{context.size} (kích cỡ lịch sử)</option>}
        {sizes.map(size => <option key={size}>{size}</option>)}
      </select></label>
      {context.size && !sizes.includes(context.size) && <p>Sản phẩm hiện không hỗ trợ kích cỡ này. Vẫn có thể xem lịch sử.</p>}</>}
  </section>
}

function LifecycleConfirmation({ lifecycle, onRefresh }: { lifecycle: RecipeLifecycleModel; onRefresh: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const { visible, phase, selection, snapshot } = lifecycle
  useEffect(() => {
    if (visible && ['checking', 'ready', 'blocked', 'uncertain', 'reconciled', 'rejected', 'confirmed'].includes(phase)) heading.current?.focus()
  }, [visible, phase])
  if (!visible || !selection) return null
  const target = snapshot?.target ?? selection.target
  const action = selection.action
  const isActivation = action === 'activate'
  const currentActive = snapshot?.active
  const olderVersion = snapshot?.history.some(recipe => recipe.version > target.version)
  const refreshable = ['uncertain', 'confirmed', 'rejected', 'reconciled', 'blocked'].includes(phase)
  const terminal = ['confirmed', 'reconciled', 'rejected'].includes(phase)
  const alert = ['blocked', 'uncertain', 'rejected'].includes(phase)
  const showBlockingIssues = ['ready', 'blocked', 'rechecking'].includes(phase) && !!snapshot?.issues.length
  const hasSnapshotAlerts = showBlockingIssues || !!snapshot?.referenceErrors.length
  return <section className="recipe-lifecycle-confirmation" role="dialog" aria-modal="false" aria-label="Xác nhận trạng thái công thức" aria-busy={lifecycle.busy}>
    <h3 ref={heading} tabIndex={-1}>{isActivation ? "Kiểm tra kích hoạt công thức" : "Kiểm tra ngừng kích hoạt công thức"}</h3>
    <p className="lifecycle-message" role={alert && !hasSnapshotAlerts ? 'alert' : 'status'}>{lifecycle.message || (lifecycle.busy
      ? phase === 'saving' ? "Đang gửi thao tác đã xác nhận…" : "Đang đọc dữ liệu máy chủ để kiểm tra thao tác…"
      : phase === 'blocked' ? "Thao tác bị chặn. Xem các vấn đề bên dưới." : "Kiểm tra thao tác công thức trước khi xác nhận.")}</p>
    {phase === 'uncertain' && <p className="history-reference-warning">Chưa xác định kết quả. Tải lại dữ liệu máy chủ để quan sát trạng thái. Trạng thái quan sát không chứng minh yêu cầu hoặc người nào gây ra thay đổi.</p>}
    {phase === 'reconciled' && <p>Đã tải lại dữ liệu máy chủ. Chưa thể xác định thao tác này gây ra trạng thái quan sát. Không gửi lại thao tác ghi.</p>}
    {lifecycle.confirmed && <p className="lifecycle-confirmed" role="status">Máy chủ đã xác nhận thao tác. Nếu tải lại thất bại, dữ liệu có thể cũ. Chỉ tải lại dữ liệu.</p>}
    <dl className="history-version-fields">
      <div><dt>Thao tác</dt><dd>{isActivation ? "Kích hoạt" : "Ngừng kích hoạt"} phiên bản {target.version}</dd></div>
      <div><dt>Mã công thức (UUID)</dt><dd><code>{target._id}</code></dd></div>
      <div><dt>Sản phẩm</dt><dd>{snapshot?.product?.name ?? "Không có thông tin sản phẩm hiện tại"}</dd></div>
      <div><dt>Mã sản phẩm (UUID)</dt><dd><code>{target.productId}</code></dd></div>
      <div><dt>Kích cỡ</dt><dd>{target.size}</dd></div>
      <div><dt>Phiên bản đang hoạt động</dt><dd>{snapshot ? currentActive ? <>Phiên bản {currentActive.version}<code>{currentActive._id}</code></> : "Không có công thức đang hoạt động" : "Đang chờ dữ liệu máy chủ"}</dd></div>
    </dl>
    {snapshot?.product && <p>Mã sản phẩm hiện tại: {snapshot.product.code} · Tình trạng bán hiện tại: {snapshot.product.isAvailable ? "Đang bán" : "Ngừng bán"}</p>}
    {!['confirmed', 'reconciled'].includes(phase) && <p className="history-reference-warning">{isActivation
      ? currentActive && !sameId(currentActive._id, target._id)
        ? `Xác nhận kích hoạt phiên bản ${target.version} thay thế phiên bản đang hoạt động ${currentActive.version}. Chỉ phiên bản này hoạt động cho sản phẩm và kích cỡ đó.`
        : `Xác nhận kích hoạt sẽ đưa phiên bản ${target.version} thành công thức đang hoạt động cho sản phẩm và kích cỡ này.`
      : "Chỉ ngừng kích hoạt phiên bản mục tiêu nếu vẫn đang hoạt động; không thay đổi phiên bản khác. Không tự kích hoạt phiên bản cũ."}</p>}
    <p className="muted">Dữ liệu máy chủ vẫn có thể thay đổi sau kiểm tra xác nhận; chưa có bảo đảm cập nhật có điều kiện.</p>
    {isActivation && olderVersion && <p>Số phiên bản không giới hạn kích hoạt. Phiên bản cũ giữ nguyên số phiên bản khi kích hoạt.</p>}
    <h4>Nguyên liệu và định lượng đã ghi nhận</h4>
    {target.ingredients.length === 0 ? <p>Phiên bản này không có nguyên liệu. {isActivation ? "Không thể kích hoạt." : "Ngừng kích hoạt không yêu cầu có nguyên liệu."}</p>
      : <ul className="lifecycle-ingredients">{target.ingredients.map(item => {
        const ingredient = snapshot?.ingredients.find(reference => sameId(reference._id, item.ingredientId))
        return <li key={item.ingredientId}>
          <div className="history-reference"><strong>{ingredient?.name ?? "Không có thông tin nguyên liệu hiện tại"}</strong><code>{item.ingredientId}</code>
            {ingredient && <span>Mã hiện tại: {ingredient.code} · Đơn vị hiện tại: {ingredient.unit} · {ingredient.isActive ? "Nguyên liệu đang hoạt động" : "Nguyên liệu ngừng hoạt động"}</span>}</div>
          <p>Định lượng đã ghi nhận: <span className="decimal">{item.quantity}</span></p>
        </li>
      })}</ul>}
    {showBlockingIssues && snapshot && <div className="lifecycle-issues" role="alert"><h4>Không thể xác nhận thao tác</h4>
      <ul>{snapshot.issues.map((issue, index) => <li key={`${index}:${issue}`}>{issue}</li>)}</ul></div>}
    {!!snapshot?.referenceErrors.length && <div className="lifecycle-reference-errors" role={showBlockingIssues ? undefined : 'alert'}><h4>Không đọc được thông tin tham chiếu hiện tại</h4>
      <ul>{snapshot.referenceErrors.map((error, index) => <li key={`${index}:${error}`}>{error}</li>)}</ul></div>}
    <div className="lifecycle-confirmation-actions">
      <button type="button" className="primary-button" disabled={!lifecycle.canConfirm} onClick={() => { void lifecycle.confirm(onRefresh) }}>{isActivation ? "Xác nhận kích hoạt" : "Xác nhận ngừng kích hoạt"}</button>
      <button type="button" disabled={!lifecycle.canCancel} onClick={lifecycle.cancel}>{terminal ? "Đóng thao tác công thức" : "Hủy thao tác công thức"}</button>
      {refreshable && <button type="button" disabled={lifecycle.busy} onClick={() => { void lifecycle.refreshServerState(onRefresh) }}>Tải lại dữ liệu máy chủ</button>}
    </div>
  </section>
}

export default function RecipeHistory({ client, context, revision, focusRequest, onContextChange, onViewRecipe, close, lifecycle, onLifecycleRefresh }: {
  client: HistoryClient; context?: RecipeHistoryContext; revision: number; focusRequest: number
  onContextChange: (context?: RecipeHistoryContext) => void
  onViewRecipe: (id: string, button: HTMLButtonElement) => void; close: () => void
  lifecycle?: RecipeLifecycleModel; onLifecycleRefresh?: () => void
}) {
  const [managementShown, setManagementShown] = useState(false)
  const managementId = useId()
  return <section className="recipe-history surface" aria-label="Lịch sử phiên bản công thức">
    <div className="panel-heading"><h2 key={focusRequest} tabIndex={-1} ref={focusHeading}>Lịch sử phiên bản công thức</h2><button type="button" disabled={lifecycle?.locked} onClick={close} aria-label="Đóng lịch sử công thức">Đóng</button></div>
    <div className="history-content">
      {lifecycle && <LifecycleConfirmation lifecycle={lifecycle} onRefresh={onLifecycleRefresh ?? (() => {})} />}
      <p>Mã, phiên bản, thời gian và định lượng lấy từ dữ liệu công thức lịch sử. Tên, mã, đơn vị và tình trạng sản phẩm/nguyên liệu là thông tin hiện tại. Không lưu tên và đơn vị lịch sử.</p>
      {lifecycle && <div className="history-management"><button type="button" aria-label={managementShown ? "Ẩn thao tác trạng thái công thức" : "Hiện thao tác trạng thái công thức"} aria-expanded={managementShown} aria-controls={managementId} disabled={lifecycle.locked}
        onClick={() => setManagementShown(value => !value)}>{managementShown ? "Ẩn thao tác trạng thái công thức" : "Hiện thao tác trạng thái công thức"}</button>
        {managementShown && <div id={managementId}><p>Thao tác trạng thái yêu cầu đối chiếu máy chủ và xác nhận riêng trước khi kích hoạt hoặc ngừng kích hoạt.</p>
          {lifecycle.blockedByCreation && <p className="history-reference-warning">Hoàn tất hoặc đối chiếu thao tác tạo công thức trước khi thay đổi trạng thái.</p>}</div>}</div>}
      <fieldset className="history-context-controls" disabled={lifecycle?.locked}>
        <legend className="sr-only">Thông tin xem lịch sử công thức</legend>
        <ProductPicker client={client} context={context} onChange={onContextChange} />
        {context ? <SelectedProduct key={`${context.productId}:${revision}`} client={client} context={context} onChange={onContextChange} />
          : <p>Chọn sản phẩm và kích cỡ để xem lịch sử công thức.</p>}
      </fieldset>
      {context?.size && <HistoryReads key={`${context.productId}:${context.size}:${revision}`} client={client} productId={context.productId} size={context.size} onViewRecipe={onViewRecipe}
        lifecycle={lifecycle} managementShown={managementShown} />}
    </div>
  </section>
}
