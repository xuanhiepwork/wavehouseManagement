import type { Router, Response } from 'express';
import type { Prisma, PrismaClient, WorkShift } from '../generated/prisma/client';
import { isChainManager } from '../services/workforce-policy';
import { isFutureSlot, isOperationsStaff, readTasks, readWeek } from '../services/schedule-publication-policy';
import { parseBusinessDate, WORK_SHIFTS } from '../services/weekly-schedule-policy';
import { onlyKeys, prismaErrorCode, readBody, UUID_RE } from '../utils/admin-api';

type Db = PrismaClient | Prisma.TransactionClient;
const uuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);
const shiftValid = (v: unknown): v is WorkShift => typeof v === 'string' && (WORK_SHIFTS as readonly string[]).includes(v);
async function actorOf(db: Db, res: Response) {
    const id = (res.locals.authUser as {id?: string} | undefined)?.id;
    return id ? db.user.findUnique({ where: { id }, select: { id: true, role: true, workKind: true, areaId: true, branchId: true, isActive: true } }) : null;
}
const publicSelect = { id: true, userId: true, businessDate: true, shift: true, tasks: true, status: true, version: true, user: { select: { id: true, displayName: true } } } as const;
function failure(res: Response, error: unknown) {
    const conflict = ['P2002','P2003','P2034'].includes(prismaErrorCode(error) ?? '');
    res.status(conflict ? 409 : 503).json({ error: conflict ? 'Lịch vừa thay đổi. Tải lại trước khi thử lại.' : 'Không thể xử lý lịch vận hành.' });
}
async function eligible(db: Db, userId: string, businessDate: Date, shift: WorkShift) {
    const [user, available, sale] = await Promise.all([
        db.user.findUnique({ where: { id: userId }, select: { role: true, workKind: true, isActive: true } }),
        db.staffAvailability.findUnique({ where: { userId_businessDate_shift: { userId, businessDate, shift } } }),
        db.shiftAssignment.findUnique({ where: { userId_businessDate_shift: { userId, businessDate, shift } } }),
    ]);
    return !!user?.isActive && isOperationsStaff(user) && !!available?.available && (!sale || sale.status === 'CANCELLED');
}
export function registerOperationsRoutes(router: Router, prisma: PrismaClient) {
    router.get('/operations/roster', async (req, res) => {
        const week = readWeek(req.query.weekStart);
        if (!week) return void res.status(400).json({ error: 'Tuần phải bắt đầu vào thứ 2.' });
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive || !isChainManager(actor)) return void res.status(403).json({ error: 'Chỉ quản lý tổng hoặc quản trị viên được lập lịch vận hành.' });
            const [staff, availability] = await Promise.all([
                prisma.user.findMany({ where: { role: 'STAFF', workKind: 'KITCHEN_DELIVERY', isActive: true }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } }),
                prisma.staffAvailability.findMany({ where: { user: { role: 'STAFF', workKind: 'KITCHEN_DELIVERY', isActive: true }, businessDate: { gte: week.from, lte: week.to }, available: true }, select: { userId: true, businessDate: true, shift: true } }),
            ]);
            res.json({ staff, availability });
        } catch (error) { failure(res, error); }
    });
    router.get('/operations/assignments', async (req, res) => {
        const from = parseBusinessDate(req.query.from), to = parseBusinessDate(req.query.to);
        if (!from || !to || to < from || +to - +from > 31 * 86400000) return void res.status(400).json({ error: 'Khoảng ngày không hợp lệ.' });
        try {
            const actor = await actorOf(prisma, res);
            if (!actor?.isActive || (!isChainManager(actor) && !isOperationsStaff(actor))) return void res.status(403).json({ error: 'Không có quyền xem lịch vận hành.' });
            const items = await prisma.operationShift.findMany({ where: { businessDate: { gte: from, lte: to }, ...(isOperationsStaff(actor) ? { userId: actor.id, status: 'SCHEDULED' } : {}) }, select: publicSelect, orderBy: [{ businessDate: 'asc' }, { shift: 'asc' }] });
            res.json({ items });
        } catch (error) { failure(res, error); }
    });
    router.post('/operations/assignments', async (req, res) => {
        const body = readBody(req.body);
        const date = parseBusinessDate(body?.businessDate), tasks = readTasks(body?.tasks);
        if (!body || !onlyKeys(body, ['userId','businessDate','shift','tasks']) || !date || !tasks || !uuid(body.userId) || !shiftValid(body.shift)) return void res.status(400).json({ error: 'Dữ liệu ca vận hành không hợp lệ.' });
        const key = { userId: body.userId, businessDate: date, shift: body.shift };
        try {
            const result = await prisma.$transaction(async tx => {
                const actor = await actorOf(tx, res);
                if (!actor?.isActive || !isChainManager(actor)) return { status: 403, error: 'Không có quyền lập lịch vận hành.' };
                if (!isFutureSlot(date) || !await eligible(tx, key.userId, date, key.shift)) return { status: 409, error: 'Nhân viên không rảnh, không hợp lệ hoặc đã có ca bán hàng.' };
                const old = await tx.operationShift.findUnique({ where: { userId_businessDate_shift: key } });
                if (old) return { status: 409, error: 'Đã có ca; sử dụng sửa hoặc khôi phục lịch nháp.' };
                const data = await tx.operationShift.create({ data: { ...key, tasks, assignedById: actor.id }, select: publicSelect });
                await tx.operationShiftChange.create({ data: { operationShiftId: data.id, actorId: actor.id, action: 'CREATED', previousTasks: [], nextTasks: tasks } });
                return { status: 201, data };
            }, { isolationLevel: 'Serializable' });
            if ('error' in result) return void res.status(result.status).json({ error: result.error });
            res.status(result.status).json({ data: result.data });
        } catch (error) { failure(res, error); }
    });
    router.patch('/operations/assignments/:id', async (req, res) => {
        const body = readBody(req.body);
        const tasks = body?.tasks === undefined ? null : readTasks(body.tasks);
        if (!uuid(req.params.id) || !body || !onlyKeys(body, ['expectedVersion','status','tasks']) || !Number.isSafeInteger(body.expectedVersion) || (body.expectedVersion as number) < 1 || (body.tasks !== undefined && !tasks) || (body.status !== undefined && body.status !== 'DRAFT' && body.status !== 'CANCELLED') || (body.tasks === undefined && body.status === undefined)) return void res.status(400).json({ error: 'Dữ liệu sửa lịch không hợp lệ.' });
        const id = req.params.id;
        try {
            const result = await prisma.$transaction(async tx => {
                const actor = await actorOf(tx, res);
                if (!actor?.isActive || !isChainManager(actor)) return { status: 403, error: 'Không có quyền lập lịch vận hành.' };
                const old = await tx.operationShift.findUnique({ where: { id } });
                if (!old) return { status: 404, error: 'Không tìm thấy ca.' };
                if (old.status === 'SCHEDULED' || !isFutureSlot(old.businessDate) || old.version !== body.expectedVersion) return { status: 409, error: 'Lịch đã công bố, đã đổi hoặc đã qua.' };
                const status = (body.status as string | undefined) ?? old.status;
                const nextTasks = tasks ?? old.tasks;
                if (status === 'DRAFT' && !await eligible(tx, old.userId, old.businessDate, old.shift)) return { status: 409, error: 'Nhân viên không còn đủ điều kiện.' };
                const changed = await tx.operationShift.updateMany({ where: { id, version: old.version }, data: { status, tasks: nextTasks, version: { increment: 1 }, assignedById: actor.id } });
                if (changed.count !== 1) return { status: 409, error: 'Lịch đã thay đổi.' };
                await tx.operationShiftChange.create({ data: { operationShiftId: id, actorId: actor.id, action: status === 'CANCELLED' ? 'CANCELLED' : old.status === 'CANCELLED' ? 'REACTIVATED' : 'UPDATED', previousTasks: old.tasks, nextTasks } });
                return { status: 200, data: await tx.operationShift.findUniqueOrThrow({ where: { id }, select: publicSelect }) };
            }, { isolationLevel: 'Serializable' });
            if ('error' in result) return void res.status(result.status).json({ error: result.error });
            res.json({ data: result.data });
        } catch (error) { failure(res, error); }
    });
    router.post('/operations/publish', async (req, res) => {
        const body = readBody(req.body);
        const week = readWeek(body?.weekStart);
        if (!body || !onlyKeys(body, ['weekStart']) || !week) return void res.status(400).json({ error: 'Tuần không hợp lệ.' });
        try {
            const result = await prisma.$transaction(async tx => {
                const actor = await actorOf(tx, res);
                if (!actor?.isActive || !isChainManager(actor)) return { status: 403, error: 'Không có quyền công bố lịch vận hành.' };
                const drafts = await tx.operationShift.findMany({ where: { status: 'DRAFT', businessDate: { gte: week.from, lte: week.to } } });
                if (!drafts.length) return { status: 409, error: 'Không có lịch nháp.' };
                for (const row of drafts) {
                    if (!isFutureSlot(row.businessDate) || !readTasks(row.tasks) || !await eligible(tx, row.userId, row.businessDate, row.shift)) return { status: 409, error: 'Có ca vận hành chưa đủ điều kiện.' };
                }
                await tx.operationShift.updateMany({ where: { id: { in: drafts.map(d => d.id) }, status: 'DRAFT' }, data: { status: 'SCHEDULED', version: { increment: 1 }, assignedById: actor.id } });
                await tx.operationShiftChange.createMany({ data: drafts.map(d => ({ operationShiftId: d.id, actorId: actor.id, action: 'PUBLISHED', previousTasks: d.tasks, nextTasks: d.tasks })) });
                return { status: 200, data: { assignments: drafts.length } };
            }, { isolationLevel: 'Serializable', timeout: 15000 });
            if ('error' in result) return void res.status(result.status).json({ error: result.error });
            res.json({ data: result.data });
        } catch (error) { failure(res, error); }
    });
}
