import type { RequestHandler, Router } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { decodeAvatar, avatarDataUrl } from '../services/avatar-image';
import { UUID_RE, readBody, onlyKeys } from '../utils/admin-api';

async function readAvatar(prisma: PrismaClient, userId: string) {
    const row = await prisma.userAvatar.findUnique({ where: { userId }, select: { imageBytes: true } });
    return { avatar: avatarDataUrl(row?.imageBytes) };
}
export function ownAvatarHandler(prisma: PrismaClient): RequestHandler {
    return async (_req, res) => {
        res.setHeader('Cache-Control', 'private, no-store');
        const id = res.locals.authUser?.id;
        if (typeof id !== 'string' || !UUID_RE.test(id)) return void res.status(401).json({ error: 'Unauthorized' });
        try { res.json(await readAvatar(prisma, id)); }
        catch { res.status(503).json({ error: 'Không thể tải ảnh đại diện.' }); }
    };
}
// Mounted inside the existing ADMIN-only /api/users router; check role again here.
export function mountAdminAvatarRoutes(router: Router, prisma: PrismaClient) {
    router.get('/:id/avatar', async (req, res) => {
        res.setHeader('Cache-Control', 'private, no-store');
        if (res.locals.authUser?.role !== 'ADMIN') return void res.status(403).json({ error: 'Forbidden' });
        const id = req.params.id;
        if (typeof id !== 'string' || !UUID_RE.test(id)) return void res.status(400).json({ error: 'Invalid user ID' });
        try {
            if (!await prisma.user.findUnique({ where: { id }, select: { id: true } })) return void res.status(404).json({ error: 'User not found' });
            res.json(await readAvatar(prisma, id));
        } catch { res.status(503).json({ error: 'Không thể tải ảnh đại diện.' }); }
    });
    router.patch('/:id/avatar', async (req, res) => {
        res.setHeader('Cache-Control', 'private, no-store');
        const actor = res.locals.authUser;
        if (actor?.role !== 'ADMIN' || typeof actor.id !== 'string' || !UUID_RE.test(actor.id)) return void res.status(403).json({ error: 'Forbidden' });
        const id = req.params.id;
        const body = readBody(req.body);
        if (typeof id !== 'string' || !UUID_RE.test(id) || !body || !onlyKeys(body, ['avatar']) || !Object.prototype.hasOwnProperty.call(body, 'avatar')) return void res.status(400).json({ error: 'Yêu cầu ảnh đại diện không hợp lệ.' });
        let imageBytes: Uint8Array | null;
        try { imageBytes = decodeAvatar(body.avatar); } catch { return void res.status(400).json({ error: 'Ảnh phải là JPEG 256 × 256, tối đa 48 KiB.' }); }
        try {
            if (!await prisma.user.findUnique({ where: { id }, select: { id: true } })) return void res.status(404).json({ error: 'User not found' });
            const row = await prisma.userAvatar.upsert({ where: { userId: id },
                create: { userId: id, imageBytes: imageBytes === null ? null : new Uint8Array(imageBytes), updatedById: actor.id },
                update: { imageBytes: imageBytes === null ? null : new Uint8Array(imageBytes), updatedById: actor.id, updatedAt: new Date() },
                select: { imageBytes: true } });
            res.json({ avatar: avatarDataUrl(row.imageBytes) });
        } catch { res.status(503).json({ error: 'Chưa xác nhận được thay đổi ảnh đại diện. Tải lại để đối chiếu.' }); }
    });
}
