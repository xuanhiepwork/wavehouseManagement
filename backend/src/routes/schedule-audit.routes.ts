import type { Router, Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { isChainManager, positionOf } from '../services/workforce-policy';
import { UUID_RE } from '../utils/admin-api';

const limit = 100;
const eventSelect = { id: true, action: true, reason: true, amendmentId: true, createdAt: true,
    actor: { select: { displayName: true } } } as const;

/** Manager-only audit. Area scope is evaluated on the assignment, never on an ID supplied by the UI. */
export function registerScheduleAudit(router: Router, prisma: PrismaClient) {
    for (const operations of [false, true]) {
        const route = operations ? '/operations/assignments/:id/history' : '/assignments/:id/history';
        router.get(route, async (req, res: Response) => {
            const id = req.params.id;
            if (typeof id !== 'string' || !UUID_RE.test(id)) return void res.status(400).json({ error: 'Mã phân công không hợp lệ.' });
            try {
                const actorId = (res.locals.authUser as {id?: string} | undefined)?.id;
                const actor = actorId ? await prisma.user.findUnique({ where: { id: actorId }, select: {
                    role: true, workKind: true, areaId: true, branchId: true, isActive: true, area: { select: { isActive: true } },
                } }) : null;
                if (!actor?.isActive) return void res.status(403).json({ error: 'Không có quyền xem lịch sử.' });
                const chain = isChainManager(actor);
                if (!chain && (operations || positionOf(actor) !== 'AREA_MANAGER' || !actor.area?.isActive || !actor.areaId))
                    return void res.status(403).json({ error: 'Không có quyền xem lịch sử.' });
                const changes = { select: eventSelect, orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }], take: limit + 1 };
                const row = operations
                    ? await prisma.operationShift.findFirst({ where: { id }, select: { changes } })
                    : await prisma.shiftAssignment.findFirst({ where: { id, ...(!chain ? { branch: { areaId: actor.areaId! } } : {}) }, select: { changes } });
                if (!row) return void res.status(404).json({ error: 'Không tìm thấy phân công trong phạm vi.' });
                res.json({ items: row.changes.slice(0, limit), truncated: row.changes.length > limit });
            } catch { res.status(503).json({ error: 'Không tải được lịch sử. Hãy thử lại.' }); }
        });
    }
}
