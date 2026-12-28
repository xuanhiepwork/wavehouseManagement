import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api';
import type { AuthSession } from '../auth';
import { AVATAR_UPDATED, safeAvatar, initials } from '../UserAvatar';

async function prepareAvatar(file: File): Promise<string> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Chọn JPG, PNG hoặc WebP tối đa 8 MB.');
    const bitmap = await createImageBitmap(file);
    try {
        if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 40000000) throw new Error('Ảnh quá lớn hoặc không hợp lệ.');
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
        const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
        const side = Math.min(bitmap.width, bitmap.height);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 256, 256);
        ctx.drawImage(bitmap, (bitmap.width-side)/2, (bitmap.height-side)/2, side, side, 0, 0, 256, 256);
        for (const quality of [.85,.7,.55,.4,.25]) {
            const data = canvas.toDataURL('image/jpeg', quality);
            if (safeAvatar(data) && data.length - 'data:image/jpeg;base64,'.length <= 65536) return data;
        }
        throw new Error('Không thể nén ảnh xuống giới hạn. Hãy chọn ảnh khác.');
    } finally { bitmap.close(); }
}
export function UserAvatarEditor({ session, userId, name, disabled }: { session: AuthSession; userId: string; name: string; disabled: boolean }) {
    const [saved, setSaved] = useState<string | null>(null);
    const [draft, setDraft] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [revision, setRevision] = useState(0);
    const lock = useRef(false);
    const token = session.token;
    const path = `/users/${encodeURIComponent(userId)}/avatar`;
    useEffect(() => {
        const controller = new AbortController();
        let active = true;
        void apiRequest<{ avatar: unknown }>({ token }, path, { signal: controller.signal }).then(row => {
            if (active) { setSaved(safeAvatar(row.avatar)); setDraft(null); setLoaded(true); }
        }).catch(() => { if (active) { setLoaded(false); setMessage('Không tải được ảnh đại diện. Hãy thử tải lại.'); } });
        return () => { active = false; controller.abort(); };
    }, [token, path, revision]);
    async function choose(file: File) {
        if (lock.current || disabled || !loaded) return;
        lock.current = true; setBusy(true); setMessage('');
        try { setDraft(await prepareAvatar(file)); } catch (error) { setMessage(error instanceof Error ? error.message : 'Không đọc được ảnh.'); }
        finally { lock.current = false; setBusy(false); }
    }
    async function save(avatar: string | null) {
        if (lock.current || disabled || !loaded || session.user.role !== 'ADMIN') return;
        lock.current = true; setBusy(true); setMessage('');
        try {
            const result = await apiRequest<{ avatar: unknown }>({ token }, path, { method: 'PATCH', body: { avatar } });
            setSaved(safeAvatar(result.avatar)); setDraft(null); setMessage(avatar ? 'Đã cập nhật ảnh đại diện.' : 'Đã gỡ ảnh đại diện.');
            window.dispatchEvent(new CustomEvent(AVATAR_UPDATED, { detail: userId }));
        } catch (error) { setLoaded(false); setMessage(error instanceof Error ? error.message : 'Chưa xác nhận được thay đổi. Tải lại để đối chiếu.'); }
        finally { lock.current = false; setBusy(false); }
    }
    if (session.user.role !== 'ADMIN') return null;
    const image = draft ?? saved;
    return <section className="wh-management-reset" aria-label="Cập nhật ảnh đại diện">
        <h3>Ảnh đại diện</h3><p>Chỉ quản trị viên cập nhật. Ảnh được cắt giữa thành hình vuông 256 × 256.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div style={{ width: 72, height: 72, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', overflow: 'hidden', background: '#eee4d1', color: '#641c1c', fontWeight: 800, fontSize: 24 }}>
                {image ? <img src={image} alt={`Ảnh đại diện ${name}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials(name)}
            </div><span>{name}{draft ? ' · Chưa lưu' : ''}</span>
        </div>
        <label>Chọn ảnh<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || busy || !loaded} onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void choose(file); }} /></label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <button type="button" disabled={disabled || busy || !loaded || !draft} onClick={() => { if (draft) void save(draft); }}>Lưu ảnh đại diện</button>
            <button type="button" disabled={disabled || busy || !loaded || !draft} onClick={() => setDraft(null)}>Hủy ảnh đã chọn</button>
            <button type="button" disabled={disabled || busy || !loaded || !saved} onClick={() => { if (window.confirm(`Gỡ ảnh đại diện của ${name}?`)) void save(null); }}>Gỡ ảnh</button>
            <button type="button" disabled={disabled || busy} onClick={() => { setLoaded(false); setDraft(null); setMessage(''); setRevision(n => n+1); }}>Tải lại ảnh</button>
        </div>
        {message && <p role="status">{message}</p>}
    </section>;
}
