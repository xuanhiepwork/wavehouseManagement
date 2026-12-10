import { useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getAuthSnapshot, subscribeAuth, clearAuthSession } from '../auth/session.ts';
import { createMobileAuthClient, PasswordChangeError } from '../auth/auth.api.ts';
import { roleLabel } from '../navigation/work-items.ts';
import { palette } from '../design/tokens.ts';
import { Action, Copy, Header, Page, Panel, ux } from './field.ui.tsx';

const styles = StyleSheet.create({
  name: { fontSize: 20, lineHeight: 28, color: palette.ink, fontWeight: '800' },
  label: { fontSize: 13, fontWeight: '600', color: palette.muted },
  value: { fontSize: 16, lineHeight: 23, color: palette.ink },
  line: { gap: 4, paddingVertical: 4 },
  logout: { minHeight: 54, backgroundColor: palette.surface, borderWidth: 1.5,
    borderColor: palette.primary, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  logoutText: { color: palette.primary, fontSize: 16, fontWeight: '800' },
});
function signOut() {
  Alert.alert('Đăng xuất?', 'Bạn cần đăng nhập lại để tiếp tục công việc.', [
    { text: 'Ở lại', style: 'cancel' },
    { text: 'Đăng xuất', style: 'destructive', onPress: () => {
      try { void createMobileAuthClient().signOut().catch(() => { clearAuthSession(); }); }
      catch { clearAuthSession(); }
    } },
  ]);
}
export function ChangePasswordPanel() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const valid = current.length > 0 && current.length <= 1024 && next.length >= 12 && next.length <= 128 && next !== current && next === confirm;
  const submit = async () => {
    if (!valid || locked.current) return;
    locked.current = true; setBusy(true); setError('');
    try {
      await createMobileAuthClient().changePassword(current, next);
      Alert.alert('Đã đổi mật khẩu', 'Vui lòng đăng nhập lại bằng mật khẩu mới.');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Không thể đổi mật khẩu.';
      if (e instanceof PasswordChangeError && ['UNCERTAIN', 'SESSION_EXPIRED'].includes(e.code)) Alert.alert('Cần đăng nhập lại', message);
      else setError(message);
    } finally {
      setCurrent(''); setNext(''); setConfirm(''); setBusy(false); locked.current = false;
    }
  };
  return <Panel>
    <Header>Đổi mật khẩu</Header>
    <Copy small>Mật khẩu mới từ 12–128 ký tự. Đổi thành công sẽ yêu cầu đăng nhập lại.</Copy>
    {([{label:'Mật khẩu hiện tại', value:current, change:setCurrent, max:1024},
       {label:'Mật khẩu mới', value:next, change:setNext, max:128},
       {label:'Nhập lại mật khẩu mới', value:confirm, change:setConfirm, max:128}]).map(field =>
      <View key={field.label} style={styles.line}>
        <Text style={styles.label}>{field.label}</Text>
        <TextInput accessibilityLabel={field.label} value={field.value} onChangeText={field.change}
          editable={!busy} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={field.max} style={ux.input}/>
      </View>)}
    {confirm.length > 0 && next !== confirm ? <Text style={{color:palette.danger}}>Mật khẩu xác nhận chưa khớp.</Text> : null}
    {error ? <Text accessibilityRole="alert" style={{color:palette.danger}}>{error}</Text> : null}
    <Action label={busy?'Đang đổi mật khẩu…':'Đổi mật khẩu'} disabled={!valid||busy} onPress={()=>{void submit();}}/>
  </Panel>;
}
export function AccountHub() {
  const { user } = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthSnapshot);
  if (!user) return null;
  return <Page title="Tài khoản" lead="Thông tin công việc và hỗ trợ">
    <Panel>
      <Text allowFontScaling style={styles.name}>{user.displayName}</Text>
      <Text allowFontScaling style={styles.label}>{roleLabel(user)}</Text>
      <View style={styles.line}><Text style={styles.label}>Email làm việc</Text>
        <Text allowFontScaling selectable style={styles.value}>{user.email}</Text></View>
    </Panel>
    <Header>Bảo mật & hỗ trợ</Header>
    <ChangePasswordPanel/>
    <Panel>
      <Copy>Nếu quên mật khẩu, vui lòng liên hệ quản lý hoặc quản trị viên theo quy trình xác minh nội bộ.</Copy>
      <Copy small>Chức năng đặt lại mật khẩu tự động chưa có API Backend; ứng dụng không giả lập gửi email.</Copy>
    </Panel>
    <Pressable accessibilityRole="button" accessibilityLabel="Đăng xuất" onPress={signOut}
      style={({ pressed }) => [styles.logout, pressed && { backgroundColor: palette.primarySoft }]}>
      <Text allowFontScaling style={styles.logoutText}>Đăng xuất</Text>
    </Pressable>
    <Copy small>ĐỘC LẬP Cà Phê · Ứng dụng nội bộ dành cho nhân viên.</Copy>
  </Page>;
}
