import { isGeneralManager, isStoreStaff, generalManagerRouteAllowed } from '../services/workforce-policy';

import type { RequestHandler } from 'express';
import type { PrismaClient } from '../generated/prisma/client';

type Session = {
    userId: string;
    expiresAt: number;
};

export function createAuthGuards(
    prisma: PrismaClient,
    sessions: Map<string, Session>
) {
    const requireAuth: RequestHandler = async (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');

        const authorization = req.get('authorization') ?? '';
        const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1];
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
                    role: true,
                    branchId: true,
                    areaId: true,
                    workKind: true,
                    isActive: true,
                    branch: { select: { isActive: true } },
                    area: { select: { isActive: true } },
                },
            });

            // Area-based users are first-class accounts. Branch scope remains
            // available only as legacy compatibility for routes not yet migrated.
            const usable = !!user && (isGeneralManager(user) || (isStoreStaff(user) && !!user.branch?.isActive) || user.role === 'ADMIN' ||
                (user?.role === 'BRANCH_MANAGER' && (
                    (!!user.areaId && !!user.area?.isActive) || (!!user.branchId && !!user.branch?.isActive)
                )) ||
                (user?.role === 'STAFF' && (
                    (user.workKind === 'SALES' && !!user.areaId && !!user.area?.isActive) ||
                    user.workKind === 'KITCHEN_DELIVERY' ||
                    (!!user.branchId && !!user.branch?.isActive)
                )));
            if (!user || !user.isActive || !usable || (user.workKind === 'GENERAL_MANAGER' && !isGeneralManager(user)) || (user.workKind === 'STORE' && (!isStoreStaff(user) || !user.branch?.isActive))) {
                sessions.delete(token);
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            if (isGeneralManager(user) && !generalManagerRouteAllowed(req.method, req.originalUrl)) {
                res.status(403).json({ error: 'Chức năng chưa được cấp quyền cho quản lý tổng.' });
                return;
            }
            res.locals.authUser = {
                id: user.id,
                role: user.role,
                branchId: user.branch?.isActive ? user.branchId : null,
                areaId: user.areaId,
                workKind: user.workKind,
            };

            next();
        } catch {
            res.status(503).json({
                error: 'Authentication temporarily unavailable',
            });
        }
    };

    const requireAdminForMutations: RequestHandler = (req, res, next) => {
        if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            next();
            return;
        }

        if (res.locals.authUser?.role !== 'ADMIN') {
            res.status(403).json({ error: 'Forbidden' });
            return;
        }

        next();
    };

    const requireAdmin: RequestHandler = (_req, res, next) => {
        if (res.locals.authUser?.role !== 'ADMIN') {
            res.status(403).json({ error: 'Forbidden' });
            return;
        }

        next();
    };
    // Only mount on audited read-only management routers. The route allowlist
    // above still applies; it blocks GM from calendar writes and AI evidence.
    const requireAdminOrChainRead: RequestHandler = (req, res, next) => {
        const actor = res.locals.authUser;
        if (actor?.role === 'ADMIN' || (actor && isGeneralManager(actor) && ['GET','HEAD'].includes(req.method) && generalManagerRouteAllowed(req.method, req.originalUrl))) return next();
        res.status(403).json({ error: 'Không có quyền thực hiện thao tác.' });
    };
    return { requireAuth, requireAdminForMutations, requireAdmin, requireAdminOrChainRead };
}
