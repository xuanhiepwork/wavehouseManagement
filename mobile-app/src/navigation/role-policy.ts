import type { MobileUser } from '../auth/session.ts';
import type { EvidenceKind, EvidenceTargetType } from '../field/evidence.store.ts';

// Mirror Backend positionOf; visibility is not an authorization grant.
export type Position = 'COUNTER_STAFF' | 'STORE_STAFF' | 'OPERATIONS_STAFF' | 'AREA_MANAGER' | 'GENERAL_MANAGER' | 'ADMIN';
export function positionOf(user: MobileUser | null): Position | null {
  if (!user) return null;
  if (user.role === 'ADMIN') return 'ADMIN';
  if (user.role === 'BRANCH_MANAGER' && user.workKind === 'GENERAL_MANAGER' && user.areaId === null && user.branchId === null) return 'GENERAL_MANAGER';
  if (user.role === 'BRANCH_MANAGER' && user.workKind === 'SALES' && user.areaId) return 'AREA_MANAGER';
  if (user.role === 'STAFF' && user.workKind === 'SALES' && user.areaId) return 'COUNTER_STAFF';
  if (user.role === 'STAFF' && user.workKind === 'STORE' && user.branchId && user.areaId === null) return 'STORE_STAFF';
  if (user.role === 'STAFF' && user.workKind === 'KITCHEN_DELIVERY') return 'OPERATIONS_STAFF';
  return null;
}
export function isSalesPosition(user: MobileUser | null): boolean {
  const p = positionOf(user); return p === 'COUNTER_STAFF' || p === 'STORE_STAFF';
}
export function isManagement(user: MobileUser | null): boolean {
  const p = positionOf(user); return p === 'AREA_MANAGER' || p === 'GENERAL_MANAGER' || p === 'ADMIN';
}
export function isChain(user: MobileUser | null): boolean { const p = positionOf(user); return p === 'GENERAL_MANAGER' || p === 'ADMIN'; }
export function scopeLabel(user: MobileUser): string {
  switch (positionOf(user)) {
    case 'COUNTER_STAFF': return 'Quầy trong khu vực, theo ca được phân công';
    case 'STORE_STAFF': return 'Cửa hàng trực thuộc cố định';
    case 'OPERATIONS_STAFF': return 'Kho được cấp quyền và chuyến được giao';
    case 'AREA_MANAGER': return 'Các điểm bán thuộc khu vực được cấp';
    case 'GENERAL_MANAGER': return 'Nghiệp vụ toàn chuỗi; không quản trị hệ thống';
    case 'ADMIN': return 'Toàn hệ thống; cấu hình chuyên sâu trên Web';
    default: return 'Chưa có hồ sơ V2 hợp lệ; liên hệ quản lý';
  }
}
export function canOpenRoute(user: MobileUser | null, path: string): boolean {
  if (!user) return false;
  const p = positionOf(user);
  const sales = isSalesPosition(user), manager = isManagement(user), chain = isChain(user);
  if (['/','/work','/account','/history','/camera','/camera-timestamp','/+not-found'].includes(path)) return true;
  if (/^\/(ingredients|products|recipes)(?:\/[^/]+)?$/.test(path)) return true;
  if (path === '/field/sales' || /^\/field\/sales\/[^/]+$/.test(path)) return sales || manager;
  if (path === '/field/sales-edit' || path === '/field/count-new' || path === '/field/count-edit') return sales;
  if (path === '/field/receiving' || path === '/field/receive') return sales || p === 'AREA_MANAGER' || p === 'ADMIN';
  if (path === '/field/inventory' || /^\/field\/count\/[^/]+$/.test(path)) return sales || manager;
  if (path === '/field/schedule') return p !== null;
  if (path === '/field/roster' || path === '/field/manager' || /^\/field\/plan\/[^/]+$/.test(path)) return manager;
  if (path === '/field/kitchen' || path === '/field/deliveries' || /^\/field\/trip\/[^/]+$/.test(path)) return p === 'OPERATIONS_STAFF' || chain;
  if (path === '/field/reconciliation') return manager;
  if (path === '/field/writeoffs') return manager || p === 'OPERATIONS_STAFF';
  return false;
}
// Backend GM allowlist excludes evidence. General images are local drafts only.
export function evidenceKindsFor(user: MobileUser | null, target: EvidenceTargetType): readonly EvidenceKind[] {
  const p = positionOf(user), sales = isSalesPosition(user);
  if (!user) return [];
  if (target === 'general') {
    if (p === 'ADMIN') return ['delivery','receiving','inventory','damage'];
    if (p === 'OPERATIONS_STAFF') return ['delivery','damage'];
    if (sales || p === 'AREA_MANAGER') return ['receiving','inventory','damage'];
    return ['damage'];
  }
  if (p === 'ADMIN') return target === 'trip' ? ['delivery'] : target === 'stop' ? ['receiving','damage'] : ['inventory','damage'];
  if (target === 'trip') return p === 'OPERATIONS_STAFF' ? ['delivery'] : [];
  if (target === 'stop') return p === 'OPERATIONS_STAFF' ? ['damage','receiving'] : sales || p === 'AREA_MANAGER' ? ['receiving','damage'] : [];
  return sales || p === 'AREA_MANAGER' ? ['inventory','damage'] : [];
}
