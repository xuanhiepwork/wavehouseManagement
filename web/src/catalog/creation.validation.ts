import type { BaseUnit, IngredientInput, ProductInput, ProductPrice } from '../api/catalog'

export type CreationKind = 'ingredients' | 'products'
export interface CreationDraft {
  code: string
  name: string
  category: string
  unit: BaseUnit | ''
  costPrice: string
  minStock: string
  isActive: boolean
  description: string
  imageUrl: string
  isAvailable: boolean
  prices: ProductPrice[]
}
export type FieldErrors = Record<string, string>
export type CreationPayload = { kind: 'ingredients'; input: IngredientInput } | { kind: 'products'; input: ProductInput }

export function emptyCreationDraft(): CreationDraft {
  return { code: '', name: '', category: '', unit: '', costPrice: '', minStock: '', isActive: true,
    description: '', imageUrl: '', isAvailable: true, prices: [{ size: 'S', price: '' }] }
}

/** Match PostgreSQL numeric(18, scale) input checks, keeping every digit as text. */
function decimalError(value: string, scale: number): string | undefined {
  if (!value) return "Nhập giá trị thập phân."
  if (value.length > 100 || !/^\d+(?:\.\d+)?$/.test(value)) return "Nhập số thập phân không âm, không có khoảng trắng, dấu hoặc số mũ."
  const [whole, fraction = ''] = value.split('.')
  if (whole.replace(/^0+(?=\d)/, '').length > 18 - scale || fraction.length > scale) {
    return `Dùng tối đa ${18 - scale} chữ số phần nguyên và ${scale} chữ số thập phân, kể cả số 0 cuối.`
  }
}

export function validateCreation(kind: CreationKind, draft: CreationDraft): { payload?: CreationPayload; errors: FieldErrors } {
  const errors: FieldErrors = {}
  const code = draft.code.trim().toUpperCase(), name = draft.name.trim(), category = draft.category.trim()
  for (const [key, value, raw, limit] of [
    ['code', code, draft.code, 64], ['name', name, draft.name, 200], ['category', category, draft.category, 100],
  ] as const) {
    if (!value) errors[key] = "Trường này bắt buộc."
    else if (raw.includes('\0')) errors[key] = "Không cho phép ký tự rỗng."
    else if ([...value].length > limit) errors[key] = `Dùng tối đa ${limit} ký tự sau chuẩn hóa.`
  }
  const checkDecimal = (field: string, value: string, scale: number) => {
    const error = decimalError(value, scale)
    if (error) errors[field] = error
  }
  if (kind === 'ingredients') {
    if (!['g', 'ml', 'piece'].includes(draft.unit)) errors.unit = "Chọn g, ml hoặc cái."
    checkDecimal('costPrice', draft.costPrice, 4)
    if (draft.minStock !== '') checkDecimal('minStock', draft.minStock, 6)
    if (Object.keys(errors).length) return { errors }
    return { errors, payload: { kind, input: { code, name, category, unit: draft.unit as BaseUnit,
      costPrice: draft.costPrice, ...(draft.minStock === '' ? {} : { minStock: draft.minStock }), isActive: draft.isActive } } }
  }
  for (const key of ['description', 'imageUrl'] as const) {
    if (draft[key].includes('\0')) errors[key] = "Không cho phép ký tự rỗng."
  }
  if (draft.prices.length < 1 || draft.prices.length > 3) errors.prices = "Nhập giá cho một đến ba kích cỡ khác nhau."
  const sizes = new Set<string>()
  draft.prices.forEach((entry, index) => {
    if (!['S', 'M', 'L'].includes(entry.size)) errors[`size${index}`] = "Chọn S, M hoặc L."
    else if (sizes.has(entry.size)) errors[`size${index}`] = "Mỗi kích cỡ chỉ xuất hiện một lần."
    sizes.add(entry.size)
    checkDecimal(`price${index}`, entry.price, 4)
  })
  if (Object.keys(errors).length) return { errors }
  const description = draft.description.trim(), imageUrl = draft.imageUrl.trim()
  return { errors, payload: { kind, input: { code, name, category, isAvailable: draft.isAvailable,
    ...(description ? { description } : {}), ...(imageUrl ? { imageUrl } : {}),
    prices: (['S', 'M', 'L'] as const).flatMap(size => draft.prices.filter(entry => entry.size === size).map(entry => ({ ...entry }))),
  } } }
}
