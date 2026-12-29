import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, usePathname } from 'expo-router';
import { getAuthSnapshot, subscribeAuth } from './session.ts';
import { BrandBottomNav } from '../navigation/BrandBottomNav.tsx';
import { roleLabel } from '../navigation/work-items.ts';
import { canOpenRoute } from '../navigation/role-policy.ts';
import { BrandSignIn } from '../design/doclap/BrandSignIn';
import { AccountAvatar } from '../design/doclap/AccountAvatar';
import { palette } from '../design/tokens.ts';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.surface },
  body: { flex: 1, backgroundColor: palette.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingHorizontal: 16,
    backgroundColor: palette.surface, borderBottomWidth: 1, borderBottomColor: palette.border },
  monogram: { width: 42, height: 42, borderRadius: 13, backgroundColor: palette.primary, justifyContent: 'center', alignItems: 'center' },
  monogramText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  identity: { flex: 1, minWidth: 0, gap: 3 },
  brand: { color: palette.primary, fontWeight: '900', fontSize: 16 },
  detail: { color: palette.muted, fontSize: 12 },
  account: { minHeight: 48, maxWidth: '49%', flexShrink: 1, flexDirection: 'row', gap: 6, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 2 },
  accountIdentity: { flexShrink: 1, minWidth: 0, gap: 2 },
  accountName: { color: palette.primary, fontSize: 13, fontWeight: '800' },
  accountRole: { color: palette.muted, fontSize: 11 },
  accountText: { color: palette.primary, fontSize: 14, fontWeight: '800' },
});

/** Keep the same route-level auth boundary and unchanged session implementation. */
export function AuthGate({ children, route }: { children: ReactNode; route?: string }) {
  const { user, generation } = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthSnapshot);
  const pathname = usePathname();
  // Only root tabs hide the native Stack header; nested routes already have one.
  const isTabScreen = ['/', '/work', '/camera', '/history', '/account'].includes(route ?? pathname);
  if (!user) return <BrandSignIn />;
  return <SafeAreaView edges={isTabScreen ? ['top'] : []} style={styles.root}>
    <View style={styles.header}>
      <View style={styles.monogram}><Text style={styles.monogramText}>ĐL</Text></View>
      <View style={styles.identity}>
        <Text allowFontScaling numberOfLines={1} style={styles.brand}>ĐỘC LẬP Cà Phê</Text>
        <Text allowFontScaling numberOfLines={1} style={styles.detail}>Quản lý vận hành</Text>
      </View>
      <Link href="/account" asChild>
        <Pressable accessibilityRole="link" accessibilityLabel={`Mở tài khoản ${user.displayName}, ${roleLabel(user)}`} style={styles.account}>
          <AccountAvatar key={`${user.id}:${generation}`} name={user.displayName} generation={generation} size={34} />
          <View style={styles.accountIdentity}>
            <Text allowFontScaling numberOfLines={1} style={styles.accountName}>{user.displayName}</Text>
            <Text allowFontScaling numberOfLines={1} style={styles.accountRole}>{roleLabel(user)}</Text>
          </View>
        </Pressable>
      </Link>
    </View>
    <View style={styles.body} key={generation}>{canOpenRoute(user, route ?? pathname) ? children :
      <View style={{padding:20,gap:16}}><Text accessibilityRole="alert" style={styles.brand}>Không có quyền mở chức năng này</Text>
        <Text style={styles.detail}>Tài khoản hiện tại không thuộc nhóm nghiệp vụ này.</Text>
        <Link href="/work" style={styles.accountText}>Về Công việc</Link></View>}</View>
    <BrandBottomNav />
  </SafeAreaView>;
}
