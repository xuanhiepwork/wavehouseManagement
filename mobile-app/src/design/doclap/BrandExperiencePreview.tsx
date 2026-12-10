import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandIcon } from '../BrandIcon';
import { liveHomeFor } from '../../field/home-model';
import type { MobileUser } from '../../auth/session';
import { BrandBadge } from './BrandBadge';
import { BrandBottomNav } from './BrandBottomNav';
import { BrandCard } from './BrandCard';
import { BrandDashboard, type DashboardAction, type DashboardNotice } from './BrandDashboard';
import { BrandHeader } from './BrandHeader';
import { BrandNavIcon } from './BrandNavIcon';
import { BrandScreenShell } from './BrandScreenShell';
import type { TabItem } from './navigation';
import { controls, palette, radii, spacing, typography } from './theme';

type PreviewRole = 'counter' | 'store' | 'operations' | 'area' | 'general' | 'admin';
const profiles: { id: PreviewRole; label: string; role: MobileUser['role']; kind: MobileUser['workKind']; areaId: string | null; branchId: string | null }[] = [
  { id:'counter', label:'Nhân viên quầy', role:'STAFF', kind:'SALES', areaId:'preview-area', branchId:null },
  { id:'store', label:'Nhân viên cửa hàng', role:'STAFF', kind:'STORE', areaId:null, branchId:'preview-store' },
  { id:'operations', label:'Nhân viên vận hành', role:'STAFF', kind:'KITCHEN_DELIVERY', areaId:null, branchId:null },
  { id:'area', label:'Quản lý khu vực', role:'BRANCH_MANAGER', kind:'SALES', areaId:'preview-area', branchId:null },
  { id:'general', label:'Quản lý tổng', role:'BRANCH_MANAGER', kind:'GENERAL_MANAGER', areaId:null, branchId:null },
  { id:'admin', label:'Quản trị viên', role:'ADMIN', kind:'SALES', areaId:null, branchId:null },
];
function previewModel(role: PreviewRole) {
  const p = profiles.find(item => item.id === role) ?? profiles[0]!;
  return liveHomeFor({ id: `preview-${p.id}`, email:'preview@example.invalid', displayName:'Nhân viên mẫu', role:p.role, workKind:p.kind, areaId:p.areaId, branchId:p.branchId });
}
const previewNotices: Record<PreviewRole, DashboardNotice[]> = {
  counter: [{id:'stock',title:'Kiểm tra tồn đầu ca',tone:'warning',status:'Cần xử lý',description:'Dữ liệu minh họa.'}],
  store: [{id:'store-stock',title:'Kiểm tra hàng tại cửa hàng',tone:'warning',status:'Cần xử lý',description:'Dữ liệu minh họa.'}],
  operations: [{id:'delivery',title:'Kiểm tra nhiệm vụ vận hành',tone:'info',status:'Ca mẫu',description:'Dữ liệu minh họa.'}],
  area: [{id:'review',title:'Báo cáo chờ xét duyệt',tone:'info',status:'Chờ duyệt',description:'Dữ liệu minh họa.'}],
  general: [{id:'chain',title:'Theo dõi vận hành toàn chuỗi',tone:'info',status:'Minh họa'}],
  admin: [{id:'admin',title:'Theo dõi công việc được cấp quyền',tone:'info',status:'Minh họa'}],
};

/**
 * A safe, isolated UX preview; not the live home or authenticated router.
 * Role switching is only to compare layouts, never a permission switch.
 */
