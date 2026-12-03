import { useEffect, useId, useRef } from 'react'
import type { Recipe } from '../api/catalog'
import CatalogReferencePicker from './CatalogReferencePicker'
import type { RecipeCreationClient, RecipeCreationModel } from './useRecipeCreation'
import { normalizeUuid, recipeMatchesPayload } from './recipe.validation'
import './RecipeLifecycle.css'

export default function RecipeCreation({ client, model, onCreated, onRefreshed, onViewRecipe }: {
  client: RecipeCreationClient
  model: RecipeCreationModel
  onCreated: (recipe: Recipe) => void
  onRefreshed: () => void
  onViewRecipe: (id: string) => void
}) {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const { draft, errors, busy, productRead, ingredientsRead } = model
  useEffect(() => { if (model.visible) heading.current?.focus() }, [model.visible])
  useEffect(() => {
    if (model.visible && Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [model.visible, errors])
  if (!model.visible) return null
  const product = productRead.data
  const sizes = (['S', 'M', 'L'] as const).filter(size => product?.prices.some(price => price.size === size))
  const uncertain = ['uncertain', 'checking', 'reviewed'].includes(model.phase)
  const matches = model.attempt && model.review?.filter(recipe => recipeMatchesPayload(recipe, model.attempt!.payload))
  function attrs(key: string) {
    return { id: `${id}-${key}`, 'aria-invalid': errors[key] ? true : undefined,
      'aria-describedby': errors[key] ? `${id}-${key}-error` : undefined }
  }
  function error(key: string) { return errors[key] ? <p className="field-error" id={`${id}-${key}-error`}>{errors[key]}</p> : null }
  return <section className="surface recipe-creation" aria-label="Thêm công thức">
    <div className="panel-heading"><div><h2 tabIndex={-1} ref={heading}>Tạo công thức</h2>
      <p className="muted">Tạo phiên bản mới chưa kích hoạt. Bản nháp được giữ khi đóng hoặc chuyển mục.</p></div>
      <button type="button" disabled={busy} onClick={model.close} aria-label="Đóng biểu mẫu công thức">Đóng</button></div>
    <form ref={form} noValidate aria-label="Tạo công thức" aria-busy={busy}
      onSubmit={event => { event.preventDefault(); void model.submit(onCreated) }}>
      <fieldset className="recipe-fields" disabled={busy}><legend className="sr-only">Bản nháp công thức</legend>
        <CatalogReferencePicker kind="product" client={client} selectedIds={[draft.productId]} onSelect={model.selectProduct} disabled={busy} />
        <section className="recipe-product" aria-label="Sản phẩm đã chọn">
          <h3>Sản phẩm đã chọn</h3>
          <label htmlFor={`${id}-productId`}>Mã sản phẩm đã chọn (UUID)</label>
          <input {...attrs('productId')} readOnly value={draft.productId} placeholder="Chọn sản phẩm phía trên" />{error('productId')}
          {draft.productId && productRead.loading && <p role="status">Đang tải chi tiết sản phẩm…</p>}
          {productRead.error && <div role="alert"><p>{productRead.error}</p><button type="button" onClick={productRead.retry}>Tải lại sản phẩm đã chọn</button></div>}
          {product && <><p><strong>{product.name}</strong> · {product.code} · {product.isAvailable ? "Đang bán" : "Ngừng bán"}</p>
            {!product.isAvailable && <p className="reference-warning">Sản phẩm ngừng bán. Có thể dùng trong công thức chưa hoạt động; chưa xác nhận đủ điều kiện kích hoạt.</p>}</>}
          <label htmlFor={`${id}-size`}>Kích cỡ công thức</label>
          <select {...attrs('size')} value={draft.size} disabled={busy || !product || productRead.loading}
            onChange={event => model.selectSize(event.target.value as typeof draft.size)}>
            <option value="">Chọn kích cỡ được hỗ trợ</option>{sizes.map(size => <option key={size}>{size}</option>)}
          </select>{error('size')}
          <p className="field-hint">Kích cỡ lấy từ sản phẩm. Đổi sản phẩm sẽ xóa lựa chọn kích cỡ nhưng giữ định lượng.</p>
        </section>
        <CatalogReferencePicker kind="ingredient" client={client} selectedIds={draft.ingredients.map(row => row.ingredientId)} onSelect={model.addIngredient} disabled={busy} />
        <section className="recipe-selected" aria-label="Nguyên liệu đã chọn">
          <h3>Nguyên liệu đã chọn và định lượng</h3>
          {errors.ingredients && <p className="field-error" role="alert">{errors.ingredients}</p>}
          {!draft.ingredients.length && <p className="muted">Thêm ít nhất một nguyên liệu từ danh sách phía trên.</p>}
          {draft.ingredients.length > 0 && ingredientsRead.loading && <p role="status">Đang tải chi tiết nguyên liệu…</p>}
          {ingredientsRead.error && <div role="alert"><p>{ingredientsRead.error}</p><button type="button" onClick={ingredientsRead.retry}>Tải lại nguyên liệu đã chọn</button></div>}
          {draft.ingredients.map((entry, index) => {
            const ingredient = ingredientsRead.data?.find(row => normalizeUuid(row._id) === normalizeUuid(entry.ingredientId))
            return <fieldset className="recipe-selected-row" key={entry.ingredientId}>
              <legend>Nguyên liệu {index + 1}</legend>
              <div className="recipe-reference-summary"><strong>{ingredient?.name ?? "Đang chờ chi tiết nguyên liệu"}</strong>
                {ingredient && <span>{ingredient.code} · Đơn vị: {ingredient.unit} · {ingredient.isActive ? "Đang hoạt động" : "Ngừng hoạt động"}</span>}
                <code>{entry.ingredientId}</code>{error(`ingredientId${index}`)}
                {ingredient && !ingredient.isActive && <p className="reference-warning">Nguyên liệu đã ngừng sử dụng. Bản nháp chưa xác nhận đủ điều kiện kích hoạt.</p>}
              </div>
              <div className="creation-field"><label htmlFor={`${id}-quantity${index}`}>Số lượng {index + 1}</label>
                <input {...attrs(`quantity${index}`)} required type="text" inputMode="decimal" value={entry.quantity}
                  onChange={event => model.quantity(index, event.target.value)} />
                {error(`quantity${index}`)}<span className="field-hint">Lớn hơn 0; tối đa 12 chữ số phần nguyên và 6 chữ số thập phân, kể cả số 0 cuối.</span></div>
              <button type="button" aria-label={`Xóa nguyên liệu ${index + 1}`} onClick={() => model.removeIngredient(index)}>Xóa</button>
            </fieldset>
          })}
        </section>
      </fieldset>
      {Object.keys(errors).length > 0 && <p className="creation-feedback" role="alert">Kiểm tra các trường công thức được đánh dấu.</p>}
      {model.message && <p className="creation-feedback" role="alert">{model.message}</p>}
      {uncertain && model.attempt && <section className="creation-feedback outcome-check" aria-label="Đối chiếu kết quả tạo công thức" role="status">
        <h3>Chưa xác định kết quả tạo</h3><p>Công thức có thể đã được lưu. Tải lại dữ liệu máy chủ trước khi gửi lại.</p>
        <p>Sản phẩm đã gửi <code>{model.attempt.payload.productId}</code>, kích cỡ {model.attempt.payload.size}. Đã ghi nhận trước khi gửi: {model.attempt.observed.length} phiên bản
          {model.attempt.observed.length > 0 && ` (${model.attempt.observed.map(row => `v${row.version}`).join(', ')})`}.</p>
        <details><summary>Định lượng nguyên liệu đã gửi</summary><ul>{model.attempt.payload.ingredients.map(row => <li key={row.ingredientId}><code>{row.ingredientId}</code>: <span className="decimal">{row.quantity}</span></li>)}</ul></details>
        {model.phase === 'reviewed' && <>
          <p>Đã đối chiếu {model.review?.length} phiên bản trong mọi trang lịch sử, gồm cả đang hoạt động và ngừng hoạt động.</p>
          {matches?.length ? <><p>Phiên bản có thể trùng khớp. Trùng khớp không chứng minh yêu cầu này đã tạo phiên bản.</p>
            <ul className="recipe-match-list">{matches.map(recipe => <li key={recipe._id}>
              <span>v{recipe.version} · {recipe.isActive ? "Đang hoạt động" : "Ngừng hoạt động"} · {model.attempt!.observed.some(row => normalizeUuid(row._id) === normalizeUuid(recipe._id)) ? "Đã ghi nhận trước khi gửi" : "Chưa ghi nhận trước khi gửi"}</span>
              <code>{recipe._id}</code><button type="button" onClick={() => onViewRecipe(recipe._id)}>Xem phiên bản có thể trùng khớp {recipe.version}</button>
            </li>)}</ul></> : <p>Không tìm thấy định lượng/tham chiếu khớp hoàn toàn. Điều này không chứng minh yêu cầu đã được hoàn tác.</p>}
          <label className="creation-checkbox"><input type="checkbox" checked={model.acknowledged} onChange={event => model.acknowledge(event.target.checked)} />Tôi đã đối chiếu dữ liệu máy chủ và hiểu gửi lại có thể tạo thêm phiên bản.</label>
        </>}
        <button type="button" disabled={busy} onClick={() => void model.refreshServerState(onRefreshed)}>{model.phase === 'checking' ? "Đang đối chiếu dữ liệu máy chủ…" : "Tải lại công thức từ máy chủ"}</button>
      </section>}
      <div className="creation-actions"><button className="primary-button" type="submit" disabled={!model.canSubmit}>
        {model.phase === 'preflight' ? "Đang kiểm tra tham chiếu…" : model.phase === 'saving' ? "Đang tạo công thức…" : model.phase === 'reviewed' ? "Gửi lại công thức" : "Tạo công thức"}
      </button><span className="field-hint">{busy ? "Chờ xác nhận. Không gửi lại." : "Máy chủ cấp phiên bản mới ở trạng thái chưa kích hoạt. Không tự kích hoạt."}</span></div>
    </form>
  </section>
}
