import { isChainManager, isSalesStaff, isStoreStaff } from '../services/workforce-policy';
import { Router, type Response } from 'express';
import type { Prisma, PrismaClient, WorkShift } from '../generated/prisma/client';
import { addDays, MAX_COUNTER_STAFF, registrationWeek, validateWeeklySlots } from '../services/weekly-schedule-policy';
import { UUID_RE, onlyKeys, prismaErrorCode, readBody } from '../utils/admin-api';

type Role = 'ADMIN' | 'BRANCH_MANAGER' | 'STAFF';
type Actor = { id: string; role: Role };
const SHIFT_VALUES: WorkShift[] = ['MORNING', 'AFTERNOON', 'EVENING'];
const actorId = (res: Response): string | undefined => (res.locals.authUser as Actor | undefined)?.id;
const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID_RE.test(value);
const validShift = (value: unknown): value is WorkShift => typeof value === 'string' && SHIFT_VALUES.includes(value as WorkShift);

function businessDate(value: unknown): Date | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}
function dateSpan(from: unknown, to: unknown): { from: Date; to: Date } | null {
    const start = businessDate(from), end = businessDate(to);
    if (!start || !end || end.getTime() < start.getTime() || end.getTime() - start.getTime() > 31 * 86400000) return null;
    return { from: start, to: end };
}
function handleError(res: Response, error: unknown) {
    const code = prismaErrorCode(error);
    if (code === 'P2002' || code === 'P2003' || code === 'P2034') return void res.status(409).json({ error: 'Ca làm việc hoặc dữ liệu phân công đã tồn tại.' });
    res.status(503).json({ error: 'Không thể xử lý lịch làm việc.' });
}
async function actorOf(prisma: PrismaClient, res: Response) {
    const id = actorId(res);
    if (!id) return null;
    return prisma.user.findUnique({ where: { id }, select: { id: true, role: true, areaId: true, branchId: true, workKind: true, isActive: true } });
}
const assignmentSelect = {
    id: true, businessDate: true, shift: true, status: true, version: true, branchId: true, userId: true,
    user: { select: { id: true, displayName: true, areaId: true } },
    branch: { select: { id: true, code: true, name: true, areaId: true } },
} as const;

