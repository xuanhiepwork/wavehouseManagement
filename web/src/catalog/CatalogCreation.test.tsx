// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCatalogClient } from '../api/catalog'
import type { Ingredient, Product } from '../api/catalog'
import Catalog from './Catalog'

const ingredientId = '11111111-1111-1111-1111-111111111111'
const productId = '22222222-2222-2222-2222-222222222222'
const metadata = { createdAt: '2026-11-04T00:00:00.000Z', updatedAt: '2026-11-04T00:00:00.000Z' }
const ingredient: Ingredient = { ...metadata, _id: ingredientId, code: 'MILK', name: 'Oat milk', category: 'Dairy', unit: 'ml', costPrice: '1.23', minStock: '0', isActive: true }
const product: Product = { ...metadata, _id: productId, code: 'TEA', name: 'House tea', category: 'Drinks', prices: [{ size: 'S', price: '1.23' }], isAvailable: true }
type Kind = 'ingredient' | 'product'
type Handler = (url: URL, init: RequestInit) => Response | Promise<Response> | undefined

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
}
function page(data: unknown[] = [], pageNumber = 1, total = data.length, limit = 20) {
  return json({ data, pagination: { page: pageNumber, limit, total, totalPages: Math.ceil(total / limit) } })
}
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
function setup(handler?: Handler, timeoutMs = 1_000) {
  // An accidental fallback to the real global fetch fails before any network access.
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unmocked network request is forbidden') }))
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (input, initial) => {
    const init = initial ?? {}
    const url = new URL(String(input))
    if (url.origin !== 'http://127.0.0.1:5000') throw new Error('Unexpected origin')
    const override = handler?.(url, init)
    if (override !== undefined) return override
    if (init.method === 'GET') {
      if (/^\/api\/(ingredients|products|recipes)$/.test(url.pathname)) return page()
      if (url.pathname === `/api/ingredients/${ingredientId}`) return json({ data: ingredient })
      if (url.pathname === `/api/products/${productId}`) return json({ data: product })
    }
    if (init.method === 'POST' && url.pathname === '/api/ingredients') return json({ data: ingredient }, 201)
    if (init.method === 'POST' && url.pathname === '/api/products') return json({ data: product }, 201)
    throw new Error('Unexpected mocked Catalog request')
  })
  const client = createCatalogClient({ baseUrl: 'http://127.0.0.1:5000/api', fetch, timeoutMs })
  render(<Catalog client={client} />)
  return { user: userEvent.setup(), fetch, posts: () => fetch.mock.calls.filter(([, init]) => init?.method === 'POST'), gets: () => fetch.mock.calls.filter(([, init]) => init?.method === 'GET').map(([url]) => new URL(String(url))) }
}
async function open(user: ReturnType<typeof userEvent.setup>, kind: Kind = 'ingredient') {
  if (kind === 'product') await user.click(screen.getByRole('button', { name: 'Sản phẩm' }))
  await user.click(screen.getByRole('button', { name: `Thêm ${kind === 'ingredient' ? 'nguyên liệu' : 'sản phẩm'}` }))
  return screen.getByRole('form', { name: `Tạo ${kind === 'ingredient' ? 'nguyên liệu' : 'sản phẩm'}` })
}
function set(form: HTMLElement, label: string, value: string) {
  fireEvent.change(within(form).getByLabelText(label, { exact: true }), { target: { value } })
}
function fill(form: HTMLElement, kind: Kind = 'ingredient') {
  set(form, 'Mã', kind === 'ingredient' ? 'MILK' : 'TEA')
  set(form, 'Tên', kind === 'ingredient' ? 'Oat milk' : 'House tea')
  set(form, 'Danh mục', kind === 'ingredient' ? 'Dairy' : 'Drinks')
  if (kind === 'ingredient') { set(form, 'Đơn vị tính', 'ml'); set(form, 'Giá vốn', '1.2300') }
  else set(form, 'Giá 1', '1.2300')
}
async function submit(user: ReturnType<typeof userEvent.setup>, form: HTMLElement, kind: Kind = 'ingredient') {
  await user.click(within(form).getByRole('button', { name: `Tạo ${kind === 'ingredient' ? 'nguyên liệu' : 'sản phẩm'}` }))
}
function expectInvalid(form: HTMLElement, label: string) {
  const input = within(form).getByLabelText(label, { exact: true })
  expect(input.getAttribute('aria-invalid')).toBe('true')
  const descriptions = (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  expect(descriptions.length).toBeGreaterThan(0)
  expect(descriptions.some(id => document.getElementById(id)?.textContent)).toBe(true)
}

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('creation payloads and successful lifecycle', () => {
  it('offers Catalog creation without activation, editing or deletion controls', async () => {
    const { user, posts } = setup()
    expect(await screen.findByRole('button', { name: 'Thêm nguyên liệu' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Sản phẩm' }))
    expect(screen.getByRole('button', { name: 'Thêm sản phẩm' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Công thức' }))
    expect(screen.getByRole('button', { name: 'Thêm công thức' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /kích hoạt|chỉnh sửa|xóa/i })).toBeNull()
    expect(posts()).toHaveLength(0)
  })

  it('submits Ingredient maximum precision as exact decimal strings and refreshes after success', async () => {
    let created = false
    const { user, posts, gets } = setup((url, init) => {
      if (init.method === 'POST') { created = true; return json({ data: ingredient }, 201) }
      if (url.pathname === '/api/ingredients') return page(created ? [ingredient] : [])
      return undefined
    })
    const form = await open(user)
    fill(form)
    set(form, 'Mã', ' milk '); set(form, 'Tên', ' Oat milk '); set(form, 'Danh mục', ' Dairy ')
    set(form, 'Giá vốn', '99999999999999.9999'); set(form, 'Tồn kho tối thiểu', '999999999999.999999')
    await user.click(within(form).getByRole('checkbox', { name: 'Đang hoạt động' }))
    await submit(user, form)
    await screen.findByText(/MILK đã được tạo/i)
    expect(JSON.parse(String(posts()[0][1]?.body))).toEqual({ code: 'MILK', name: 'Oat milk', category: 'Dairy', unit: 'ml', costPrice: '99999999999999.9999', minStock: '999999999999.999999', isActive: false })
    expect(await screen.findByRole('table', { name: 'Danh mục Nguyên liệu' })).toBeTruthy()
    expect(gets().filter(url => url.pathname === '/api/ingredients').length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByRole('form', { name: 'Tạo nguyên liệu' })).toBeNull()
    const clean = await open(user)
    expect(within(clean).getByLabelText('Mã', { exact: true })).toHaveProperty('value', '')
    expect(posts()).toHaveLength(1)
  })

  it('preserves leading and fractional zeros in Ingredient requests and omits blank optional stock', async () => {
    const { user, posts } = setup()
    const form = await open(user)
    fill(form); set(form, 'Giá vốn', '0001.2300')
    await submit(user, form)
    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(JSON.parse(String(posts()[0][1]?.body))).toEqual({ code: 'MILK', name: 'Oat milk', category: 'Dairy', unit: 'ml', costPrice: '0001.2300', isActive: true })
  })

  it('submits distinct Product prices in S/M/L order with exact strings and trimmed optional text', async () => {
    const { user, posts } = setup()
    const form = await open(user, 'product')
    fill(form, 'product'); set(form, 'Kích cỡ 1', 'L'); set(form, 'Giá 1', '99999999999999.9999')
    await user.click(within(form).getByRole('button', { name: 'Thêm giá theo kích cỡ' }))
    set(form, 'Kích cỡ 2', 'S'); set(form, 'Giá 2', '0001.2300')
    await user.click(within(form).getByRole('button', { name: 'Thêm giá theo kích cỡ' }))
    set(form, 'Kích cỡ 3', 'M'); set(form, 'Giá 3', '0.0001')
    set(form, 'Mô tả', ' Freshly brewed.\n Served cold. ')
    set(form, 'Đường dẫn ảnh', ' images/tea.png ')
    await user.click(within(form).getByRole('checkbox', { name: 'Đang bán' }))
    await submit(user, form, 'product')
    await screen.findByText(/TEA đã được tạo/i)
    expect(JSON.parse(String(posts()[0][1]?.body))).toEqual({ code: 'TEA', name: 'House tea', category: 'Drinks', description: 'Freshly brewed.\n Served cold.', imageUrl: 'images/tea.png', isAvailable: false, prices: [{ size: 'S', price: '0001.2300' }, { size: 'M', price: '0.0001' }, { size: 'L', price: '99999999999999.9999' }] })
  })

  it('omits blank optional Product text and refreshes its own list after creation', async () => {
    let created = false
    const { user, posts, gets } = setup((url, init) => {
      if (url.pathname === '/api/products' && init.method === 'POST') { created = true; return json({ data: product }, 201) }
      if (url.pathname === '/api/products') return page(created ? [product] : [])
      return undefined
    })
    const form = await open(user, 'product'); fill(form, 'product')
    set(form, 'Mô tả', '   '); set(form, 'Đường dẫn ảnh', '   ')
    await submit(user, form, 'product')
    expect(await screen.findByRole('table', { name: 'Danh mục Sản phẩm' })).toBeTruthy()
    expect(JSON.parse(String(posts()[0][1]?.body))).toEqual({ code: 'TEA', name: 'House tea', category: 'Drinks', isAvailable: true, prices: [{ size: 'S', price: '1.2300' }] })
    expect(gets().filter(url => url.pathname === '/api/products')).toHaveLength(2)
  })

  it('resets pagination and selection after success while retaining applied filters and page size', async () => {
    const { user, posts, gets } = setup((url, init) => init.method === 'GET' && url.pathname === '/api/ingredients' ? page([ingredient], Number(url.searchParams.get('page') ?? 1), 45, Number(url.searchParams.get('limit') ?? 20)) : undefined)
    await screen.findByRole('table')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Số dòng mỗi trang' }), '10')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'milk' } })
    await user.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }))
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: 'Sau' }))
    await screen.findByText('Trang 2/5')
    await user.click(screen.getByRole('button', { name: 'Xem Oat milk' }))
    await screen.findByRole('heading', { name: 'Oat milk' })
    const form = await open(user); fill(form)
    await submit(user, form)
    await screen.findByText('Trang 1/5')
    expect(screen.queryByRole('region', { name: 'Chi tiết bản ghi' })).toBeNull()
    const latest = gets().filter(url => url.pathname === '/api/ingredients').at(-1)!
    expect(latest.searchParams.get('page')).toBe('1')
    expect(latest.searchParams.get('limit')).toBe('10')
    expect(latest.searchParams.get('search')).toBe('milk')
    expect(posts()).toHaveLength(1)
  })
})

describe('backend-aligned field validation', () => {
  it.each<Kind>(['ingredient', 'product'])('shows linked required-field errors for %s without sending a POST', async kind => {
    const { user, posts } = setup()
    const form = await open(user, kind)
    await submit(user, form, kind)
    for (const label of ['Mã', 'Tên', 'Danh mục', ...(kind === 'ingredient' ? ['Đơn vị tính', 'Giá vốn'] : ['Giá 1'])]) expectInvalid(form, label)
    expect(posts()).toHaveLength(0)
  })

  it.each(['.5', '1.', '-1', '+1', '1e3', ' 1 ', 'NaN', '0.00001', '1.23000', '100000000000000', '0'.repeat(101)])('rejects invalid Ingredient cost %j without altering its text', async value => {
    const { user, posts } = setup()
    const form = await open(user); fill(form); set(form, 'Giá vốn', value)
    await submit(user, form)
    expectInvalid(form, 'Giá vốn')
    expect(within(form).getByLabelText('Giá vốn', { exact: true })).toHaveProperty('value', value)
    expect(posts()).toHaveLength(0)
  })

  it.each(['0.0000001', '1.0000000', '1000000000000'])('rejects out-of-range Ingredient stock %s', async value => {
    const { user, posts } = setup()
    const form = await open(user); fill(form); set(form, 'Tồn kho tối thiểu', value)
    await submit(user, form)
    expectInvalid(form, 'Tồn kho tối thiểu'); expect(posts()).toHaveLength(0)
  })

  it.each(['0.00001', '-0', '100000000000000'])('validates Product prices %s at four decimal places', async value => {
    const { user, posts } = setup()
    const form = await open(user, 'product'); fill(form, 'product'); set(form, 'Giá 1', value)
    await submit(user, form, 'product')
    expectInvalid(form, 'Giá 1'); expect(posts()).toHaveLength(0)
  })

  it('validates the uppercased code length, including Unicode uppercase expansion', async () => {
    const { user, posts } = setup()
    const form = await open(user); fill(form); set(form, 'Mã', 'ß'.repeat(33))
    await submit(user, form)
    expectInvalid(form, 'Mã'); expect(posts()).toHaveLength(0)
  })

  it('counts name limits in Unicode code points and accepts an exact 200-character name', async () => {
    const { user, posts } = setup()
    const form = await open(user); fill(form); set(form, 'Tên', '🌊'.repeat(200))
    await submit(user, form)
    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(JSON.parse(String(posts()[0][1]?.body)).name).toBe('🌊'.repeat(200))
  })

  it.each([['Tên', 'a'.repeat(201)], ['Danh mục', 'a'.repeat(101)], ['Mã', 'a\0b']])('rejects unsupported %s text', async (label, value) => {
    const { user, posts } = setup()
    const form = await open(user); fill(form); set(form, label, value)
    await submit(user, form)
    expectInvalid(form, label); expect(posts()).toHaveLength(0)
  })

  it('prevents duplicate Product sizes in controls and validation and enforces at most three rows', async () => {
    const { user, posts } = setup()
    const form = await open(user, 'product'); fill(form, 'product')
    await user.click(within(form).getByRole('button', { name: 'Thêm giá theo kích cỡ' }))
    expect(within(within(form).getByLabelText('Kích cỡ 2', { exact: true })).getByRole('option', { name: 'S' })).toHaveProperty('disabled', true)
    set(form, 'Kích cỡ 2', 'S'); set(form, 'Giá 2', '2')
    await submit(user, form, 'product')
    expectInvalid(form, 'Kích cỡ 2'); expect(posts()).toHaveLength(0)
    set(form, 'Kích cỡ 2', 'M')
    await user.click(within(form).getByRole('button', { name: 'Thêm giá theo kích cỡ' }))
    expect(within(form).getByRole('button', { name: 'Thêm giá theo kích cỡ' })).toHaveProperty('disabled', true)
    set(form, 'Giá 3', '3')
    await user.click(within(form).getByRole('button', { name: 'Xóa giá 2' }))
    expect(within(form).queryByLabelText('Giá 3', { exact: true })).toBeNull()
    expect(within(form).getByLabelText('Giá 2', { exact: true })).toHaveProperty('value', '3')
  })
})

describe('draft preservation and duplicate-submission protection', () => {
  it.each<Kind>(['ingredient', 'product'])('keeps the %s draft when the form is closed or sections change', async kind => {
    const { user, posts } = setup()
    const form = await open(user, kind); fill(form, kind); set(form, 'Tên', 'Unsaved draft')
    await user.click(screen.getByRole('button', { name: 'Đóng biểu mẫu tạo mới' }))
    const reopened = await open(user, kind)
    expect(within(reopened).getByLabelText('Tên', { exact: true })).toHaveProperty('value', 'Unsaved draft')
    await user.click(screen.getByRole('button', { name: 'Công thức' }))
    await user.click(screen.getByRole('button', { name: kind === 'ingredient' ? 'Nguyên liệu' : 'Sản phẩm' }))
    const returned = screen.queryByRole('form', { name: `Tạo ${kind === 'ingredient' ? 'nguyên liệu' : 'sản phẩm'}` }) ?? await open(user, kind)
    expect(within(returned).getByLabelText('Tên', { exact: true })).toHaveProperty('value', 'Unsaved draft')
    expect(posts()).toHaveLength(0)
  })

  it.each<Kind>(['ingredient', 'product'])('sends only one pending %s POST even for synchronous submit events', async kind => {
    const pending = deferred<Response>()
    const { user, posts } = setup((_url, init) => init.method === 'POST' ? pending.promise : undefined)
    const form = await open(user, kind); fill(form, kind)
    fireEvent.submit(form); fireEvent.submit(form)
    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(within(form).getByRole('button', { name: /Đang tạo/i }).matches(':disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Công thức' })).toHaveProperty('disabled', true)
    expect(within(form).getByLabelText('Mã', { exact: true }).matches(':disabled')).toBe(true)
    await act(async () => pending.resolve(json({ data: kind === 'ingredient' ? ingredient : product }, 201)))
    expect(posts()).toHaveLength(1)
  })

  it.each<[Kind, number]>([['ingredient', 400], ['ingredient', 409], ['product', 400], ['product', 409]])('preserves %s input on HTTP %s without automatic retries or leaking details', async (kind, status) => {
    const { user, posts } = setup((_url, init) => init.method === 'POST' ? json({ error: 'database password SECRET' }, status) : undefined)
    const form = await open(user, kind); fill(form, kind)
    await submit(user, form, kind)
    await within(form).findByRole('alert')
    expect(document.body.textContent).not.toContain('SECRET')
    expect(within(form).getByLabelText('Mã', { exact: true })).toHaveProperty('value', kind === 'ingredient' ? 'MILK' : 'TEA')
    expect(within(form).getByLabelText(kind === 'ingredient' ? 'Giá vốn' : 'Giá 1', { exact: true })).toHaveProperty('value', '1.2300')
    expect(within(form).getByRole('button', { name: `Tạo ${kind === 'ingredient' ? 'nguyên liệu' : 'sản phẩm'}` })).toHaveProperty('disabled', false)
    expect(posts()).toHaveLength(1)
  })
})

