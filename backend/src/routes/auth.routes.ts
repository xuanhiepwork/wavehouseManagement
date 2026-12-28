import { createAuthGuards } from '../middleware/auth.middleware';
import { hashPassword, verifyPassword } from '../services/password.service';
import { readBody, onlyKeys } from '../utils/admin-api';
import { isGeneralManager, isStoreStaff } from '../services/workforce-policy';
import { randomBytes } from 'node:crypto';
import { Router, type Request } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { createAuthService } from '../services/auth.service';
import { ownAvatarHandler } from './avatar.routes';

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

export function createAuthRouter(
    prisma: PrismaClient,
    sessions = new Map<string, {
        userId: string;
        expiresAt: number;
    }>()
) {
    const router = Router();
    const authService = createAuthService(prisma);

    const loginAttempts = new Map<string, {
        count: number;
        expiresAt: number;
    }>();

    function bearerToken(req: Request): string | null {
        const header = req.get('authorization') ?? '';
        const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header);
        return match?.[1] ?? null;
    }

    router.use((_req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        next();
    });

    // POST /api/auth/login
    router.post('/login', async (req, res) => {
        const email = req.body?.email;
        const password = req.body?.password;

        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            email.length === 0 ||
            email.length > 254 ||
            password.length === 0 ||
            password.length > 1024
        ) {
            res.status(400).json({ error: 'Invalid request' });
            return;
        }

        const key = req.ip ?? 'unknown';
        const now = Date.now();

        let attempt = loginAttempts.get(key);

        if (!attempt || attempt.expiresAt <= now) {
            attempt = {
                count: 0,
                expiresAt: now + LOGIN_WINDOW_MS,
            };
            loginAttempts.set(key, attempt);
        }

        if (attempt.count >= MAX_LOGIN_ATTEMPTS) {
            res.status(429).json({
                error: 'Too many login attempts',
            });
            return;
        }

        attempt.count++;

        try {
            const user = await authService.authenticate(email, password);

            if (!user) {
                res.status(401).json({
                    error: 'Invalid email or password',
                });
                return;
            }

            loginAttempts.delete(key);

            const token = randomBytes(32).toString('base64url');

            sessions.set(token, {
                userId: user.id,
                expiresAt: Date.now() + SESSION_DURATION_MS,
            });

            res.status(200).json({
                token,
                tokenType: 'Bearer',
                expiresIn: SESSION_DURATION_MS / 1000,
                user,
            });
        } catch {
            res.status(503).json({
                error: 'Authentication temporarily unavailable',
            });
        }
    });

    router.get('/me/avatar', createAuthGuards(prisma, sessions).requireAuth, ownAvatarHandler(prisma));

    // GET /api/auth/me
    router.get('/me', async (req, res) => {
        const token = bearerToken(req);
        const session = token ? sessions.get(token) : undefined;

        if (!token || !session) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        if (session.expiresAt <= Date.now()) {
            sessions.delete(token);
            res.status(401).json({ error: 'Session expired' });
            return;
        }

        try {
            const user = await prisma.user.findUnique({
                where: { id: session.userId },
                select: {
                    id: true,
                    email: true,
                    displayName: true,
                    role: true,
                    branchId: true,
                    isActive: true,
                    branch: { select: { isActive: true } },
                    areaId: true,
                    workKind: true,
                    area: { select: { isActive: true } },
                },
            });

            if (
                !user ||
                !user.isActive ||
                (user.workKind === 'GENERAL_MANAGER' && !isGeneralManager(user)) ||
                (user.workKind === 'STORE' && (!isStoreStaff(user) || !user.branch?.isActive)) ||
                (user.role === 'BRANCH_MANAGER' && !isGeneralManager(user) &&
                    !((user.areaId && user.area?.isActive) || (user.branchId && user.branch?.isActive))) ||
                (user.role === 'STAFF' && !(
                    (isStoreStaff(user) && user.branch?.isActive) ||
                (user.workKind === 'SALES' && user.areaId && user.area?.isActive) ||
                    user.workKind === 'KITCHEN_DELIVERY' ||
                    (user.branchId && user.branch?.isActive)
                ))
            ) {
                sessions.delete(token);
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            res.json({
                user: {
                    id: user.id,
                    email: user.email,
                    displayName: user.displayName,
                    role: user.role,
                    branchId: user.branch?.isActive ? user.branchId : null,
                    areaId: user.areaId,
                    workKind: user.workKind,
                },
            });
        } catch {
            res.status(503).json({
                error: 'Authentication temporarily unavailable',
            });
        }
    });

    // A user may change only their own password, using the existing password service.
    // Rate limit failed attempts per authenticated identity, not per browser token.
    const passwordAttempts = new Map<string, { count: number; expiresAt: number }>();
    router.post('/change-password', createAuthGuards(prisma, sessions).requireAuth, async (req, res) => {
        const body = readBody(req.body);
        if (!body || !onlyKeys(body, ['currentPassword', 'newPassword']) ||
            typeof body.currentPassword !== 'string' || body.currentPassword.length < 1 || body.currentPassword.length > 1024 ||
            typeof body.newPassword !== 'string' || body.newPassword.length < 12 || body.newPassword.length > 128 || body.newPassword === body.currentPassword) {
            return void res.status(400).json({ error: 'Mật khẩu mới phải khác mật khẩu hiện tại và dài từ 12 đến 128 ký tự.' });
        }
        const userId = (res.locals.authUser as { id: string }).id;
        const now = Date.now();
        for (const [id, entry] of passwordAttempts) if (entry.expiresAt <= now) passwordAttempts.delete(id);
        const attempt = passwordAttempts.get(userId) ?? { count: 0, expiresAt: now + LOGIN_WINDOW_MS };
        if (attempt.count >= 5) return void res.status(429).json({ error: 'Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.' });
        attempt.count++;
        passwordAttempts.set(userId, attempt);
        try {
            const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true, isActive: true } });
            if (!user?.isActive) return void res.status(403).json({ error: 'Tài khoản không còn hoạt động.' });
            if (!await verifyPassword(user.passwordHash, body.currentPassword)) return void res.status(400).json({ error: 'Mật khẩu hiện tại không đúng.' });
            const passwordHash = await hashPassword(body.newPassword);
            const token = bearerToken(req);
            if (!token || sessions.get(token)?.userId !== userId || (sessions.get(token)?.expiresAt ?? 0) <= Date.now()) return void res.status(401).json({ error: 'Unauthorized' });
            const changed = await prisma.user.updateMany({ where: { id: userId, isActive: true, passwordHash: user.passwordHash }, data: { passwordHash } });
            if (changed.count !== 1) return void res.status(409).json({ error: 'Tài khoản hoặc mật khẩu đã thay đổi. Hãy đăng nhập lại.' });
            for (const [key, session] of sessions) if (session.userId === userId) sessions.delete(key);
            passwordAttempts.delete(userId);
            res.status(204).end();
        } catch {
            res.status(503).json({ error: 'Không thể xác nhận thay đổi mật khẩu. Hãy đăng nhập lại để kiểm tra.' });
        }
    });

    // POST /api/auth/logout
    router.post('/logout', (req, res) => {
        const token = bearerToken(req);

        if (!token || !sessions.has(token)) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        sessions.delete(token);
        res.status(204).end();
    });

    return router;
}
