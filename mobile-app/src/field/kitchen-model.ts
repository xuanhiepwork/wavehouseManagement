import type { MobileUser } from '../auth/session.ts';

export type KitchenIngredient = { id: string; code: string; name: string; unit: string };
export type KitchenWarehouse = { id: string; code: string; name: string; isActive: boolean };
export type KitchenBalance = { ingredientId: string; quantity: string; ingredient: Omit<KitchenIngredient, 'id'> };
export type KitchenMovement = { id: string; kind: string; delta: string; quantityAfter: string; createdAt: string; ingredient: Omit<KitchenIngredient, 'id'> };
export type KitchenLine = { ingredientId: string; quantity: string };
export type ReceiptLine = KitchenLine & { unitCost: string };
export type KitchenReceipt = { id: string; code: string; status: string; items: ReceiptLine[]; supplierName: string | null; note: string | null };
export type KitchenBatch = { id: string; code: string; status: string; inputs: KitchenLine[]; outputs: KitchenLine[]; note: string | null };
export type ReceiptDraft = { code: string; note: string; supplierName: string; items: ReceiptLine[] };
export type BatchDraft = { code: string; note: string; inputs: KitchenLine[]; outputs: KitchenLine[] };

/** Visibility only: server enforces warehouse grants on every read and write. */
export function canSeeKitchen(user: MobileUser): boolean {
  return user.role === 'ADMIN' || (user.role === 'BRANCH_MANAGER' && user.workKind === 'GENERAL_MANAGER' && user.areaId === null && user.branchId === null)
    || (user.role === 'STAFF' && user.workKind === 'KITCHEN_DELIVERY');
}
const quantity = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$/;
const price = /^(?:0|[1-9]\d{0,13})(?:\.\d{1,4})?$/;
export function validateKitchenDraft(kind: 'receipt' | 'batch', draft: ReceiptDraft | BatchDraft, ingredients: readonly KitchenIngredient[]): string | null {
  if (!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(draft.code.trim().toUpperCase())) return 'Mã chứng từ gồm 2–40 ký tự chữ, số, _ hoặc -.';
  if (draft.note.trim().length > 500) return 'Ghi chú tối đa 500 ký tự.';
  const refs = new Map(ingredients.map(i => [i.id, i]));
  function validateLines(lines: KitchenLine[]): string | null {
    if (lines.length < 1 || lines.length > 50) return 'Mỗi nhóm cần 1–50 dòng.';
    if (new Set(lines.map(l => l.ingredientId)).size !== lines.length) return 'Không được lặp nguyên liệu trong cùng nhóm.';
    for (const line of lines) {
      const ingredient = refs.get(line.ingredientId);
      if (!ingredient) return 'Nguyên liệu không thuộc danh mục hiện tại.';
      if (!quantity.test(line.quantity) || Number(line.quantity) <= 0) return 'Số lượng phải lớn hơn 0, tối đa 6 chữ số thập phân.';
      if (ingredient.unit === 'piece' && !/^\d+$/.test(line.quantity)) return 'Nguyên liệu tính theo cái phải dùng số nguyên.';
    }
    return null;
  }
  if (kind === 'receipt' && 'items' in draft) {
    if (draft.supplierName.trim().length > 160) return 'Nhà cung cấp tối đa 160 ký tự.';
    return validateLines(draft.items) ?? (draft.items.some(i => !price.test(i.unitCost)) ? 'Đơn giá không âm, tối đa 4 chữ số thập phân.' : null);
  }
  if (kind === 'batch' && 'inputs' in draft) {
    return validateLines(draft.inputs) ?? validateLines(draft.outputs) ?? (draft.outputs.some(o => draft.inputs.some(i => i.ingredientId === o.ingredientId)) ? 'Không dùng cùng nguyên liệu ở đầu vào và đầu ra.' : null);
  }
  return 'Loại chứng từ không hợp lệ.';
}