export function createSchedulingRouter(prisma: PrismaClient) {
    const router = Router();

    // The old single-slot write cannot enforce a four-slot weekly minimum.
    router.post('/availability', (_req, res) => {
        res.status(409).json({ error: 'Hãy cập nhật ứng dụng và gửi đăng ký lịch theo tuần.' });
    });

    router.get('/registration-window', (_req, res) => {
        res.json({ data: registrationWeek() });
    });

    // Replace the next week's availability atomically; preserve assigned slots.
    router.post('/availability/week', async (req, res) => {
        const body = readBody(req.body);
        const slots = body && onlyKeys(body, ['weekStart', 'slots']) ? validateWeeklySlots(body.weekStart, body.slots) : null;
        if (!body || !slots) return void res.status(400).json({ error: 'Chỉ đăng ký vào thứ 5 cho tuần tiếp theo, tối thiểu 4 buổi khác nhau.' });
        const from = businessDate(body.weekStart)!;
        const to = addDays(from, 6);
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive || !isSalesStaff(actor)) {
                return void res.status(403).json({ error: 'Chỉ nhân viên quầy hoặc cửa hàng có phạm vi hợp lệ được đăng ký tại đây.' });
            }
            const result = await prisma.$transaction(async tx => {
                const current = await tx.user.findUnique({ where: { id: actor.id }, select: { role: true, areaId: true, branchId: true, workKind: true, isActive: true } });
                if (!current?.isActive || !isSalesStaff(current) || current.areaId !== actor.areaId || current.branchId !== actor.branchId || current.workKind !== actor.workKind) return { forbidden: true };
                // Recheck the window after obtaining the transaction, not only at request entry.
                if (!validateWeeklySlots(body.weekStart, body.slots)) return { issue: 'Đã đóng thời gian đăng ký.' };
                const assignments = await tx.shiftAssignment.findMany({ where: { userId: actor.id, businessDate: { gte: from, lte: to }, status: 'SCHEDULED' }, select: { businessDate: true, shift: true } });
                const selected = new Set(slots.map(slot => `${slot.businessDate}:${slot.shift}`));
                if (assignments.some(item => !selected.has(`${item.businessDate.toISOString().slice(0, 10)}:${item.shift}`))) return { issue: 'Không thể bỏ đăng ký ca đã được phân công.' };
                await tx.staffAvailability.updateMany({ where: { userId: actor.id, businessDate: { gte: from, lte: to } }, data: { available: false } });
                for (const slot of slots) {
                    const date = businessDate(slot.businessDate)!;
                    await tx.staffAvailability.upsert({ where: { userId_businessDate_shift: { userId: actor.id, businessDate: date, shift: slot.shift } }, create: { userId: actor.id, businessDate: date, shift: slot.shift, available: true }, update: { available: true } });
                }
                return { data: { weekStart: body.weekStart, count: slots.length } };
            }, { isolationLevel: 'Serializable' });
            if ('forbidden' in result) return void res.status(403).json({ error: 'Phạm vi tài khoản đã thay đổi.' });
            if ('issue' in result) return void res.status(409).json({ error: result.issue });
            res.json(result);
        } catch (error) { handleError(res, error); }
    });

    // GET /api/scheduling/availability?from=YYYY-MM-DD&to=YYYY-MM-DD&areaId=UUID
    router.get('/availability', async (req, res) => {
        const span = dateSpan(req.query.from, req.query.to);
        if (!span || (req.query.areaId !== undefined && !isUuid(req.query.areaId))) {
            return void res.status(400).json({ error: 'Khoảng ngày hoặc khu vực không hợp lệ (tối đa 32 ngày).' });
        }
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive) return void res.status(403).json({ error: 'Tài khoản không hoạt động.' });
            const storeArea = isStoreStaff(actor) ? (await prisma.branch.findUnique({ where: { id: actor.branchId! }, select: { areaId: true } }))?.areaId : null;
            const areaId = isChainManager(actor) ? req.query.areaId as string | undefined : actor.areaId;
            if (actor.role === 'BRANCH_MANAGER' && !isChainManager(actor) && !areaId) return void res.status(400).json({ error: 'Cần chọn khu vực.' });
            if (!isChainManager(actor) && req.query.areaId && req.query.areaId !== (isStoreStaff(actor) ? storeArea : actor.areaId)) {
                return void res.status(403).json({ error: 'Ngoài khu vực được quản lý.' });
            }
            const where: Prisma.StaffAvailabilityWhereInput = {
                businessDate: { gte: span.from, lte: span.to },
                ...(actor.role === 'STAFF' ? { user: { id: actor.id } } : areaId ? { user: { OR: [{ areaId }, { role: 'STAFF', workKind: 'STORE', branch: { areaId } }] } } : {}),
            };
            const items = await prisma.staffAvailability.findMany({ where,
                select: { id: true, userId: true, businessDate: true, shift: true, available: true,
                    user: { select: { id: true, displayName: true } } },
                orderBy: [{ businessDate: 'asc' }, { shift: 'asc' }], take: 1000 });
            res.json({ items });
        } catch (error) { handleError(res, error); }
    });

    router.get('/assignments', async (req, res) => {
        const span = dateSpan(req.query.from, req.query.to);
        if (!span || (req.query.areaId !== undefined && !isUuid(req.query.areaId))) {
            return void res.status(400).json({ error: 'Khoảng ngày hoặc khu vực không hợp lệ.' });
        }
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive) return void res.status(403).json({ error: 'Tài khoản không hoạt động.' });
            const storeArea = isStoreStaff(actor) ? (await prisma.branch.findUnique({ where: { id: actor.branchId! }, select: { areaId: true } }))?.areaId : null;
            if (!isChainManager(actor) && req.query.areaId && req.query.areaId !== (isStoreStaff(actor) ? storeArea : actor.areaId)) {
                return void res.status(403).json({ error: 'Ngoài khu vực được quản lý.' });
            }
            const areaId = isChainManager(actor) ? req.query.areaId as string | undefined : actor.areaId;
            if (actor.role === 'BRANCH_MANAGER' && !isChainManager(actor) && !areaId) return void res.status(400).json({ error: 'Cần chọn khu vực.' });
            const where: Prisma.ShiftAssignmentWhereInput = { businessDate: { gte: span.from, lte: span.to },
                ...(actor.role === 'STAFF' ? (actor.workKind === 'SALES' && actor.areaId ? { branch: { areaId: actor.areaId }, status: 'SCHEDULED' } : (actor.workKind === 'SALES' || isStoreStaff(actor)) && actor.branchId ? { branchId: actor.branchId, status: 'SCHEDULED' } : { userId: actor.id }) : areaId ? { branch: { areaId } } : {}) };
            const items = await prisma.shiftAssignment.findMany({ where, select: assignmentSelect,
                orderBy: [{ businessDate: 'asc' }, { shift: 'asc' }], take: 1000 });
            res.json({ items });
        } catch (error) { handleError(res, error); }
    });

    router.post('/assignments', async (req, res) => {
        const body = readBody(req.body);
        const date = body && businessDate(body.businessDate);
        if (!body || !onlyKeys(body, ['userId', 'branchId', 'businessDate', 'shift']) ||
            !isUuid(body.userId) || !isUuid(body.branchId) || !date || !validShift(body.shift)) {
            return void res.status(400).json({ error: 'Dữ liệu phân ca không hợp lệ.' });
        }
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive || actor.role === 'STAFF') return void res.status(403).json({ error: 'Yêu cầu quyền quản lý.' });
            const data = await prisma.$transaction(async tx => {
                const [staff, branch, availability] = await Promise.all([
                    tx.user.findUnique({ where: { id: body.userId as string }, select: { id: true, role: true, workKind: true, isActive: true, areaId: true, branchId: true } }),
                    tx.branch.findUnique({ where: { id: body.branchId as string }, select: { id: true, isActive: true, areaId: true } }),
                    tx.staffAvailability.findUnique({ where: { userId_businessDate_shift: {
                        userId: body.userId as string, businessDate: date, shift: body.shift as WorkShift } } }),
                ]);
                if (!staff?.isActive || !isSalesStaff(staff) || !branch?.isActive || !branch.areaId ||
                    (isStoreStaff(staff) ? staff.branchId !== branch.id : staff.areaId !== branch.areaId)) {
                    return { issue: 'Nhân viên và quầy phải hoạt động và thuộc cùng một khu vực.' };
                }
                if (!isChainManager(actor) && actor.areaId !== branch.areaId) {
                    return { issue: 'Quản lý không có quyền phân công ngoài khu vực.' };
                }
                if (!availability?.available) return { issue: 'Nhân viên chưa xác nhận rảnh tại ca này.' };
                const existing = await tx.shiftAssignment.findUnique({ where: { userId_businessDate_shift: {
                    userId: staff.id, businessDate: date, shift: body.shift as WorkShift } } });
                if (existing) return { issue: 'Nhân viên đã có phân công trong ca. Dùng chức năng sửa lịch.' };
                const occupied = await tx.shiftAssignment.count({ where: { branchId: branch.id, businessDate: date, shift: body.shift as WorkShift, status: 'SCHEDULED' } });
                if (occupied >= MAX_COUNTER_STAFF) return { issue: 'Quầy đã đủ 3 nhân viên trong ca này.' };
                const created = await tx.shiftAssignment.create({ data: {
                    userId: staff.id, branchId: branch.id, businessDate: date, shift: body.shift as WorkShift,
                    assignedById: actor.id,
                }, select: assignmentSelect });
                await tx.scheduleChangeLog.create({ data: { assignmentId: created.id, actorId: actor.id,
                    action: 'CREATED', nextBranchId: branch.id } });
                return { data: created };
            }, { isolationLevel: 'Serializable' });
            if ('issue' in data) return void res.status(409).json({ error: data.issue });
            res.status(201).json(data);
        } catch (error) { handleError(res, error); }
    });

    // Explicit expectedVersion prevents silent overwrites when managers edit the same assignment.
    router.patch('/assignments/:id', async (req, res) => {
        const body = readBody(req.body);
        if (!isUuid(req.params.id) || !body || !onlyKeys(body, ['branchId', 'status', 'expectedVersion']) ||
            !Number.isSafeInteger(body.expectedVersion) || (body.expectedVersion as number) < 1 ||
            (body.branchId !== undefined && !isUuid(body.branchId)) ||
            (body.status !== undefined && body.status !== 'SCHEDULED' && body.status !== 'CANCELLED') ||
            (body.branchId === undefined && body.status === undefined)) {
            return void res.status(400).json({ error: 'Dữ liệu sửa lịch không hợp lệ.' });
        }
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive || actor.role === 'STAFF') return void res.status(403).json({ error: 'Yêu cầu quyền quản lý.' });
            const result = await prisma.$transaction(async tx => {
                const old = await tx.shiftAssignment.findUnique({ where: { id: req.params.id },
                    include: { branch: { select: { areaId: true } }, user: { select: { areaId: true, branchId: true, isActive: true, role: true, workKind: true } } } });
                if (!old) return { status: 404, error: 'Không tìm thấy phân ca.' };
                if (old.version !== body.expectedVersion) return { status: 409, error: 'Lịch đã thay đổi. Tải lại trước khi sửa.' };
                if (!isChainManager(actor) && actor.areaId !== old.branch.areaId) return { status: 403, error: 'Ngoài khu vực được quản lý.' };
                const targetId = (body.branchId as string | undefined) ?? old.branchId;
                const branch = await tx.branch.findUnique({ where: { id: targetId }, select: { areaId: true, isActive: true } });
                if (!branch?.isActive || !branch.areaId || (isStoreStaff(old.user) ? old.user.branchId !== targetId : branch.areaId !== old.user.areaId) ||
                    (!isChainManager(actor) && branch.areaId !== actor.areaId)) {
                    return { status: 409, error: 'Quầy mới không thuộc khu vực của nhân viên/quản lý.' };
                }
                const status = (body.status as 'SCHEDULED' | 'CANCELLED' | undefined) ?? old.status;
                if (status === 'SCHEDULED') {
                    if (!old.user.isActive || !isSalesStaff(old.user)) return { status: 409, error: 'Nhân viên không còn thuộc nhóm bán hàng đang hoạt động.' };
                    const availability = await tx.staffAvailability.findUnique({ where: { userId_businessDate_shift: {
                        userId: old.userId, businessDate: old.businessDate, shift: old.shift } } });
                    if (!availability?.available) return { status: 409, error: 'Nhân viên không đăng ký rảnh tại ca này.' };
                    const occupied = await tx.shiftAssignment.count({ where: { branchId: targetId, businessDate: old.businessDate, shift: old.shift, status: 'SCHEDULED', id: { not: old.id } } });
                    if (occupied >= MAX_COUNTER_STAFF) return { status: 409, error: 'Quầy đã đủ 3 nhân viên trong ca này.' };
                }
                const changed = await tx.shiftAssignment.updateMany({ where: { id: old.id, version: old.version },
                    data: { branchId: targetId, status, version: { increment: 1 }, assignedById: actor.id } });
                if (changed.count !== 1) return { status: 409, error: 'Lịch đã thay đổi. Tải lại trước khi sửa.' };
                await tx.scheduleChangeLog.create({ data: { assignmentId: old.id, actorId: actor.id,
                    action: status === 'CANCELLED' ? 'CANCELLED' : old.status === 'CANCELLED' ? 'REACTIVATED' : 'UPDATED',
                    previousBranchId: old.branchId, nextBranchId: targetId } });
                const data = await tx.shiftAssignment.findUniqueOrThrow({ where: { id: old.id }, select: assignmentSelect });
                return { status: 200, data };
            }, { isolationLevel: 'Serializable' });
            if ('error' in result) return void res.status(result.status).json({ error: result.error });
            res.json({ data: result.data });
        } catch (error) { handleError(res, error); }
    });

    return router;
}
