import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import type { ProductSize } from '../api/catalog'
import type { CatalogCreationModel } from './useCatalogCreation'
import type { Ingredient, Product } from '../api/catalog'
import './CatalogCreation.css'

export default function CatalogCreation({ model, onCreated, onRefreshed, onViewExisting }: {
  model: CatalogCreationModel
  onCreated: (record: Ingredient | Product) => void
  onRefreshed: () => void
  onViewExisting: (id: string) => void
}) {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const { draft, change, errors } = model
  const title = model.kind === 'ingredients' ? 'nguyên liệu' : 'sản phẩm'
  useEffect(() => {
    if (model.visible && Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors, model.visible])
  useEffect(() => {
    if (model.visible) form.current?.querySelector<HTMLInputElement>('input')?.focus()
  }, [model.visible])
  if (!model.visible) return null
  function field(key: string, label: string, control: ReactNode, hint?: string) {
    return <div className="creation-field"><label htmlFor={`${id}-${key}`}>{label}</label>{control}
      {hint && <span id={`${id}-${key}-hint`} className="field-hint">{hint}</span>}
      {errors[key] && <span id={`${id}-${key}-error`} className="field-error">{errors[key]}</span>}
    </div>
  }
  function attrs(key: string, hint = false) {
    return { id: `${id}-${key}`, 'aria-invalid': errors[key] ? true : undefined,
      'aria-describedby': [hint && `${id}-${key}-hint`, errors[key] && `${id}-${key}-error`].filter(Boolean).join(' ') || undefined }
  }
  const uncertain = model.phase === 'uncertain' || model.phase === 'checking' || model.phase === 'reviewed'
  return <section className="surface creation-panel" aria-label={`Thêm ${title}`}>
    <div className="panel-heading"><div><h2>Tạo {title}</h2><p className="muted">Bản nháp được giữ khi đóng biểu mẫu hoặc chuyển mục.</p></div>
      <button type="button" aria-label="Đóng biểu mẫu tạo mới" disabled={model.busy} onClick={model.close}>Đóng</button></div>
    <form ref={form} aria-label={`Tạo ${title}`} aria-busy={model.busy} noValidate onSubmit={event => { event.preventDefault(); void model.submit(onCreated) }}>
      <fieldset disabled={model.busy} className="creation-fields"><legend className="sr-only">{title} thông tin</legend>
        {field('code', "Mã", <input {...attrs('code')} required autoComplete="off" value={draft.code} onChange={e => change('code', e.target.value)} />)}
        {field('name', "Tên", <input {...attrs('name')} required value={draft.name} onChange={e => change('name', e.target.value)} />)}
        {field('category', "Danh mục", <input {...attrs('category')} required value={draft.category} onChange={e => change('category', e.target.value)} />)}
        {model.kind === 'ingredients' ? <>
          {field('unit', "Đơn vị tính", <select {...attrs('unit')} required value={draft.unit} onChange={e => change('unit', e.target.value as typeof draft.unit)}><option value="">Chọn đơn vị tính</option><option value="g">g</option><option value="ml">ml</option><option value="piece">cái</option></select>)}
          {field('costPrice', "Giá vốn", <input {...attrs('costPrice', true)} required type="text" inputMode="decimal" value={draft.costPrice} onChange={e => change('costPrice', e.target.value)} />, "Tối đa 14 chữ số phần nguyên và 4 chữ số thập phân.")}
          {field('minStock', "Tồn kho tối thiểu", <input {...attrs('minStock', true)} type="text" inputMode="decimal" value={draft.minStock} onChange={e => change('minStock', e.target.value)} />, "Không bắt buộc, mặc định 0. Tối đa 12 chữ số phần nguyên và 6 chữ số thập phân.")}
          <label className="creation-checkbox"><input type="checkbox" checked={draft.isActive} onChange={e => change('isActive', e.target.checked)} />Đang hoạt động</label>
        </> : <>
          {field('description', "Mô tả", <textarea {...attrs('description')} value={draft.description} onChange={e => change('description', e.target.value)} />)}
          {field('imageUrl', "Đường dẫn ảnh", <input {...attrs('imageUrl', true)} type="text" value={draft.imageUrl} onChange={e => change('imageUrl', e.target.value)} />, "Đường dẫn ảnh không bắt buộc; có thể để trống.")}
          <label className="creation-checkbox"><input type="checkbox" checked={draft.isAvailable} onChange={e => change('isAvailable', e.target.checked)} />Đang bán</label>
          <fieldset className="price-editor"><legend>Giá theo kích cỡ</legend><p className="field-hint">Chọn từ một đến ba kích cỡ khác nhau. Giá có tối đa 14 chữ số phần nguyên và 4 chữ số thập phân.</p>
            {errors.prices && <p className="field-error">{errors.prices}</p>}
            {draft.prices.map((entry, index) => <div className="price-editor-row" key={index}>
              {field(`size${index}`, `Kích cỡ ${index + 1}`, <select {...attrs(`size${index}`)} value={entry.size} onChange={e => change('prices', draft.prices.map((price, i) => i === index ? { ...price, size: e.target.value as ProductSize } : price))}>{(['S', 'M', 'L'] as const).map(size => <option key={size} value={size} disabled={draft.prices.some((p, i) => i !== index && p.size === size)}>{size}</option>)}</select>)}
              {field(`price${index}`, `Giá ${index + 1}`, <input {...attrs(`price${index}`)} required type="text" inputMode="decimal" value={entry.price} onChange={e => change('prices', draft.prices.map((price, i) => i === index ? { ...price, price: e.target.value } : price))} />)}
              <button type="button" disabled={draft.prices.length === 1} onClick={() => change('prices', draft.prices.filter((_, i) => i !== index))} aria-label={`Xóa giá ${index + 1}`}>Xóa</button>
            </div>)}
            <button type="button" disabled={draft.prices.length >= 3} onClick={() => { const size = (['S', 'M', 'L'] as const).find(value => !draft.prices.some(price => price.size === value)); if (size) change('prices', [...draft.prices, { size, price: '' }]) }}>Thêm giá theo kích cỡ</button>
          </fieldset>
        </>}
      </fieldset>
      {Object.keys(errors).length > 0 && <p className="creation-feedback" role="alert">Kiểm tra các trường được đánh dấu.</p>}
      {model.message && <p className="creation-feedback" role="alert">{model.message}</p>}
      {uncertain && <div className="creation-feedback outcome-check" role="status">
        <p>Chưa xác định kết quả tạo. Bản ghi có thể đã được lưu. Tải lại dữ liệu máy chủ trước khi gửi lại.</p>
        {model.phase === 'reviewed' && <>
          <p>{model.existing ? `Bản ghi có mã ${model.existing.code} đã tồn tại. Kiểm tra trước khi tạo bản ghi khác; sử dụng mã khác nếu cần.` : `Không tìm thấy mã chính xác ${model.attemptedCode}. Điều này không chứng minh yêu cầu trước đã được hoàn tác.`}</p>
          {model.existing && <button type="button" onClick={() => onViewExisting(model.existing!._id)}>Xem bản ghi hiện có</button>}
          <label className="creation-checkbox"><input type="checkbox" checked={model.acknowledged} onChange={e => model.acknowledge(e.target.checked)} />Tôi đã đối chiếu danh mục và muốn gửi lại.</label>
        </>}
        <button type="button" disabled={model.busy} onClick={() => void model.refreshServerState(onRefreshed)}>{model.phase === 'checking' ? "Đang kiểm tra máy chủ…" : "Tải lại dữ liệu máy chủ"}</button>
      </div>}
      <div className="creation-actions"><button className="primary-button" type="submit" disabled={!model.canSubmit}>{model.phase === 'saving' ? "Đang tạo…" : model.phase === 'reviewed' ? "Gửi lại" : `Tạo ${title}`}</button>
        <span className="field-hint">{model.phase === 'saving' ? "Đang chờ xác nhận. Không gửi lại." : model.kind === 'ingredients' ? "Bắt buộc: mã, tên, danh mục, đơn vị và giá vốn." : "Bắt buộc: mã, tên, danh mục và giá của các kích cỡ đã chọn."}</span>
      </div>
    </form>
  </section>
}
