import { useMemo, useState } from 'react'
import { CatalogApiError, createCatalogClient } from './api/catalog'
import Catalog from './catalog/Catalog'
import type { AuthSession } from './workspace/auth'
import './App.css'

function connect(token?: string) {
  try { return { client: createCatalogClient(token ? { sameOrigin: true, token } : {}), error: '' } }
  catch (error) { return { client: undefined, error: error instanceof CatalogApiError ? error.message : 'Không thể kết nối danh mục.' } }
}

export default function App({ session, onDirtyChange, onWorkingChange, section }: { section?: 'ingredients' | 'products' | 'recipes'; session?: AuthSession; onDirtyChange?: (value: boolean) => void; onWorkingChange?: (value: boolean) => void }) {
  const token = session?.token
  const [retry, setRetry] = useState<{ connection?: ReturnType<typeof connect>; token?: string }>({})
  const initial = useMemo(() => connect(token), [token])
  const connection = retry.token === token && retry.connection ? retry.connection : initial
  if (!connection.client) return <main className="connection-state">
    <span className="brand-mark" aria-hidden="true">W</span>
    <p className="eyebrow">Độc Lập / Danh mục</p><h1>Kết nối danh mục</h1>
    <p role="alert">{connection.error}</p>
    <p>Kiểm tra cấu hình kết nối và khởi động lại ứng dụng để tải danh mục.</p>
    <button type="button" onClick={() => setRetry({ connection: connect(token), token })}>Thử kết nối lại</button>
  </main>
  return <Catalog {...(section ? { section } : {})} client={connection.client} onDirtyChange={onDirtyChange} onWorkingChange={onWorkingChange} />
}
