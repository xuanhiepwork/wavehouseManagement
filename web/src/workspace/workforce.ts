import type { AuthUser } from './auth';
export const POSITION_LABELS = { COUNTER_STAFF: 'Nhân viên quầy', STORE_STAFF: 'Nhân viên cửa hàng', OPERATIONS_STAFF: 'Nhân viên vận hành', AREA_MANAGER: 'Quản lý khu vực', GENERAL_MANAGER: 'Quản lý tổng', ADMIN: 'Quản trị viên' } as const;
export type Position = keyof typeof POSITION_LABELS;
export const POSITIONS = Object.keys(POSITION_LABELS) as Position[];
export type Profile = Pick<AuthUser, 'role' | 'branchId' | 'areaId'> & { workKind: string };
export function positionOf(user: Profile): Position | null {
    if (user.role === 'ADMIN') return 'ADMIN';
    if (user.role === 'BRANCH_MANAGER') return user.workKind === 'GENERAL_MANAGER' ? 'GENERAL_MANAGER' : user.areaId ? 'AREA_MANAGER' : null;
    if (user.workKind === 'KITCHEN_DELIVERY') return 'OPERATIONS_STAFF';
    if (user.workKind === 'STORE' && user.branchId && !user.areaId) return 'STORE_STAFF';
    if (user.workKind === 'SALES' && user.areaId) return 'COUNTER_STAFF';
    return null;
}
export function positionLabel(user: Profile) { const p = positionOf(user); return p ? POSITION_LABELS[p] : 'Tài khoản cũ — cần xác minh phạm vi'; }
