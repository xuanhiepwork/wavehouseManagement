import { isChainManager, isSalesStaff, isStoreStaff, positionOf } from '../services/workforce-policy';
import { Router, type Response } from 'express';
import type { Prisma, PrismaClient, WorkShift } from '../generated/prisma/client';
import { addDays, registrationWeek, validateWeeklySlots } from '../services/weekly-schedule-policy';
import { canStaffSite, isFutureSlot, isOperationsStaff, readWeek, siteCapacity, validCoverage } from '../services/schedule-publication-policy';
import { registerScheduleAudit } from './schedule-audit.routes';
import { registerScheduleAmendments } from './schedule-amendment.routes';
import { registerOperationsRoutes } from './operations-schedule.routes';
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
    if (code === 'P2002' || code === 'P2003' || code === 'P2034') return void res.status(409).json({ error: 'Lịch vừa thay đổi hoặc đã có phân công. Tải lại trước khi thử lại.' });
    res.status(503).json({ error: 'Không thể xử lý lịch làm việc.' });
}
async function actorOf(prisma: PrismaClient | Prisma.TransactionClient, res: Response) {
    const id = actorId(res);
    if (!id) return null;
    return prisma.user.findUnique({ where: { id }, select: { id: true, role: true, areaId: true, branchId: true, workKind: true, isActive: true } });
}
const assignmentSelect = {
    id: true, businessDate: true, shift: true, status: true, version: true, branchId: true, userId: true,
    user: { select: { id: true, displayName: true, areaId: true } },
    branch: { select: { id: true, code: true, name: true, areaId: true, siteKind: true } },
} as const;

