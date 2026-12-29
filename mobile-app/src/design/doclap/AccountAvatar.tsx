import { useEffect, useState } from 'react';
import { Image, Text, View, StyleSheet } from 'react-native';
import { getCatalogBaseUrl } from '../../config/catalog.ts';
import { currentAccessToken } from '../../auth/session.ts';
import { palette } from './theme';

export function AccountAvatar({ name, generation, size = 58 }: { name: string; generation: number; size?: number }) {
    const [avatar, setAvatar] = useState<string | null>(null);
    useEffect(() => {
        const token = currentAccessToken();
        if (!token) return;
        const controller = new AbortController();
        let active = true;
        const timer = setTimeout(() => controller.abort(), 10000);
        void (async () => {
            try {
                const url = `${getCatalogBaseUrl()}/auth/me/avatar`;
                const response = await fetch(url, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, credentials: 'omit', redirect: 'error', signal: controller.signal });
                if (!response.ok || response.redirected || (response.url && response.url !== url)) return;
                const value: unknown = (await response.json())?.avatar;
                if (active && !controller.signal.aborted && currentAccessToken() === token && typeof value === 'string' && value.length <= 65559 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) setAvatar(value);
            } catch { /* optional image must not interrupt authentication or navigation */ }
            finally { clearTimeout(timer); }
        })();
        return () => { active = false; controller.abort(); clearTimeout(timer); };
    }, [generation]);
    return <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]} accessible accessibilityLabel={`Ảnh đại diện ${name}`}>
        {avatar ? <Image source={{ uri: avatar }} style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]} resizeMode="cover" onError={() => setAvatar(null)} /> : <Text style={[styles.label, { fontSize: size === 58 ? 20 : 14 }]}>{Array.from(name.trim())[0]?.toUpperCase() || 'W'}</Text>}
    </View>;
}
const styles = StyleSheet.create({
    avatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: palette.burgundy, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    image: { width: 58, height: 58, borderRadius: 29 },
    label: { color: palette.white, fontWeight: '900', fontSize: 20 },
});