describe('uncertain mutation outcomes and deliberate recovery', () => {
  it.each(['network', 'timeout', 'server', 'malformed'] as const)('keeps an Ingredient draft blocked after %s until a successful refresh and deliberate acknowledgement', async failure => {
    const pending = deferred<Response>()
    const { user, posts, gets } = setup((_url, init) => {
      if (init.method !== 'POST') return undefined
      if (failure === 'network') return Promise.reject(new Error('offline secret'))
      if (failure === 'timeout') return pending.promise
      if (failure === 'server') return json({ error: 'database SECRET' }, 500)
      return json({ data: { ...ingredient, costPrice: 1.23 } }, 201)
    }, failure === 'timeout' ? 35 : 1_000)
    const form = await open(user); fill(form)
    await submit(user, form)
    await within(form).findByRole('alert')
    expect(within(form).getByRole('button', { name: 'Tạo nguyên liệu' })).toHaveProperty('disabled', true)
    expect(within(form).getByLabelText('Giá vốn', { exact: true })).toHaveProperty('value', '1.2300')
    expect(document.body.textContent).not.toContain('SECRET')
    expect(document.body.textContent).toMatch(/có thể đã được lưu|chưa xác định kết quả/i)
    await user.click(within(form).getByRole('button', { name: 'Tải lại dữ liệu máy chủ' }))
    const acknowledge = await within(form).findByRole('checkbox', { name: 'Tôi đã đối chiếu danh mục và muốn gửi lại.' })
    const checks = gets().filter(url => url.pathname === '/api/ingredients' && url.searchParams.get('search') === 'MILK')
    expect(new Set(checks.map(url => url.searchParams.get('isActive')))).toEqual(new Set(['true', 'false']))
    expect(posts()).toHaveLength(1)
    expect(within(form).getByRole('button', { name: 'Gửi lại' })).toHaveProperty('disabled', true)
    await user.click(acknowledge)
    expect(within(form).getByRole('button', { name: 'Gửi lại' })).toHaveProperty('disabled', false)
    expect(posts()).toHaveLength(1)
  })

  it('recovers a Product network failure using an all-availability code lookup before explicit resubmission', async () => {
    let fail = true
    const { user, posts, gets } = setup((_url, init) => init.method === 'POST' && fail ? Promise.reject(new Error('offline')) : undefined)
    const form = await open(user, 'product'); fill(form, 'product')
    await submit(user, form, 'product'); await within(form).findByRole('alert')
    expect(within(form).getByRole('button', { name: 'Tạo sản phẩm' })).toHaveProperty('disabled', true)
    fail = false
    await user.click(within(form).getByRole('button', { name: 'Tải lại dữ liệu máy chủ' }))
    await user.click(await within(form).findByRole('checkbox', { name: 'Tôi đã đối chiếu danh mục và muốn gửi lại.' }))
    const lookup = gets().find(url => url.pathname === '/api/products' && url.searchParams.get('search') === 'TEA')!
    expect(lookup.searchParams.has('isAvailable')).toBe(false)
    expect(posts()).toHaveLength(1)
    await user.click(within(form).getByRole('button', { name: 'Gửi lại' }))
    await screen.findByText(/TEA đã được tạo/i)
    expect(posts()).toHaveLength(2)
  })

  it('keeps submission blocked when refreshing server state fails', async () => {
    const { user, posts } = setup((url, init) => init.method === 'POST' ? Promise.reject(new Error('offline')) : url.searchParams.get('search') === 'MILK' ? json({ error: 'unavailable' }, 500) : undefined)
    const form = await open(user); fill(form)
    await submit(user, form); await within(form).findByRole('alert')
    await user.click(within(form).getByRole('button', { name: 'Tải lại dữ liệu máy chủ' }))
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Tải lại dữ liệu máy chủ' })).toHaveProperty('disabled', false))
    expect(within(form).queryByRole('checkbox', { name: /đã đối chiếu danh mục/ })).toBeNull()
    expect(within(form).getByRole('button', { name: 'Tạo nguyên liệu' })).toHaveProperty('disabled', true)
    expect(posts()).toHaveLength(1)
  })

  it('checks all search result pages and inactive Ingredients before allowing a same-code retry', async () => {
    const { user, posts, gets } = setup((url, init) => {
      if (init.method === 'POST') return Promise.reject(new Error('unknown result'))
      if (url.pathname === '/api/ingredients' && url.searchParams.get('search') === 'MILK') {
        if (url.searchParams.get('isActive') !== 'false') return page()
        const p = Number(url.searchParams.get('page') ?? 1)
        const limit = Number(url.searchParams.get('limit') ?? 20)
        return page(p === 1 ? Array.from({ length: limit }, (_, index) => ({ ...ingredient, _id: `${String(index + 3).padStart(8, '0')}-3333-3333-3333-333333333333`, code: `MILK-${index}` })) : [{ ...ingredient, isActive: false }], p, limit + 1, limit)
      }
      return undefined
    })
    const form = await open(user); fill(form)
    await submit(user, form); await within(form).findByRole('alert')
    await user.click(within(form).getByRole('button', { name: 'Tải lại dữ liệu máy chủ' }))
    expect(await within(form).findByRole('button', { name: 'Xem bản ghi hiện có' })).toBeTruthy()
    expect(gets().some(url => url.searchParams.get('search') === 'MILK' && url.searchParams.get('page') === '2')).toBe(true)
    expect(posts()).toHaveLength(1)
    expect(within(form).getByLabelText('Mã', { exact: true })).toHaveProperty('value', 'MILK')
    expect(within(form).getByRole('button', { name: /Tạo nguyên liệu|Gửi lại/i })).toHaveProperty('disabled', true)
    await user.click(within(form).getByRole('button', { name: 'Xem bản ghi hiện có' }))
    expect(await screen.findByRole('heading', { name: 'Oat milk' })).toBeTruthy()
    expect(posts()).toHaveLength(1)
  })
})
