import type { MobileUser } from '../auth/session.ts';
import { canSeeReconciliation, canSeeWriteOffs } from '../field/approval-model.ts';
import { canSeeKitchen } from '../field/kitchen-model.ts';
import type { BrandIconName } from '../design/BrandIcon.tsx';

/** Visible links only. Backend remains the authority for permission checks. */
export interface WorkItem {
  readonly href: string;
  readonly title: string;
  readonly subtitle: string;
  readonly icon: BrandIconName;
}

const sales: readonly WorkItem[] = [
  { href: '/field/sales', title: 'Bán hàng', subtitle: 'Ghi nhận báo cáo ca', icon: 'sales' },
  { href: '/field/receiving', title: 'Nhận hàng', subtitle: 'Đối chiếu số lượng', icon: 'receiving' },
  { href: '/field/inventory', title: 'Tồn tại quầy', subtitle: 'Kiểm kê và sai lệch', icon: 'inventory' },
  { href: '/field/schedule', title: 'Lịch làm', subtitle: 'Xem ca được phân công', icon: 'schedule' },
];
const delivery: readonly WorkItem[] = [
  { href: '/field/deliveries', title: 'Chuyến giao', subtitle: 'Danh sách và điểm giao', icon: 'delivery' },
  { href: '/field/schedule', title: 'Lịch làm', subtitle: 'Xem lịch được phân công', icon: 'schedule' },
];
const manager: readonly WorkItem[] = [
  { href: '/field/manager', title: 'Quản lý khu', subtitle: 'Tổng quan vận hành', icon: 'manager' },
  { href: '/field/sales', title: 'Duyệt báo cáo', subtitle: 'Theo dõi doanh thu ca', icon: 'sales' },
  { href: '/field/receiving', title: 'Giao nhận', subtitle: 'Theo dõi chênh lệch', icon: 'receiving' },
  { href: '/field/roster', title: 'Phân ca', subtitle: 'Lập và quản lý lịch', icon: 'roster' },
  { href: '/field/inventory', title: 'Tồn kho', subtitle: 'Theo dõi các quầy', icon: 'inventory' },
  { href: '/field/schedule', title: 'Lịch làm', subtitle: 'Ca làm trong ngày', icon: 'schedule' },
];
const kitchen: WorkItem = { href: '/field/kitchen', title: 'Kho bếp', subtitle: 'Tồn kho, nhập hàng và mẻ pha chế', icon: 'inventory' };
const recommendations: readonly WorkItem[] = [
  { href: '/ingredients', title: 'Nguyên liệu', subtitle: 'Tra cứu đơn vị và tồn tối thiểu', icon: 'ingredients' },
  { href: '/products', title: 'Sản phẩm', subtitle: 'Giá bán theo kích cỡ', icon: 'products' },
  { href: '/recipes', title: 'Công thức', subtitle: 'Định lượng và phiên bản', icon: 'recipes' },
];
export function roleLabel(user: MobileUser): string {
  if (user.role === 'ADMIN') return 'Quản trị viên';
  if (user.role === 'BRANCH_MANAGER') return user.workKind === 'GENERAL_MANAGER' ? 'Quản lý tổng' : 'Quản lý khu vực';
  if (user.workKind === 'KITCHEN_DELIVERY') return 'Nhân viên vận hành';
  if (user.workKind === 'STORE') return 'Nhân viên cửa hàng';
  if (user.workKind === 'SALES') return user.areaId ? 'Nhân viên quầy' : 'Nhân viên bán hàng (tài khoản cũ)';
  return 'Nhân viên';
}
function baseWorkItems(user: MobileUser): readonly WorkItem[] {
  if (user.role === 'ADMIN') {
    return [...manager, kitchen, { href: '/field/deliveries', title: 'Phân phối', subtitle: 'Theo dõi chuyến giao', icon: 'delivery' }];
  }
  if (user.role === 'BRANCH_MANAGER') return user.workKind === 'GENERAL_MANAGER' ? [...manager.filter(i=>['/field/manager','/field/sales','/field/schedule','/field/roster','/field/inventory'].includes(i.href)).map(i=>i.href==='/field/manager'?{...i,title:'Quản lý toàn chuỗi'}:i), ...(canSeeKitchen(user)?[kitchen]:[]), {href:'/field/deliveries',title:'Phân phối',subtitle:'Theo dõi chuyến giao',icon:'delivery'}] as const : manager;
  if (user.role === 'STAFF' && (user.workKind === 'SALES' || user.workKind === 'STORE')) return sales;
  if (user.role === 'STAFF' && user.workKind === 'KITCHEN_DELIVERY') return [...delivery, kitchen];
  return [];
}
const reconciliation:WorkItem = {href:'/field/reconciliation', title:'Đối soát giao nhận',subtitle:'Sai lệch và thu hồi hàng thiếu',icon:'receiving'};
const writeoffs:WorkItem = {href:'/field/writeoffs',title:'Hủy hàng',subtitle:'Chứng từ hao hụt và phê duyệt',icon:'inventory'};
function approvalItems(user:MobileUser):WorkItem[]{return [...(canSeeReconciliation(user)?[reconciliation]:[]),...(canSeeWriteOffs(user)?[writeoffs]:[])];}
export function workItemsFor(user:MobileUser):readonly WorkItem[]{return [...baseWorkItems(user),...approvalItems(user)];}
export function suggestedItems(): readonly WorkItem[] { return recommendations; }
function baseHistoryItems(user: MobileUser): readonly WorkItem[] {
  if (user.workKind === 'GENERAL_MANAGER') return [manager[1],manager[4],...(canSeeKitchen(user)?[kitchen]:[])];
  if (user.role !== 'STAFF') return [manager[1], manager[2], manager[4],...(canSeeKitchen(user)?[kitchen]:[])];
  if ((user.workKind === 'SALES' || user.workKind === 'STORE')) return [sales[0], sales[1], sales[2]];
  if (user.workKind === 'KITCHEN_DELIVERY') return [delivery[0], kitchen];
  return [];
}

export function historyItemsFor(user:MobileUser):readonly WorkItem[]{return [...baseHistoryItems(user),...approvalItems(user)];}
