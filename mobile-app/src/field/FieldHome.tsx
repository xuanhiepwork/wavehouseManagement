import { useRouter, type Href } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getAuthSnapshot, subscribeAuth } from '../auth/session.ts';
import { BrandIcon } from '../design/BrandIcon.tsx';
import { BrandCard } from '../design/doclap/BrandCard.tsx';
import { BrandDashboard, type DashboardAction } from '../design/doclap/BrandDashboard.tsx';
import { palette as brandPalette } from '../design/doclap/theme.ts';
import { fieldApi } from './field.api.ts';
import { Copy, LoadControl, Status, Warning, businessToday, formatShift, useFieldRead } from './field.ui.tsx';
import type { WorkContext, OperationAssignment, OperationsSummary } from './field.types.ts';
import { displayBusinessDay, liveHomeFor } from './home-model.ts';
import type { WorkItem } from '../navigation/work-items.ts';
import { isSalesPosition, isManagement, positionOf } from '../navigation/role-policy.ts';

const styles = StyleSheet.create({
  dailyCard: { gap: 11 },
  assignmentGroup: { gap: 8 },
  assignmentTitle: { color: brandPalette.burgundy, fontSize: 15, fontWeight: '800' },
});

/** One source of truth for destination paths is navigation/work-items.ts. */
function toActions(items: readonly WorkItem[]): DashboardAction[] {
  return items.map((item) => ({
    id: item.href,
    title: item.title,
    description: item.subtitle,
    icon: <BrandIcon name={item.icon} color={brandPalette.burgundy} size={26} />,
  }));
}

/** Live, signed-in Home: role-specific links plus the existing real shift API read. */
export function FieldHome() {
  const { user } = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthSnapshot);
  const router = useRouter();
  const day = businessToday();
  const sales = isSalesPosition(user);
  const courier = positionOf(user) === 'OPERATIONS_STAFF';
  const manager = isManagement(user);

  // Preserve the existing behavior: sales assignments come from the real API,
  // while other roles do not trigger a sales-specific operational request.
  const read = useFieldRead(useCallback((signal: AbortSignal) => sales
    ? fieldApi.workContext(day, signal)
    : Promise.resolve<WorkContext>({ branches: [], assignments: [] }), [sales, day]));

  const operations = useFieldRead(useCallback((signal: AbortSignal) => courier
    ? fieldApi.operationAssignments(day, day, signal)
    : Promise.resolve<OperationAssignment[]>([]), [courier, day]));

  const summary = useFieldRead(useCallback((signal: AbortSignal) => manager
    ? fieldApi.operations(day, signal)
    : Promise.resolve<OperationsSummary | null>(null), [manager, day]));

  if (!user) return null;
  const model = liveHomeFor(user);
  const destinations = [...model.work, ...model.recommendations];
  const onActionPress = (action: DashboardAction) => {
    const destination = destinations.find((item) => item.href === action.id);
    if (destination) router.push(destination.href as Href);
  };

  const todayContent = (
    <BrandCard style={styles.dailyCard}>
      {sales ? <>
        <Copy small>Ca làm được lấy theo phân công thực tế từ hệ thống.</Copy>
        {read.value?.assignments.length ? (
          <View style={styles.assignmentGroup}>
            {read.value.assignments.map((assignment, index) => (
              <View key={`${assignment.branchId}-${assignment.shift}-${index}`} style={styles.assignmentGroup}>
                <Text allowFontScaling style={styles.assignmentTitle}>
                  {read.value?.branches.find((branch) => branch.id === assignment.branchId)?.name ?? (user.workKind === 'STORE' ? 'Cửa hàng' : 'Quầy')}
                </Text>
                <Status>{formatShift(assignment.shift)}</Status>
              </View>
            ))}
          </View>
        ) : read.value && !read.loading && !read.error ? <Copy>Chưa có ca được phân công hôm nay.</Copy> : null}
        <LoadControl loading={read.loading} error={read.error} onRefresh={() => { void read.refresh(); }} />
      </> : courier ? (
        <>
          {operations.value?.filter(item => item.status === 'SCHEDULED').map(item => <View key={item.id} style={styles.assignmentGroup}>
            <Status>{formatShift(item.shift)}</Status>
            <Copy>{item.tasks.map(task => ({ KITCHEN: 'Bếp', WAREHOUSE: 'Kho', DELIVERY: 'Giao hàng' }[task])).join(' · ')}</Copy>
          </View>)}
          {operations.value && !operations.value.some(item => item.status === 'SCHEDULED') && !operations.loading && !operations.error ? <Copy>Chưa có ca vận hành được công bố hôm nay.</Copy> : null}
          <LoadControl loading={operations.loading} error={operations.error} onRefresh={()=>{void operations.refresh();}}/>
          <Warning>Vì an toàn, chỉ xem hoặc cập nhật chuyến giao khi đã dừng xe.</Warning>
        </>
      ) : manager ? (
        <>
          <Copy small>Số liệu ngày kinh doanh trong phạm vi được máy chủ cấp quyền.</Copy>
          {summary.value ? <View style={styles.assignmentGroup}>
            <Copy>Điểm bán hoạt động: {summary.value.branchCount}</Copy>
            <Copy>Điểm chờ nhận hàng: {summary.value.pendingReceivingStops}</Copy>
            <Copy>Điểm có sai lệch: {summary.value.discrepantStops}</Copy>
            <Copy>Báo cáo bán hàng chờ duyệt: {summary.value.submittedSalesReports}</Copy>
            <Copy>Phiếu kiểm kê đã nộp: {summary.value.submittedStockCounts}</Copy>
          </View> : null}
          <LoadControl loading={summary.loading} error={summary.error} onRefresh={()=>{void summary.refresh();}}/>
        </>
      ) : (
        <Copy>Chưa có nhóm công việc phù hợp. Vui lòng liên hệ quản lý.</Copy>
      )}
    </BrandCard>
  );

  return (
    <BrandDashboard
      displayName={user.displayName}
      roleLabel={model.roleLabel}
      dayLabel={displayBusinessDay(day)}
      heroDescription={model.heroDescription}
      heroTitle={model.heroTitle}
      todayTitle={model.todayTitle}
      workTitle={model.workTitle}
      locationLabel={model.scopeLabel}
      todayContent={todayContent}
      actions={toActions(model.work)}
      recommendations={toActions(model.recommendations)}
      onActionPress={onActionPress}
      onViewAllWork={() => router.push('/work')}
      footerNote="Mạng yếu? Hãy kiểm tra kết quả trước khi gửi lại thao tác ghi dữ liệu. Ứng dụng không tự gửi lại thao tác ghi."
    />
  );
}