export function BrandExperiencePreview() {
  const insets = useSafeAreaInsets();
  const [role, setRole] = useState<PreviewRole>('counter');
  const [tab, setTab] = useState<TabItem>('home');
  const model = useMemo(() => previewModel(role), [role]);
  const toActions = (items: typeof model.work): DashboardAction[] => items.map(item => ({ id:item.href, title:item.title, description:item.subtitle, icon:<BrandIcon name={item.icon} color={palette.burgundy} size={26}/> }));
  const actions = toActions(model.work);
  const recommendations = toActions(model.recommendations);

  const showPreviewNotice = (name: string) => {
    Alert.alert('Bản xem trước ĐỘC LẬP', `${name} chỉ đang minh họa giao diện. Chưa thực hiện giao dịch hoặc gọi API.`, [{ text: 'Đã hiểu' }]);
  };

  return (
    <BrandScreenShell
      topInset={insets.top}
      header={<BrandHeader title="ĐỘC LẬP" subtitle="Cà Phê · Bản xem trước" rightAccessory={<BrandBadge tone="info" label="UI Demo" />} />}
      bottomNavigation={
        <BrandBottomNav
          activeTab={tab}
          onTabPress={setTab}
          onCameraPress={() => showPreviewNotice('Camera')}
          renderIcon={BrandNavIcon}
          bottomInset={insets.bottom}
        />
      }
    >
      <StatusBar barStyle="dark-content" />
      <View style={styles.roles}>
        {profiles.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`Xem bố cục ${item.label}`}
            accessibilityState={{ selected: role === item.id }}
            style={[styles.roleButton, role === item.id && styles.roleSelected]}
            onPress={() => { setRole(item.id); setTab('home'); }}
          >
            <Text style={[styles.roleLabel, role === item.id && styles.roleSelectedLabel]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {(tab === 'home' || tab === 'work') ? (
        <BrandDashboard
          roleLabel={model.roleLabel}
          heroTitle={model.heroTitle}
          todayTitle={model.todayTitle}
          heroDescription={model.heroDescription}
          locationLabel={model.scopeLabel}
          workTitle={tab === 'work' ? 'Danh sách công việc' : 'Công việc hôm nay'}
          workSubtitle={tab === 'work' ? 'Chọn một nghiệp vụ để xem thao tác' : 'Các thao tác thường dùng'}
          actions={actions}
          notices={tab === 'home' ? previewNotices[role] : []}
          recommendations={tab === 'home' ? recommendations : []}
          onActionPress={(action) => showPreviewNotice(action.title)}
          isPreview
        />
      ) : (
        <ScrollView contentContainerStyle={styles.otherContent}>
          <Text style={styles.demoWarning}>BẢN XEM TRƯỚC · KHÔNG DÙNG DỮ LIỆU THẬT</Text>
          <BrandCard>
            <Text style={styles.otherTitle}>{tab === 'history' ? 'Lịch sử' : 'Tài khoản'}</Text>
            <Text style={styles.otherDescription}>
              {tab === 'history'
                ? 'Đây là bố cục xem trước cho lịch sử giao dịch, kiểm kê và báo cáo. Dữ liệu sẽ lấy từ quyền và API hiện có khi tích hợp.'
                : 'Đây là bố cục xem trước cho hồ sơ, đổi mật khẩu, hỗ trợ và đăng xuất. Không can thiệp phiên đăng nhập hiện tại.'}
            </Text>
          </BrandCard>
        </ScrollView>
      )}
    </BrandScreenShell>
  );
}

const styles = StyleSheet.create({
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, alignItems: 'center' },
  roleButton: { flexGrow: 1, flexBasis: '29%', minHeight: controls.minTouch, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm, backgroundColor: palette.white, borderColor: palette.border, borderWidth: 1, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  roleSelected: { borderColor: palette.burgundy, backgroundColor: palette.burgundy },
  roleLabel: { color: palette.text, fontWeight: '700', fontSize: typography.caption, textAlign: 'center' },
  roleSelectedLabel: { color: palette.white },
  otherContent: { padding: spacing.md, gap: spacing.md },
  demoWarning: { color: palette.warning, fontSize: typography.caption, fontWeight: '800' },
  otherTitle: { color: palette.burgundy, fontSize: typography.heading, fontWeight: '800', marginBottom: spacing.xs },
  otherDescription: { color: palette.textSecondary, fontSize: typography.body, lineHeight: 24 },
});
