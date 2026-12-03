import { useCallback, useEffect, useRef, useState } from 'react'
import { CatalogApiError, createCatalogClient } from './api/catalog'
import Catalog from './catalog/Catalog'
import type { AuthSession } from './workspace/auth'
import './App.css'

function connect(session?: AuthSession, getToken?: () => string | undefined) {
  try { return { client: createCatalogClient(session ? { sameOrigin: true, getToken } : {}), error: '' } }
  catch (error) { return { client: undefined, error: error instanceof CatalogApiError ? error.message : 'Không thể kết nối danh mục.' } }
}

export default function App({ session, onDirtyChange, onWorkingChange, section }: { section?: 'ingredients' | 'products' | 'recipes'; session?: AuthSession; onDirtyChange?: (value: boolean) => void; onWorkingChange?: (value: boolean) => void }) {
  const sessionRef = useRef(session)
  useEffect(() => { sessionRef.current = session }, [session])
  const getToken = useCallback(() => sessionRef.current?.token, [])
  const [connection, setConnection] = useState(() => connect(session, getToken))
  if (!connection.client) return <main className="connection-state">
    <span className="brand-mark" aria-hidden="true">W</span>
    <p className="eyebrow">Độc Lập / Danh mục</p><h1>Kết nối danh mục</h1>
    <p role="alert">{connection.error}</p>
    <p>Kiểm tra cấu hình kết nối và khởi động lại ứng dụng để tải danh mục.</p>
    <button type="button" onClick={() => setConnection(connect(session, getToken))}>Thử kết nối lại</button>
  </main>
  return <Catalog {...(section ? { section } : {})} client={connection.client} onDirtyChange={onDirtyChange} onWorkingChange={onWorkingChange} />
}
