import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { CatalogClient, Ingredient, IngredientQuery, PageEnvelope, Product, ProductSize, Recipe, BaseUnit } from '../api/catalog'
import CatalogCreation from './CatalogCreation'
import { useCatalogCreation } from './useCatalogCreation'
import type { CatalogCreationModel, CreationClient } from './useCatalogCreation'
import { useCatalogRead } from './useCatalogRead'
import RecipeCreation from './RecipeCreation'
import RecipeHistory from './RecipeHistory'
import type { RecipeHistoryContext } from './RecipeHistory'
import { useRecipeCreation } from './useRecipeCreation'
import type { RecipeCreationClient, RecipeCreationModel } from './useRecipeCreation'
import { useRecipeLifecycle, useRecipeMutationLock } from './useRecipeLifecycle'
import type { RecipeLifecycleClient, RecipeLifecycleModel } from './useRecipeLifecycle'
import './Catalog.css'
import { emptyCreationDraft } from './creation.validation'
import { emptyRecipeDraft } from './recipe.validation'

// List/detail views receive reads only. Creation models expose no Recipe lifecycle actions.
type ReadClient = { [K in keyof CatalogClient]: Pick<CatalogClient[K], 'list' | 'detail'> }
type WorkspaceClient = ReadClient & CreationClient & RecipeCreationClient & RecipeLifecycleClient & { ingredients: { softDelete?: CatalogClient['ingredients']['softDelete'] } }
type Section = keyof ReadClient
type RecordItem = Ingredient | Product | Recipe
const sections: Section[] = ['ingredients', 'products', 'recipes']
const titles: Record<Section, string> = { ingredients: "Nguyên liệu", products: "Sản phẩm", recipes: "Công thức" }
const descriptions: Record<Section, string> = {
  ingredients: "Quản lý nguyên liệu sử dụng trong công thức.",
  products: "Danh sách sản phẩm và giá theo kích cỡ.",
  recipes: "Theo dõi phiên bản công thức và định lượng nguyên liệu.",
}
function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return <div className="feedback error-state" role="alert"><strong>Không thể tải dữ liệu</strong><p>{message}</p><button type="button" onClick={retry}>Thử lại</button></div>
}
function Status({ active, available = false }: { active: boolean; available?: boolean }) {
  return <span className={`status ${active ? 'positive' : 'neutral'}`}><span aria-hidden="true" />{available ? (active ? "Đang bán" : "Ngừng bán") : (active ? "Đang hoạt động" : "Ngừng hoạt động")}</span>
}
function Prices({ product }: { product: Product }) {
  return <span className="prices">{(['S', 'M', 'L'] as const).map(size => {
    const entry = product.prices.find(price => price.size === size)
    return entry ? <span key={size}><span className="size-label">{size}</span> <span className="decimal">{entry.price}</span></span> : null
  })}</span>
}
// Share reference reads within a result page. Evict failed lookups so Retry requests fresh data.
function referenceReader(client: ReadClient) {
  const products = new Map<string, Promise<Product>>()
  const ingredients = new Map<string, Promise<Ingredient>>()
  function read<T>(cache: Map<string, Promise<T>>, id: string, load: () => Promise<{ data: T }>) {
    let pending = cache.get(id)
    if (!pending) {
      pending = Promise.resolve().then(load).then(value => value.data).catch(error => { cache.delete(id); throw error })
      cache.set(id, pending)
    }
    return pending
  }
  return {
    product: (id: string) => read(products, id, () => client.products.detail(id)),
    ingredient: (id: string) => read(ingredients, id, () => client.ingredients.detail(id)),
  }
}
type ReferenceReader = ReturnType<typeof referenceReader>
function Reference({ id, kind, reader }: { id: string; kind: 'product' | 'ingredient'; reader: ReferenceReader }) {
  const load = useCallback((): Promise<Product | Ingredient> => reader[kind](id), [reader, kind, id])
  const state = useCatalogRead(load)
  return <span className="reference">
    {state.loading && <span role="status">Đang tải {kind === 'product' ? 'sản phẩm' : 'nguyên liệu'}…</span>}
    {state.error && <span><span role="alert">Không có tên. {state.error}</span> <button className="text-button" type="button" onClick={state.retry}>Thử lại tên {kind === 'product' ? 'sản phẩm' : 'nguyên liệu'}</button></span>}
    {state.data && <span className="reference-name">{state.data.name} <Status active={'isActive' in state.data ? state.data.isActive : state.data.isAvailable} available={kind === 'product'} /></span>}
    <code>{id}</code>
  </span>
}
function RecipeIngredients({ recipe, reader }: { recipe: Recipe; reader: ReferenceReader }) {
  return <ul className="recipe-ingredients">{recipe.ingredients.map(item => <li key={item.ingredientId}>
    <Reference kind="ingredient" id={item.ingredientId} reader={reader} />
    <span className="quantity"><span className="muted">Số lượng </span><span className="decimal">{item.quantity}</span></span>
  </li>)}</ul>
}
interface Filters {
  search: string; category: string; unit: string; status: string; productId: string; size: string
  sortBy: IngredientQuery['sortBy']; sortOrder: 'asc' | 'desc'
}
const defaults: Filters = { search: '', category: '', unit: '', status: '', productId: '', size: '', sortBy: 'name', sortOrder: 'asc' }
function FilterForm({ section, onApply }: { section: Section; onApply: (filters: Filters) => void }) {
  const [draft, setDraft] = useState(defaults)
  function field(key: keyof Filters, value: string) { setDraft(previous => ({ ...previous, [key]: value })) }
  function submit(event: FormEvent) { event.preventDefault(); onApply(draft) }
  return <form className="filters" aria-label={`Bộ lọc ${titles[section]}`} onSubmit={submit}>
    {section !== 'recipes' ? <>
      <label className="search-filter">Tìm kiếm<input type="search" value={draft.search} onChange={e => field('search', e.target.value)} placeholder="Mã hoặc tên" /></label>
      <label>Danh mục<input value={draft.category} onChange={e => field('category', e.target.value)} placeholder="Tất cả danh mục" /></label>
    </> : <>
      <label className="search-filter">Mã sản phẩm<input value={draft.productId} onChange={e => field('productId', e.target.value)} placeholder="Tất cả sản phẩm (UUID)" pattern="[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}" /></label>
      <label>Kích cỡ<select value={draft.size} onChange={e => field('size', e.target.value)}><option value="">Tất cả kích cỡ</option>{['S', 'M', 'L'].map(size => <option key={size}>{size}</option>)}</select></label>
    </>}
    {section === 'ingredients' && <label>Đơn vị tính<select value={draft.unit} onChange={e => field('unit', e.target.value)}><option value="">Tất cả đơn vị</option><option value="g">g</option><option value="ml">ml</option><option value="piece">cái</option></select></label>}
    <label>{section === 'products' ? "Tình trạng bán" : "Trạng thái"}<select value={draft.status} onChange={e => field('status', e.target.value)}>
      <option value="">{section === 'ingredients' ? "Đang hoạt động (mặc định)" : "Tất cả"}</option><option value="true">{section === 'products' ? "Đang bán" : "Đang hoạt động"}</option><option value="false">{section === 'products' ? "Ngừng bán" : "Ngừng hoạt động"}</option>
    </select></label>
    {section === 'ingredients' && <>
      <label>Sắp xếp theo<select value={draft.sortBy} onChange={e => field('sortBy', e.target.value)}>{(['name', 'code', 'category', 'unit', 'costPrice', 'minStock', 'createdAt', 'updatedAt'] as const).map(value => <option key={value} value={value}>{({ name: "Tên", code: "Mã", category: "Danh mục", unit: "Đơn vị tính", costPrice: "Giá vốn", minStock: "Tồn tối thiểu", createdAt: "Ngày tạo", updatedAt: "Ngày cập nhật" })[value]}</option>)}</select></label>
      <label>Thứ tự<select value={draft.sortOrder} onChange={e => field('sortOrder', e.target.value)}><option value="asc">Tăng dần</option><option value="desc">Giảm dần</option></select></label>
    </>}
    <div className="filter-actions"><button className="primary-button" type="submit">Áp dụng bộ lọc</button><button type="button" onClick={() => { setDraft(defaults); onApply(defaults) }}>Đặt lại</button></div>
  </form>
}
function Field({ label, children }: { label: string; children: ReactNode }) { return <div><dt>{label}</dt><dd>{children}</dd></div> }
function ProductImage({ url, name }: { url?: string; name: string }) {
  const [failed, setFailed] = useState(false)
  let safe = false
  try { const parsed = new URL(url ?? ''); safe = ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password } catch { /* Optional strings may not be URLs. */ }
  return safe && !failed ? <img className="product-image" src={url} alt={name} referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <div className="image-placeholder">{failed ? "Không tải được ảnh" : "Chưa có ảnh"}</div>
}
function RecordDetails({ item, reader }: { item: RecordItem; reader: ReferenceReader }) {
  return <><h3>{'name' in item ? item.name : `Công thức · ${item.size}`}</h3><dl className="detail-fields">
    <Field label="ID"><code>{item._id}</code></Field>
    {'code' in item && <><Field label="Mã">{item.code}</Field><Field label="Danh mục">{item.category}</Field></>}
    {'costPrice' in item ? <>
      <Field label="Đơn vị tính">{item.unit}</Field><Field label="Giá vốn"><span className="decimal">{item.costPrice}</span></Field><Field label="Tồn kho tối thiểu"><span className="decimal">{item.minStock}</span></Field><Field label="Trạng thái"><Status active={item.isActive} /></Field>
    </> : 'prices' in item ? <>
      <Field label="Tình trạng bán"><Status active={item.isAvailable} available /></Field><Field label="Giá theo kích cỡ"><Prices product={item} /></Field><Field label="Mô tả">{item.description || "Chưa có mô tả."}</Field>
    </> : <>
      <Field label="Sản phẩm"><Reference kind="product" id={item.productId} reader={reader} /></Field><Field label="Kích cỡ">{item.size}</Field><Field label="Phiên bản">{item.version}</Field><Field label="Trạng thái"><Status active={item.isActive} /></Field>
    </>}
    <Field label="Ngày tạo">{item.createdAt}</Field><Field label="Ngày cập nhật">{item.updatedAt}</Field>
  </dl>{'prices' in item && <ProductImage key={item.imageUrl} url={item.imageUrl} name={item.name} />}
    {'ingredients' in item && <><h3>Nguyên liệu và định lượng</h3><RecipeIngredients recipe={item} reader={reader} /></>}
  </>
}
function DetailPanel({ client, section, id, close, lifecycleConfirmed = false }: { client: ReadClient; section: Section; id: string; close: () => void; lifecycleConfirmed?: boolean }) {
  const reader = useMemo(() => referenceReader(client), [client])
  const load = useCallback(async (): Promise<RecordItem> => (await client[section].detail(id)).data, [client, section, id])
  const state = useCatalogRead(load)
  const focusHeading = useCallback((node: HTMLHeadingElement | null) => { node?.focus() }, [])
  return <section className="detail-panel surface" aria-label="Chi tiết bản ghi"><div className="panel-heading"><h2 tabIndex={-1} ref={focusHeading}>Chi tiết bản ghi</h2><button type="button" onClick={close} aria-label="Đóng chi tiết">Đóng</button></div>
    {state.loading && <p className="feedback" role="status">Đang tải chi tiết…</p>}{state.error && <ErrorState message={`${state.error}${lifecycleConfirmed ? " Máy chủ đã xác nhận thao tác; dữ liệu hiển thị có thể chưa cập nhật. Chỉ tải lại dữ liệu." : ''}`} retry={state.retry} />}{state.data && <RecordDetails item={state.data} reader={reader} />}
  </section>
}
function Workspace({ section, client, creation, recipeCreation, lifecycle }: { section: Section; client: WorkspaceClient; creation?: CatalogCreationModel; recipeCreation?: RecipeCreationModel; lifecycle?: RecipeLifecycleModel }) {
  const [filters, setFilters] = useState(defaults)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [selected, setSelected] = useState<string>()
  const [notice, setNotice] = useState('')
  const [deletingIngredientId, setDeletingIngredientId] = useState<string | null>(null)
  const deletingIngredientLock = useRef(false)
  const [detailRevision, setDetailRevision] = useState(0)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyContext, setHistoryContext] = useState<RecipeHistoryContext>()
  const [historyRevision, setHistoryRevision] = useState(0)
  const [historyFocusRequest, setHistoryFocusRequest] = useState(0)
  const historyButton = useRef<HTMLButtonElement | null>(null)
  const historyOpener = useRef<HTMLButtonElement | null>(null)
  const selectionButton = useRef<HTMLButtonElement | null>(null)
  const creationButton = useRef<HTMLButtonElement | null>(null)
  const creationWasVisible = useRef(false)
  const creationOpenedDetails = useRef(false)
  const creationVisible = Boolean(creation?.visible || recipeCreation?.visible)
  useEffect(() => {
    if (creationVisible) creationOpenedDetails.current = false
    if (creationWasVisible.current && !creationVisible && !creationOpenedDetails.current) creationButton.current?.focus()
    creationWasVisible.current = creationVisible
  }, [creationVisible, selected])
  const load = useCallback(async (): Promise<PageEnvelope<RecordItem> & { reader: ReferenceReader }> => {
    const paging = { page, limit }
    const active = filters.status === '' ? undefined : filters.status === 'true'
    let result: PageEnvelope<RecordItem>
    if (section === 'ingredients') result = await client.ingredients.list({ ...paging, search: filters.search.trim() || undefined, category: filters.category.trim() || undefined, unit: (filters.unit || undefined) as BaseUnit | undefined, isActive: active, sortBy: filters.sortBy, sortOrder: filters.sortOrder })
    else if (section === 'products') result = await client.products.list({ ...paging, search: filters.search.trim() || undefined, category: filters.category.trim() || undefined, isAvailable: active })
    else {
      const query = { ...paging, productId: filters.productId.trim() || undefined, size: (filters.size || undefined) as ProductSize | undefined, isActive: active }
      result = await client.recipes.list(query)
      const lastPage = Math.max(1, result.pagination.totalPages)
      if (page > lastPage) result = await client.recipes.list({ ...query, page: lastPage })
    }
    return { ...result, reader: referenceReader(client) }
  }, [client, section, filters, page, limit])
  const state = useCatalogRead(load)
  const data = state.data
  const directoryPage = data?.pagination.page ?? page
  async function stopUsingIngredient(item: Ingredient) {
    if (!item.isActive || !client.ingredients.softDelete || deletingIngredientLock.current) return
    if (!window.confirm(`Ngừng sử dụng nguyên liệu ${item.code} — ${item.name}?\nLịch sử phiếu và công thức vẫn được lưu lại.`)) return
    deletingIngredientLock.current = true
    setDeletingIngredientId(item._id)
    setNotice('')
    try {
      const result = await client.ingredients.softDelete(item._id)
      if (result.data.isActive) throw new Error('Máy chủ chưa xác nhận nguyên liệu đã ngừng sử dụng.')
      setNotice(`Đã ngừng sử dụng nguyên liệu ${item.code}. Dữ liệu lịch sử vẫn được giữ.`)
      if (selected === item._id) setDetailRevision(value => value + 1)
      state.retry()
    } catch {
      // A lost response does not prove failure; do not automatically resend DELETE.
      setNotice(`Chưa xác nhận được kết quả với ${item.code}. Hãy tải lại danh sách/chi tiết trước khi thao tác thêm.`)
      state.retry()
    } finally {
      deletingIngredientLock.current = false
      setDeletingIngredientId(null)
    }
  }
  function select(id: string, button: HTMLButtonElement) { selectionButton.current = button; setSelected(id) }
  function changePage(next: number) { setPage(next); setSelected(undefined); state.retry() }
  function apply(next: Filters) { setFilters({ ...next }); setPage(1); setSelected(undefined) }
  function created(record: Ingredient | Product) {
    setPage(1)
    setSelected(undefined)
    setNotice(`${record.code} đã được tạo. Đang hiển thị trang 1; bộ lọc có thể ẩn bản ghi mới hoặc đưa sang trang khác.`)
    state.retry()
  }
  function refreshRecipes() {
    setDetailRevision(value => value + 1)
    setHistoryRevision(value => value + 1)
    state.retry()
  }
  function recipeCreated(record: Recipe) {
    creationOpenedDetails.current = true
    selectionButton.current = null
    setPage(1)
    setSelected(record._id)
    setHistoryContext({ productId: record.productId, size: record.size })
    setHistoryOpen(true)
    refreshRecipes()
  }
  function openHistory(button: HTMLButtonElement, recipe?: Recipe) {
    if (lifecycle?.locked) return
    historyOpener.current = button
    if (recipe) setHistoryContext({ productId: recipe.productId, size: recipe.size })
    setHistoryFocusRequest(value => value + 1)
    setHistoryOpen(true)
  }
  function closeHistory() {
    setHistoryOpen(false)
    if (historyOpener.current?.isConnected) historyOpener.current.focus()
    else historyButton.current?.focus()
  }
  function viewHistoryRecipe(id: string, button: HTMLButtonElement) {
    select(id, button)
    if (selected === id) setDetailRevision(value => value + 1)
  }
  function viewCreatedReference(id: string, close: () => void) {
    creationOpenedDetails.current = true
    selectionButton.current = null
    setSelected(id)
    setDetailRevision(value => value + 1)
    close()
  }
  function closeDetails() {
    setSelected(undefined)
    if (selectionButton.current?.isConnected) selectionButton.current.focus()
    else creationButton.current?.focus()
  }
  const action = creation ?? recipeCreation
  const title = titles[section]
  return <>
    <header className="workspace-heading"><div><p className="eyebrow">Danh mục / {title}</p><h1>{title}</h1><p className="muted">{descriptions[section]}</p></div>{action && <button ref={creationButton} className="primary-button" type="button" onClick={action.open} disabled={action.busy}>Thêm {section === 'ingredients' ? 'nguyên liệu' : section === 'products' ? 'sản phẩm' : 'công thức'}</button>}</header>
    {notice && <p className="creation-success" role="status">{notice}</p>}
    {creation && <CatalogCreation model={creation} onCreated={created} onRefreshed={state.retry} onViewExisting={id => viewCreatedReference(id, creation.close)} />}
    {recipeCreation?.success && <p className="creation-success" role="status">Phiên bản công thức {recipeCreation.success.version} đã được tạo ở trạng thái chưa hoạt động. Bộ lọc có thể ẩn phiên bản mới hoặc đưa sang trang khác.</p>}
    {recipeCreation && <RecipeCreation client={client} model={recipeCreation} onCreated={recipeCreated} onRefreshed={refreshRecipes} onViewRecipe={id => viewCreatedReference(id, recipeCreation.close)} />}
    {section === 'recipes' && <button ref={historyButton} type="button" aria-expanded={historyOpen} disabled={lifecycle?.locked} onClick={event => openHistory(event.currentTarget)}>Xem lịch sử công thức</button>}
    {section === 'recipes' && historyOpen && <RecipeHistory client={client} context={historyContext} revision={historyRevision} focusRequest={historyFocusRequest}
      onContextChange={setHistoryContext} onViewRecipe={viewHistoryRecipe} close={closeHistory} lifecycle={lifecycle} onLifecycleRefresh={refreshRecipes} />}
    <div className={`catalog-layout ${selected ? 'with-details' : ''}`}>
      <section className="list-panel surface" aria-label={`Danh sách ${title}`}>
        <div className="panel-heading"><div><h2>Danh sách {title}</h2><p className="muted">{data ? `${data.pagination.total} bản ghi phù hợp bộ lọc` : "Tra cứu danh mục"}</p></div></div>
        <FilterForm section={section} onApply={apply} />
        <div aria-busy={state.loading}>
          {state.loading && <div className="feedback" role="status"><span className="loading-dot" aria-hidden="true" />Đang tải {title.toLowerCase()}…</div>}
          {state.error && <ErrorState message={`${state.error}${lifecycle?.confirmed ? " Máy chủ đã xác nhận thao tác; dữ liệu hiển thị có thể chưa cập nhật. Chỉ tải lại dữ liệu." : ''}`} retry={state.retry} />}
          {data && (data.data.length === 0 ? <div className="feedback empty-state"><span aria-hidden="true">∅</span><h3>Không tìm thấy {title.toLowerCase()} phù hợp</h3><p>Thử thay đổi hoặc đặt lại bộ lọc.</p></div> : <div className="table-scroll" role="region" aria-label={`Bảng ${title}`} tabIndex={0}>
            <table><caption className="sr-only">Danh mục {title}</caption><thead><tr>
              {section === 'recipes' ? <><th scope="col">Sản phẩm</th><th scope="col">Kích cỡ</th><th scope="col">Phiên bản</th><th scope="col">Nguyên liệu và định lượng</th><th scope="col">Trạng thái</th></> : <><th scope="col">Mã / Tên</th><th scope="col">Danh mục</th>{section === 'ingredients' ? <><th scope="col">Đơn vị tính</th><th scope="col">Giá vốn</th><th scope="col">Tồn tối thiểu</th><th scope="col">Trạng thái</th></> : <><th scope="col">Giá theo kích cỡ</th><th scope="col">Tình trạng bán</th></>}</>}
              <th scope="col"><span className="sr-only">Chi tiết</span></th>
            </tr></thead><tbody>{data.data.map(item => <tr key={item._id} className={selected === item._id ? 'selected-row' : ''}>
              {'name' in item ? <><th scope="row"><span className="record-name">{item.name}</span><span className="record-code">{item.code}</span></th><td>{item.category}</td>{'costPrice' in item ? <><td>{item.unit}</td><td className="decimal">{item.costPrice}</td><td className="decimal">{item.minStock}</td><td><Status active={item.isActive} /></td></> : <><td><Prices product={item} /></td><td><Status active={item.isAvailable} available /></td></>}</>
                : <><th scope="row"><Reference kind="product" id={item.productId} reader={data.reader} /></th><td>{item.size}</td><td>v{item.version}</td><td><RecipeIngredients recipe={item} reader={data.reader} /></td><td><Status active={item.isActive} /></td></>}
              <td><button className="text-button" type="button" aria-label={'name' in item ? `Xem ${item.name}` : `Xem công thức ${item.size} phiên bản ${item.version} của ${item.productId}`} aria-pressed={selected === item._id} onClick={e => select(item._id, e.currentTarget)}>Chi tiết <span aria-hidden="true">↗</span></button>
                {'costPrice' in item && item.isActive && client.ingredients.softDelete && <button className="text-button catalog-stop-ingredient" type="button"
                    disabled={deletingIngredientId !== null || lifecycle?.locked}
                    aria-label={`Ngừng sử dụng nguyên liệu ${item.name}`}
                    onClick={() => { void stopUsingIngredient(item) }}>
                    {deletingIngredientId === item._id ? 'Đang cập nhật…' : 'Ngừng sử dụng'}
                </button>}
                {'ingredients' in item && <button className="text-button recipe-history-link" type="button" disabled={lifecycle?.locked} aria-label={`Lịch sử công thức ${item.size} phiên bản ${item.version} của ${item.productId}`} onClick={event => openHistory(event.currentTarget, item)}>Lịch sử</button>}</td>
            </tr>)}</tbody></table>
          </div>)}
        </div>
        <footer className="pagination" aria-label="Phân trang"><label>Số dòng mỗi trang<select value={limit} onChange={e => { setLimit(Number(e.target.value)); changePage(1) }}>{[10, 20, 50].map(value => <option key={value}>{value}</option>)}</select></label>
          <span aria-live="polite">{data ? `Trang ${data.pagination.page}/${data.pagination.totalPages || 1}` : `Trang ${page}`}</span><div><button type="button" disabled={directoryPage <= 1 || state.loading} onClick={() => changePage(directoryPage - 1)}>Trước</button><button type="button" disabled={!data || directoryPage >= data.pagination.totalPages || state.loading} onClick={() => changePage(directoryPage + 1)}>Sau</button></div>
        </footer>
      </section>
      {selected && <DetailPanel key={`${selected}:${detailRevision}`} client={client} section={section} id={selected} close={closeDetails} lifecycleConfirmed={lifecycle?.confirmed} />}
    </div>
  </>
}
export default function Catalog({ client, onDirtyChange, onWorkingChange, section: controlledSection }: { section?: Section; client: WorkspaceClient; onDirtyChange?: (value: boolean) => void; onWorkingChange?: (value: boolean) => void }) {
  const [localSection, setSection] = useState<Section>('ingredients')
  const section = controlledSection ?? localSection
  const ingredientCreation = useCatalogCreation('ingredients', client)
  const productCreation = useCatalogCreation('products', client)
  const mutationLock = useRecipeMutationLock()
  const recipeCreation = useRecipeCreation(client, mutationLock)
  const lifecycle = useRecipeLifecycle(client, mutationLock)
  const busy = ingredientCreation.busy || productCreation.busy || recipeCreation.busy || lifecycle.locked
  const dirty = JSON.stringify(ingredientCreation.draft) !== JSON.stringify(emptyCreationDraft())
    || JSON.stringify(productCreation.draft) !== JSON.stringify(emptyCreationDraft())
    || JSON.stringify(recipeCreation.draft) !== JSON.stringify(emptyRecipeDraft())
    || ingredientCreation.phase === 'uncertain' || productCreation.phase === 'uncertain'
    || recipeCreation.phase === 'uncertain' || lifecycle.phase === 'uncertain'
  useEffect(() => { onDirtyChange?.(dirty) }, [dirty, onDirtyChange])
  useEffect(() => { onWorkingChange?.(busy) }, [busy, onWorkingChange])
  useEffect(() => () => { onDirtyChange?.(false); onWorkingChange?.(false) }, [onDirtyChange, onWorkingChange])
  return <div className={`catalog-shell${controlledSection ? ' catalog-embedded' : ''}`}><a className="skip-link" href="#catalog-main">Chuyển đến danh mục</a>
    {!controlledSection && <aside className="sidebar"><div className="brand"><span className="brand-mark" aria-hidden="true">W</span><div>WaveHouse<span>QUẢN LÝ</span></div></div><p className="nav-label">Không gian làm việc</p>
      <nav aria-label="Các mục danh sách">{sections.map((item, index) => <button type="button" key={item} aria-current={section === item ? 'page' : undefined} disabled={busy} onClick={() => setSection(item)}><span className="nav-symbol" aria-hidden="true">{['◫', '◇', '≋'][index]}</span>{titles[item]}</button>)}</nav>
      <div className="sidebar-note"><span className="sidebar-note-dot" aria-hidden="true" /><strong>Quản lý danh mục</strong><p>Nguyên liệu, sản phẩm<br />và công thức liên quan.</p></div>
    </aside>}
    <div className="workspace"><div className="topbar"><span>Không gian làm việc <span aria-hidden="true">/</span> <strong>Danh mục</strong></span><span className="workspace-label">Quản trị Độc Lập</span></div><main id="catalog-main" tabIndex={-1}><Workspace key={section} section={section} client={client} creation={section === 'ingredients' ? ingredientCreation : section === 'products' ? productCreation : undefined} recipeCreation={section === 'recipes' ? recipeCreation : undefined} lifecycle={section === 'recipes' ? lifecycle : undefined} /></main><footer className="workspace-footer">Quản lý Độc Lập <span>Danh mục · Tra cứu và tạo mới</span></footer></div>
  </div>
}
