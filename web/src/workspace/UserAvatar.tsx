import { useEffect, useState } from 'react';
import { apiRequest } from './api';
import type { AuthSession } from './auth';

export const AVATAR_UPDATED = 'wavehouse:avatar-updated';
export function safeAvatar(value: unknown): string | null {
    return typeof value === 'string' && value.length <= 65559 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : null;
}
export function initials(name: string): string { return Array.from(name.trim())[0]?.toUpperCase() || 'W'; }
// Keep the existing header container and its dimensions. Avatar failure is non-blocking.
export function UserAvatar({ session }: { session: AuthSession }) {
    const [result, setResult] = useState<{ token: string; id: string; avatar: string | null } | null>(null);
    const token = session.token, id = session.user.id;
    useEffect(() => {
        let controller: AbortController | undefined;
        let active = true;
        const load = () => {
            controller?.abort();
            const request = new AbortController(); controller = request;
            void apiRequest<{ avatar: unknown }>({ token }, '/auth/me/avatar', { signal: request.signal })
                .then(row => { if (active && !request.signal.aborted) setResult({ token, id, avatar: safeAvatar(row.avatar) }); })
                .catch(() => { if (active && !request.signal.aborted) setResult({ token, id, avatar: null }); });
        };
        load();
        const changed = (event: Event) => { if ((event as CustomEvent<string>).detail === id) load(); };
        window.addEventListener(AVATAR_UPDATED, changed);
        window.addEventListener('focus', load);
        return () => { active = false; controller?.abort(); window.removeEventListener(AVATAR_UPDATED, changed); window.removeEventListener('focus', load); };
    }, [token, id]);
    const avatar = result?.token === token && result.id === id ? result.avatar : null;
    const name = session.user.displayName || session.user.email;
    return <span className="wh-avatar" aria-label={`Ảnh đại diện ${name}`}>
        {avatar ? <img src={avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit', display: 'block' }}
            onError={() => setResult({ token, id, avatar: null })} /> : initials(name)}
    </span>;
}