export function createSchedulingRouter(prisma: PrismaClient) {
    const router = Router();

    registerOperationsRoutes(router, prisma);
    registerScheduleAmendments(router, prisma);
    registerScheduleAudit(router, prisma);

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
            if (!actor?.isActive || !(isSalesStaff(actor) || isOperationsStaff(actor))) {
                return void res.status(403).json({ error: 'Chỉ nhân viên có hồ sơ công việc hợp lệ được đăng ký tại đây.' });
            }
            const result = await prisma.$transaction(async tx => {
                const current = await tx.user.findUnique({ where: { id: actor.id }, select: { role: true, areaId: true, branchId: true, workKind: true, isActive: true } });
                if (!current?.isActive || !(isSalesStaff(current) || isOperationsStaff(current)) || current.areaId !== actor.areaId || current.branchId !== actor.branchId || current.workKind !== actor.workKind) return { forbidden: true };
                // Recheck the window after obtaining the transaction, not only at request entry.
                if (!validateWeeklySlots(body.weekStart, body.slots)) return { issue: 'Đã đóng thời gian đăng ký.' };
                const assignments = await tx.shiftAssignment.findMany({ where: { userId: actor.id, businessDate: { gte: from, lte: to }, status: { in: ['DRAFT','SCHEDULED'] } }, select: { businessDate: true, shift: true } });
                const operations = await tx.operationShift.findMany({ where: { userId: actor.id, businessDate: { gte: from, lte: to }, status: { in: ['DRAFT','SCHEDULED'] } }, select: { businessDate: true, shift: true } });
                const selected = new Set(slots.map(slot => `${slot.businessDate}:${slot.shift}`));
                if ([...assignments, ...operations].some(item => !selected.has(`${item.businessDate.toISOString().slice(0, 10)}:${item.shift}`))) return { issue: 'Không thể bỏ đăng ký ca đã được phân công.' };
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
                ...(actor.role === 'STAFF' ? { userId: actor.id } : { user: { role: 'STAFF', OR: [{ workKind: 'SALES', ...(areaId ? { areaId } : { areaId: { not: null } }) }, { workKind: 'STORE', ...(areaId ? { branch: { areaId } } : {}) }] } }),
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
            if (isOperationsStaff(actor)) return void res.json({ items: [] });
            const where: Prisma.ShiftAssignmentWhereInput = { businessDate: { gte: span.from, lte: span.to },
                ...(actor.role === 'STAFF' ? (actor.workKind === 'SALES' && actor.areaId ? { branch: { areaId: actor.areaId }, status: 'SCHEDULED' } : (actor.workKind === 'SALES' || isStoreStaff(actor)) && actor.branchId ? { branchId: actor.branchId, status: 'SCHEDULED' } : { userId: actor.id, status: 'SCHEDULED' }) : areaId ? { branch: { areaId } } : {}) };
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
            if (!actor?.isActive || (!isChainManager(actor) && positionOf(actor) !== 'AREA_MANAGER')) return void res.status(403).json({ error: 'Yêu cầu quyền quản lý.' });
            const data = await prisma.$transaction(async tx => {
                const current = await actorOf(tx, res);
                if (!current?.isActive || (!isChainManager(current) && positionOf(current) !== 'AREA_MANAGER')) return { issue: 'Quyền quản lý đã thay đổi.' };
                if (!isFutureSlot(date)) return { issue: 'Chỉ lập lịch nháp cho ngày trong tương lai.' };
                const [staff, branch, availability] = await Promise.all([
                    tx.user.findUnique({ where: { id: body.userId as string }, select: { id: true, role: true, workKind: true, isActive: true, areaId: true, branchId: true } }),
                    tx.branch.findUnique({ where: { id: body.branchId as string }, select: { id: true, isActive: true, areaId: true, siteKind: true, area: { select: { isActive: true } } } }),
                    tx.staffAvailability.findUnique({ where: { userId_businessDate_shift: {
                        userId: body.userId as string, businessDate: date, shift: body.shift as WorkShift } } }),
                ]);
                if (!staff?.isActive || !branch?.isActive || !branch.area?.isActive || !canStaffSite(staff, branch)) {
                    return { issue: 'Nhân viên và quầy phải hoạt động và thuộc cùng một khu vực.' };
                }
                if (!isChainManager(current) && current.areaId !== branch.areaId) {
                    return { issue: 'Quản lý không có quyền phân công ngoài khu vực.' };
                }
                if (!availability?.available) return { issue: 'Nhân viên chưa xác nhận rảnh tại ca này.' };
                const existing = await tx.shiftAssignment.findUnique({ where: { userId_businessDate_shift: {
                    userId: staff.id, businessDate: date, shift: body.shift as WorkShift } } });
                if (existing) return { issue: 'Nhân viên đã có phân công trong ca. Dùng chức năng sửa lịch.' };
                const plan = await tx.scheduleSlot.findUnique({ where: { branchId_businessDate_shift: { branchId: branch.id, businessDate: date, shift: body.shift as WorkShift } } });
                if (plan?.status !== 'DRAFT') return { issue: 'Cần mở ca nháp trước khi phân công.' };
                const operation = await tx.operationShift.findUnique({ where: { userId_businessDate_shift: { userId: staff.id, businessDate: date, shift: body.shift as WorkShift } } });
                if (operation && operation.status !== 'CANCELLED') return { issue: 'Nhân viên đã có ca vận hành.' };
                const occupied = await tx.shiftAssignment.count({ where: { branchId: branch.id, businessDate: date, shift: body.shift as WorkShift, status: { in: ['DRAFT','SCHEDULED'] } } });
                const capacity = siteCapacity(branch.siteKind);
                if (capacity !== null && occupied >= capacity) return { issue: 'Quầy đã đủ 3 nhân viên trong ca này.' };
                const created = await tx.shiftAssignment.create({ data: {
                    userId: staff.id, branchId: branch.id, businessDate: date, shift: body.shift as WorkShift,
                    assignedById: current.id, status: 'DRAFT',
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
            (body.status !== undefined && body.status !== 'DRAFT' && body.status !== 'CANCELLED') ||
            (body.branchId === undefined && body.status === undefined)) {
            return void res.status(400).json({ error: 'Dữ liệu sửa lịch không hợp lệ.' });
        }
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive || (!isChainManager(actor) && positionOf(actor) !== 'AREA_MANAGER')) return void res.status(403).json({ error: 'Yêu cầu quyền quản lý.' });
            const result = await prisma.$transaction(async tx => {
                const current = await actorOf(tx, res);
                if (!current?.isActive || (!isChainManager(current) && positionOf(current) !== 'AREA_MANAGER')) return { status: 403, error: 'Quyền quản lý đã thay đổi.' };
                const old = await tx.shiftAssignment.findUnique({ where: { id: req.params.id },
                    include: { branch: { select: { areaId: true } }, user: { select: { areaId: true, branchId: true, isActive: true, role: true, workKind: true } } } });
                if (!old) return { status: 404, error: 'Không tìm thấy phân ca.' };
                if (old.version !== body.expectedVersion) return { status: 409, error: 'Lịch đã thay đổi. Tải lại trước khi sửa.' };
                if (!isChainManager(current) && current.areaId !== old.branch.areaId) return { status: 403, error: 'Ngoài khu vực được quản lý.' };
                if (old.status === 'SCHEDULED' || !isFutureSlot(old.businessDate)) return { status: 409, error: 'Lịch chính thức hoặc ngày đã qua không được sửa bằng luồng lịch nháp.' };
                const targetId = (body.branchId as string | undefined) ?? old.branchId;
                const branch = await tx.branch.findUnique({ where: { id: targetId }, select: { id: true, areaId: true, isActive: true, siteKind: true, area: { select: { isActive: true } } } });
                if (!branch || (!isChainManager(current) && branch.areaId !== current.areaId)) {
                    return { status: 409, error: 'Quầy mới không thuộc khu vực của nhân viên/quản lý.' };
                }
                const status = (body.status as 'DRAFT' | 'CANCELLED' | undefined) ?? old.status;
                if (status === 'CANCELLED' && targetId !== old.branchId) return { status: 409, error: 'Không chuyển điểm bán khi hủy ca.' };
                if (status === 'DRAFT') {
                    if (!branch.isActive || !branch.area?.isActive || !canStaffSite(old.user, branch)) return { status: 409, error: 'Điểm bán hoặc phạm vi nhân viên không hợp lệ.' };
                    if (!old.user.isActive || !isSalesStaff(old.user)) return { status: 409, error: 'Nhân viên không còn thuộc nhóm bán hàng đang hoạt động.' };
                    const availability = await tx.staffAvailability.findUnique({ where: { userId_businessDate_shift: {
                        userId: old.userId, businessDate: old.businessDate, shift: old.shift } } });
                    if (!availability?.available) return { status: 409, error: 'Nhân viên không đăng ký rảnh tại ca này.' };
                    const plan = await tx.scheduleSlot.findUnique({ where: { branchId_businessDate_shift: { branchId: targetId, businessDate: old.businessDate, shift: old.shift } } });
                    if (plan?.status !== 'DRAFT') return { status: 409, error: 'Ca đích chưa được mở ở trạng thái nháp.' };
                    const operation = await tx.operationShift.findUnique({ where: { userId_businessDate_shift: { userId: old.userId, businessDate: old.businessDate, shift: old.shift } } });
                    if (operation && operation.status !== 'CANCELLED') return { status: 409, error: 'Nhân viên đã có ca vận hành.' };
                    const occupied = await tx.shiftAssignment.count({ where: { branchId: targetId, businessDate: old.businessDate, shift: old.shift, status: { in: ['DRAFT','SCHEDULED'] }, id: { not: old.id } } });
                    const capacity = siteCapacity(branch.siteKind);
                    if (capacity !== null && occupied >= capacity) return { status: 409, error: 'Quầy đã đủ 3 nhân viên trong ca này.' };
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

    // Explicit openings: no assumption that every location operates all 21 weekly slots.
    router.get('/plans', async (req, res) => {
        const week = readWeek(req.query.weekStart);
        const areaId = req.query.areaId;
        if (!week || !isUuid(areaId)) return void res.status(400).json({ error: 'Tuần hoặc khu vực không hợp lệ.' });
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive || (!isChainManager(actor) && (positionOf(actor) !== 'AREA_MANAGER' || actor.areaId !== areaId))) return void res.status(403).json({ error: 'Ngoài phạm vi quản lý.' });
            const items = await prisma.scheduleSlot.findMany({ where: { branch: { areaId }, businessDate: { gte: week.from, lte: week.to } }, include: { branch: { select: { id: true, name: true, siteKind: true } } }, orderBy: [{ businessDate: 'asc' }, { shift: 'asc' }] });
            res.json({ items });
        } catch (error) { handleError(res, error); }
    });
    router.post('/plans', async (req, res) => {
        const body = readBody(req.body);
        const date = body && businessDate(body.businessDate);
        if (!body || !onlyKeys(body, ['branchId','businessDate','shift','open']) || !date || !isUuid(body.branchId) || !validShift(body.shift) || typeof body.open !== 'boolean') return void res.status(400).json({ error: 'Ca hoạt động không hợp lệ.' });
        try {
            const result = await prisma.$transaction(async tx => {
                const actor = await actorOf(tx, res);
                if (!actor?.isActive || (!isChainManager(actor) && positionOf(actor) !== 'AREA_MANAGER')) return { status: 403, error: 'Yêu cầu quyền quản lý.' };
                const branch = await tx.branch.findUnique({ where: { id: body.branchId as string }, include: { area: true } });
                if (!branch?.areaId || (!isChainManager(actor) && actor.areaId !== branch.areaId)) return { status: 403, error: 'Ngoài khu vực phụ trách.' };
                if (!isFutureSlot(date) || !branch.isActive || !branch.area?.isActive || !['COUNTER','STORE'].includes(branch.siteKind)) return { status: 409, error: 'Chỉ mở ca tương lai tại điểm bán đã phân loại và đang hoạt động.' };
                const key = { branchId: branch.id, businessDate: date, shift: body.shift as WorkShift };
                const old = await tx.scheduleSlot.findUnique({ where: { branchId_businessDate_shift: key } });
                if (old?.status === 'PUBLISHED') return { status: 409, error: 'Ca đã công bố; không thể đóng hoặc mở lại bằng lịch nháp.' };
                const occupied = await tx.shiftAssignment.count({ where: { ...key, status: { in: ['DRAFT','SCHEDULED'] } } });
                if (!body.open && occupied) return { status: 409, error: 'Cần hủy các phân công nháp trước khi đóng ca.' };
                if (body.open && !old && occupied) return { status: 409, error: 'Ca có phân công cũ; không tự chuyển sang lịch nháp.' };
                const status = body.open ? 'DRAFT' : 'CANCELLED';
                const data = await tx.scheduleSlot.upsert({ where: { branchId_businessDate_shift: key }, create: { ...key, status }, update: { status } });
                return { status: 200, data };
            }, { isolationLevel: 'Serializable' });
            if ('error' in result) return void res.status(result.status).json({ error: result.error });
            res.json({ data: result.data });
        } catch (error) { handleError(res, error); }
    });
    router.post('/publish', async (req, res) => {
        const body = readBody(req.body);
        const week = body && readWeek(body.weekStart);
        if (!body || !week || !onlyKeys(body, ['areaId','weekStart']) || !isUuid(body.areaId)) return void res.status(400).json({ error: 'Tuần hoặc khu vực không hợp lệ.' });
        const areaId = body.areaId;
        try {
            const result = await prisma.$transaction(async tx => {
                const actor = await actorOf(tx, res);
                if (!actor?.isActive || (!isChainManager(actor) && (positionOf(actor) !== 'AREA_MANAGER' || actor.areaId !== areaId))) return { status: 403, error: 'Ngoài phạm vi quản lý.' };
                const plans = await tx.scheduleSlot.findMany({ where: { branch: { areaId }, status: 'DRAFT', businessDate: { gte: week.from, lte: week.to } }, include: { branch: { include: { area: true } } } });
                if (!plans.length) return { status: 409, error: 'Không có ca nháp cần công bố.' };
                // Read and validate the entire set before making any change.
                const assignments = await tx.shiftAssignment.findMany({ where: { branch: { areaId }, businessDate: { gte: week.from, lte: week.to }, status: 'DRAFT' }, include: { user: { select: { role: true, workKind: true, areaId: true, branchId: true, isActive: true } } } });
                const availability = await tx.staffAvailability.findMany({ where: { userId: { in: [...new Set(assignments.map(a => a.userId))] }, businessDate: { gte: week.from, lte: week.to }, available: true } });
                const operations = await tx.operationShift.findMany({ where: { userId: { in: [...new Set(assignments.map(a => a.userId))] }, businessDate: { gte: week.from, lte: week.to }, status: { in: ['DRAFT','SCHEDULED'] } } });
                const key = (a: { businessDate: Date; shift: string }, id: string) => `${id}:${a.businessDate.toISOString()}:${a.shift}`;
                const planKeys = new Set(plans.map(p => key(p, p.branchId)));
                const available = new Set(availability.map(a => key(a, a.userId)));
                const operationKeys = new Set(operations.map(a => key(a, a.userId)));
                if (assignments.some(a => !planKeys.has(key(a, a.branchId)))) return { status: 409, error: 'Có phân công nháp không thuộc ca hoạt động; cần xử lý trước.' };
                for (const p of plans) {
                    const staff = assignments.filter(a => key(a, a.branchId) === key(p, p.branchId));
                    if (!p.branch.isActive || !p.branch.area?.isActive || !isFutureSlot(p.businessDate) || !validCoverage(p.branch.siteKind, staff.length)) return { status: 409, error: `Ca ${p.branch.name} ${p.businessDate.toISOString().slice(0,10)} ${({MORNING:'ca sáng',AFTERNOON:'ca chiều',EVENING:'ca tối'})[p.shift]} chưa đủ điều kiện công bố.` };
                    if (staff.some(a => !a.user.isActive || !canStaffSite(a.user, p.branch) || !available.has(key(a, a.userId)) || operationKeys.has(key(a, a.userId)))) return { status: 409, error: 'Có nhân viên không còn hợp lệ, không rảnh hoặc trùng ca vận hành.' };
                }
                await tx.shiftAssignment.updateMany({ where: { id: { in: assignments.map(a => a.id) }, status: 'DRAFT' }, data: { status: 'SCHEDULED', version: { increment: 1 }, assignedById: actor.id } });
                await tx.scheduleChangeLog.createMany({ data: assignments.map(a => ({ assignmentId: a.id, actorId: actor.id, action: 'PUBLISHED', nextBranchId: a.branchId })) });
                await tx.scheduleSlot.updateMany({ where: { id: { in: plans.map(p => p.id) }, status: 'DRAFT' }, data: { status: 'PUBLISHED', publishedAt: new Date(), publishedById: actor.id } });
                return { status: 200, data: { slots: plans.length, assignments: assignments.length } };
            }, { isolationLevel: 'Serializable' });
            if ('error' in result) return void res.status(result.status).json({ error: result.error });
            res.json({ data: result.data });
        } catch (error) { handleError(res, error); }
    });

    return router;
}
