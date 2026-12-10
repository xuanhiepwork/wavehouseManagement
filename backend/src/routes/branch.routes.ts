import { Router } from 'express';
import { isSiteKind, type SiteKind } from '../services/schedule-publication-policy';
import { vietnamDate } from '../services/weekly-schedule-policy';
import type { PrismaClient } from '../generated/prisma/client';
import {
    UUID_RE,
    readBody,
    onlyKeys,
    prismaErrorCode,
    readPage,
} from '../utils/admin-api';

const branchSelect = {
    id: true,
    code: true,
    name: true,
    isActive: true,
    siteKind: true,
    createdAt: true,
    updatedAt: true,
} as const;

export function createBranchRouter(prisma: PrismaClient) {
    const router = Router();

    // GET /api/branches?page=1
    router.get('/', async (req, res) => {
        const page = readPage(req.query.page);

        if (page === null) {
            res.status(400).json({ error: 'Trang không hợp lệ.' });
            return;
        }

        try {
            const [total, items] = await Promise.all([
                prisma.branch.count(),
                prisma.branch.findMany({
                    select: branchSelect,
                    orderBy: { code: 'asc' },
                    skip: (page - 1) * 50,
                    take: 50,
                }),
            ]);

            res.json({ items, page, total });
        } catch {
            res.status(503).json({ error: 'Không thể truy cập dữ liệu.' });
        }
    });

    // GET /api/branches/:id
    router.get('/:id', async (req, res) => {
        const id = req.params.id;

        if (typeof id !== 'string' || !UUID_RE.test(id)) {
            res.status(400).json({ error: 'Mã điểm bán không hợp lệ.' });
            return;
        }

        try {
            const branch = await prisma.branch.findUnique({
                where: { id },
                select: branchSelect,
            });

            if (!branch) {
                res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
                return;
            }

            res.json({ data: branch });
        } catch {
            res.status(503).json({ error: 'Không thể truy cập dữ liệu.' });
        }
    });

    // POST /api/branches
    router.post('/', async (req, res) => {
        const body = readBody(req.body);

        if (!body || !onlyKeys(body, ['code', 'name', 'siteKind'])) {
            res.status(400).json({ error: 'Yêu cầu không hợp lệ.' });
            return;
        }

        const code = typeof body.code === 'string'
            ? body.code.trim().toUpperCase()
            : '';

        const name = typeof body.name === 'string'
            ? body.name.trim()
            : '';

        const siteKind = body.siteKind ?? 'UNCLASSIFIED';
        if (!isSiteKind(siteKind)) return void res.status(400).json({ error: 'Loại điểm bán không hợp lệ.' });
        if (
            !/^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(code) ||
            name.length < 1 ||
            name.length > 150
        ) {
            res.status(400).json({ error: 'Thông tin điểm bán không hợp lệ.' });
            return;
        }

        try {
            const branch = await prisma.branch.create({
                data: { code, name, siteKind },
                select: branchSelect,
            });

            res.status(201).json({ data: branch });
        } catch (error) {
            if (prismaErrorCode(error) === 'P2002') {
                res.status(409).json({ error: 'Mã điểm bán đã tồn tại.' });
                return;
            }

            res.status(503).json({ error: 'Không thể truy cập dữ liệu.' });
        }
    });

    // PATCH /api/branches/:id
    router.patch('/:id', async (req, res) => {
        const id = req.params.id;
        const body = readBody(req.body);

        if (
            typeof id !== 'string' ||
            !UUID_RE.test(id) ||
            !body ||
            !onlyKeys(body, ['name', 'isActive', 'siteKind'])
        ) {
            res.status(400).json({ error: 'Yêu cầu không hợp lệ.' });
            return;
        }

        const data: {
            name?: string;
            isActive?: boolean;
            siteKind?: SiteKind;
        } = {};

        if (body.name !== undefined) {
            if (typeof body.name !== 'string') {
                res.status(400).json({ error: 'Tên điểm bán không hợp lệ.' });
                return;
            }

            const name = body.name.trim();

            if (!name || name.length > 150) {
                res.status(400).json({ error: 'Tên điểm bán không hợp lệ.' });
                return;
            }

            data.name = name;
        }

        if (body.isActive !== undefined) {
            if (typeof body.isActive !== 'boolean') {
                res.status(400).json({ error: 'Trạng thái không hợp lệ.' });
                return;
            }

            data.isActive = body.isActive;
        }

        if (body.siteKind !== undefined) {
            if (!isSiteKind(body.siteKind)) return void res.status(400).json({ error: 'Loại điểm bán không hợp lệ.' });
            data.siteKind = body.siteKind;
        }
        if (Object.keys(data).length === 0) {
            res.status(400).json({ error: 'Không có nội dung thay đổi.' });
            return;
        }

        try {
            const result = await prisma.$transaction(async tx => {
                const old = await tx.branch.findUnique({ where: { id } });
                if (!old) return { error: 'Không tìm thấy điểm bán.', status: 404 };
                const typeChanged = data.siteKind !== undefined && data.siteKind !== old.siteKind;
                if (typeChanged || data.isActive === false) {
                    const upcoming = { gte: vietnamDate() };
                    const [planned, assigned, storeStaff] = await Promise.all([
                        tx.scheduleSlot.count({ where: { branchId: id, businessDate: upcoming, status: { in: ['DRAFT','PUBLISHED'] } } }),
                        tx.shiftAssignment.count({ where: { branchId: id, businessDate: upcoming, status: { in: ['DRAFT','SCHEDULED'] } } }),
                        tx.user.count({ where: { branchId: id, role: 'STAFF', workKind: 'STORE', isActive: true } }),
                    ]);
                    if (planned || assigned || (storeStaff && (data.isActive === false || data.siteKind !== 'STORE'))) return { error: 'Còn lịch hoạt động hoặc nhân viên cửa hàng đang phụ trách. Cần xử lý trước.', status: 409 };
                }
                return { data: await tx.branch.update({ where: { id }, data, select: branchSelect }) };
            }, { isolationLevel: 'Serializable' });
            if (result.status !== undefined) return void res.status(result.status).json({ error: result.error });
            res.json({ data: result.data });
        } catch (error) {
            if (prismaErrorCode(error) === 'P2034') return void res.status(409).json({ error: 'Điểm bán vừa thay đổi. Tải lại trước khi thử lại.' });
            if (prismaErrorCode(error) === 'P2025') {
                res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
                return;
            }

            res.status(503).json({ error: 'Không thể truy cập dữ liệu.' });
        }
    });

    return router;
}