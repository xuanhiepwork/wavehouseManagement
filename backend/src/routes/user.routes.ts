import { isPosition, positionScope } from '../services/workforce-policy';
import { Router } from 'express';
import { mountAdminAvatarRoutes } from './avatar.routes';
import type { Prisma, PrismaClient } from '../generated/prisma/client';
import { hashPassword } from '../services/password.service';
import {
    UUID_RE,
    readBody,
    onlyKeys,
    prismaErrorCode,
    readPage,
} from '../utils/admin-api';

type ManagedRole = 'STAFF' | 'BRANCH_MANAGER';

const userSelect = {
    id: true,
    email: true,
    displayName: true,
    role: true,
    branchId: true,
    areaId: true,
    workKind: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
} as const;

function validPassword(value: unknown): value is string {
    return typeof value === 'string' &&
        value.length >= 12 &&
        value.length <= 128;
}

function managedRole(value: unknown): value is ManagedRole {
    return value === 'STAFF' || value === 'BRANCH_MANAGER';
}

export function createUserRouter(
    prisma: PrismaClient,
    revokeUserSessions: (userId: string) => void
) {
    const router = Router();
    mountAdminAvatarRoutes(router, prisma);

    // GET /api/users?page=1&q=...&role=STAFF&branchId=...&isActive=true
    router.get('/', async (req, res) => {
        const page = readPage(req.query.page);

        if (page === null) {
            res.status(400).json({ error: 'Invalid page' });
            return;
        }

        const { q, role, branchId, isActive, position } = req.query;
        if (
            (q !== undefined && (typeof q !== 'string' || q.trim().length > 120)) ||
            (position !== undefined && (!isPosition(position) || role !== undefined)) ||
            (role !== undefined && role !== 'ADMIN' && !managedRole(role)) ||
            (branchId !== undefined && (typeof branchId !== 'string' || !UUID_RE.test(branchId))) ||
            (isActive !== undefined && isActive !== 'true' && isActive !== 'false')
        ) {
            res.status(400).json({ error: 'Invalid user filters' });
            return;
        }

        const where: Prisma.UserWhereInput = {};
        if (typeof q === 'string' && q.trim()) {
            where.OR = [
                { email: { contains: q.trim(), mode: 'insensitive' } },
                { displayName: { contains: q.trim(), mode: 'insensitive' } },
            ];
        }
        if (role === 'ADMIN' || role === 'STAFF' || role === 'BRANCH_MANAGER') where.role = role;
        if (isPosition(position)) {
            const profile = positionScope(position);
            where.role = profile.role;
            if (position !== 'ADMIN') where.workKind = profile.workKind;
            if (profile.scope === 'area') where.areaId = { not: null };
            if (profile.scope === 'branch') { where.branchId = { not: null }; where.areaId = null; }
            if (position === 'GENERAL_MANAGER') { where.areaId = null; where.branchId = null; }
        }
        if (typeof branchId === 'string') where.branchId = branchId;
        if (isActive !== undefined) where.isActive = isActive === 'true';

        try {
            const [total, items] = await Promise.all([
                prisma.user.count({ where }),
                prisma.user.findMany({
                    where,
                    select: userSelect,
                    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                    skip: (page - 1) * 50,
                    take: 50,
                }),
            ]);

            res.json({ items, page, total });
        } catch {
            res.status(503).json({ error: 'Database unavailable' });
        }
    });

    // GET /api/users/:id
    router.get('/:id', async (req, res) => {
        const id = req.params.id;

        if (typeof id !== 'string' || !UUID_RE.test(id)) {
            res.status(400).json({ error: 'Invalid user ID' });
            return;
        }

        try {
            const user = await prisma.user.findUnique({
                where: { id },
                select: userSelect,
            });

            if (!user) {
                res.status(404).json({ error: 'User not found' });
                return;
            }

            res.json({ data: user });
        } catch {
            res.status(503).json({ error: 'Database unavailable' });
        }
    });

    // Explicit six-position creation. The app mounts this router behind requireAdmin.
    router.post('/positions', async (req, res) => {
        if (res.locals.authUser?.role !== 'ADMIN') return void res.status(403).json({ error: 'Yêu cầu quyền quản trị viên.' });
        const body = readBody(req.body);
        if (!body || !onlyKeys(body, ['email','displayName','password','position','areaId','branchId','confirmAdmin']) || !isPosition(body.position))
            return void res.status(400).json({ error: 'Vai trò không hợp lệ.' });
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
        const password = body.password;
        const profile = positionScope(body.position);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !displayName || displayName.length > 120 || !validPassword(password))
            return void res.status(400).json({ error: 'Email, tên hoặc mật khẩu không hợp lệ.' });
        if (body.position === 'ADMIN' && body.confirmAdmin !== true) return void res.status(400).json({ error: 'Cần xác nhận cấp quyền quản trị viên.' });
        const areaId = profile.scope === 'area' ? body.areaId : null;
        const branchId = profile.scope === 'branch' ? body.branchId : null;
        if ((profile.scope === 'area' && (typeof areaId !== 'string' || !UUID_RE.test(areaId))) ||
            (profile.scope === 'branch' && (typeof branchId !== 'string' || !UUID_RE.test(branchId))) ||
            (profile.scope !== 'area' && body.areaId != null) || (profile.scope !== 'branch' && body.branchId != null))
            return void res.status(400).json({ error: 'Phạm vi phân công không hợp lệ.' });
        try {
            const passwordHash = await hashPassword(password);
            const user = await prisma.$transaction(async tx => {
                if (typeof areaId === 'string' && !(await tx.area.findFirst({ where: { id: areaId, isActive: true } }))) return null;
                if (typeof branchId === 'string' && !(await tx.branch.findFirst({ where: { id: branchId, isActive: true, siteKind: 'STORE', area: { isActive: true } } }))) return null;
                return tx.user.create({ data: { email, displayName, passwordHash, role: profile.role, workKind: profile.workKind,
                    areaId: typeof areaId === 'string' ? areaId : null, branchId: typeof branchId === 'string' ? branchId : null }, select: userSelect });
            }, { isolationLevel: 'Serializable' });
            if (!user) return void res.status(409).json({ error: 'Khu vực hoặc cửa hàng không hoạt động.' });
            res.status(201).json({ data: user });
        } catch (error) {
            if (prismaErrorCode(error) === 'P2002') return void res.status(409).json({ error: 'Email đã tồn tại.' });
            res.status(503).json({ error: 'Không thể tạo tài khoản.' });
        }
    });

    // POST /api/users
    router.post('/', async (req, res) => {
        const body = readBody(req.body);

        if (
            !body ||
            !onlyKeys(body, [
                'email',
                'displayName',
                'password',
                'role',
                'branchId',
            ])
        ) {
            res.status(400).json({ error: 'Invalid request' });
            return;
        }

        const email = typeof body.email === 'string'
            ? body.email.trim().toLowerCase()
            : '';

        const displayName = typeof body.displayName === 'string'
            ? body.displayName.trim()
            : '';

        const password = body.password;
        const role = body.role;
        const branchId = body.branchId;

        if (
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !displayName ||
            displayName.length > 120 ||
            !validPassword(password) ||
            !managedRole(role) ||
            typeof branchId !== 'string' ||
            !UUID_RE.test(branchId)
        ) {
            res.status(400).json({ error: 'Invalid user data' });
            return;
        }

        try {
            const branch = await prisma.branch.findUnique({
                where: { id: branchId },
                select: { isActive: true },
            });

            if (!branch || !branch.isActive) {
                res.status(409).json({
                    error: 'Branch does not exist or is inactive',
                });
                return;
            }

            const passwordHash = await hashPassword(password);

            const user = await prisma.user.create({
                data: {
                    email,
                    displayName,
                    passwordHash,
                    role,
                    branchId,
                },
                select: userSelect,
            });

            res.status(201).json({ data: user });
        } catch (error) {
            if (prismaErrorCode(error) === 'P2002') {
                res.status(409).json({ error: 'Email already exists' });
                return;
            }

            res.status(503).json({ error: 'Unable to create user' });
        }
    });

    // PATCH /api/users/:id
    router.patch('/:id', async (req, res) => {
        const actor = res.locals.authUser;
        if (actor?.role !== 'ADMIN' || typeof actor.id !== 'string' || !UUID_RE.test(actor.id)) {
            return void res.status(403).json({ error: 'Forbidden' });
        }
        const id = req.params.id;
        const body = readBody(req.body);

        if (
            typeof id !== 'string' ||
            !UUID_RE.test(id) ||
            !body ||
            !onlyKeys(body, [
                'displayName',
                'role',
                'branchId',
                'isActive',
            ])
        ) {
            res.status(400).json({ error: 'Invalid request' });
            return;
        }

        const data: {
            displayName?: string;
            role?: ManagedRole;
            branchId?: string;
            isActive?: boolean;
        } = {};

        if (body.displayName !== undefined) {
            if (typeof body.displayName !== 'string') {
                res.status(400).json({ error: 'Invalid display name' });
                return;
            }

            const name = body.displayName.trim();

            if (!name || name.length > 120 || /[\u0000-\u001f\u007f-\u009f]/.test(name)) {
                res.status(400).json({ error: 'Invalid display name' });
                return;
            }

            data.displayName = name;
        }

        if (body.role !== undefined) {
            if (!managedRole(body.role)) {
                res.status(400).json({ error: 'Invalid role' });
                return;
            }

            data.role = body.role;
        }

        if (body.isActive !== undefined) {
            if (typeof body.isActive !== 'boolean') {
                res.status(400).json({ error: 'Invalid status' });
                return;
            }

            data.isActive = body.isActive;
        }

        const branchId = body.branchId;

        if (branchId !== undefined) {
            if (
                typeof branchId !== 'string' ||
                !UUID_RE.test(branchId)
            ) {
                res.status(400).json({ error: 'Invalid branch ID' });
                return;
            }

            data.branchId = branchId;
        }

        if (Object.keys(data).length === 0) {
            res.status(400).json({ error: 'No changes provided' });
            return;
        }

        try {
            if (data.branchId) {
                const branch = await prisma.branch.findUnique({
                    where: { id: data.branchId },
                    select: { isActive: true },
                });

                if (!branch || !branch.isActive) {
                    res.status(409).json({
                        error: 'Branch does not exist or is inactive',
                    });
                    return;
                }
            }

            // Other administrators may be renamed, but only in a name-only request.
            const nameOnly = Object.keys(data).length === 1 && data.displayName !== undefined;
            const renameOtherAdmin = nameOnly && id.toLowerCase() !== actor.id.toLowerCase();
            const result = await prisma.user.updateMany({
                where: {
                    id,
                    role: { in: renameOtherAdmin ? ['STAFF', 'BRANCH_MANAGER', 'ADMIN'] : ['STAFF', 'BRANCH_MANAGER'] },
                    ...(data.role !== undefined || data.branchId !== undefined ? { workKind: 'SALES', areaId: null } : {}),
                },
                data,
            });

            if (result.count === 0) {
                res.status(404).json({
                    error: 'Managed user not found',
                });
                return;
            }
            revokeUserSessions(id);

            const user = await prisma.user.findUnique({
                where: { id },
                select: userSelect,
            });

            res.json({ data: user });
        } catch {
            res.status(503).json({ error: 'Unable to update user' });
        }
    });

    // POST /api/users/:id/reset-password
    router.post('/:id/reset-password', async (req, res) => {
        const id = req.params.id;
        const body = readBody(req.body);

        if (
            typeof id !== 'string' ||
            !UUID_RE.test(id) ||
            !body ||
            !onlyKeys(body, ['password']) ||
            !validPassword(body.password)
        ) {
            res.status(400).json({ error: 'Invalid request' });
            return;
        }

        try {
            const passwordHash = await hashPassword(body.password);

            const result = await prisma.user.updateMany({
                where: {
                    id,
                    role: { in: ['STAFF', 'BRANCH_MANAGER'] },
                },
                data: { passwordHash },
            });

            if (result.count === 0) {
                res.status(404).json({
                    error: 'Managed user not found',
                });
                return;
            }
            revokeUserSessions(id);

            res.status(204).end();
        } catch {
            res.status(503).json({
                error: 'Unable to reset password',
            });
        }
    });

    return router;
}
