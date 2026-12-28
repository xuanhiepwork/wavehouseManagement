const test = require('node:test');
const assert = require('node:assert/strict');
const { createUserRouter } = require('../dist/routes/user.routes.js');
const actor = '11111111-1111-4111-8111-111111111111';
const target = '22222222-2222-4222-8222-222222222222';
function fixture(role = 'ADMIN', targetRole = 'ADMIN', count = 1) {
    const writes = [], revocations = [];
    const db = { user: {
        updateMany: async q => { writes.push(q); return { count: q.where.role.in.includes(targetRole) ? count : 0 }; },
        findUnique: async () => ({ id: target, displayName: 'Tên mới', role: targetRole })
    } };
    const router = createUserRouter(db, id => revocations.push(id));
    const layer = router.stack.find(x => x.route?.path === '/:id' && x.route.methods.patch);
    assert.ok(layer);
    const handler = layer.route.stack[0].handle;
    return { writes, revocations, async run(body, id = target) {
        const res = { locals: { authUser: { id: actor, role } }, code: 200,
            status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
        await handler({ params: { id }, body }, res);
        return res;
    } };
}
test('ADMIN renames another ADMIN with displayName only, keeps session revocation policy', async () => {
    const f = fixture(); const res = await f.run({ displayName: '  Nguyễn Minh Anh  ' });
    assert.equal(res.code, 200); assert.deepEqual(f.writes[0].data, { displayName: 'Nguyễn Minh Anh' });
    assert.equal(f.writes[0].where.id, target); assert.ok(f.writes[0].where.role.in.includes('ADMIN'));
    assert.deepEqual(f.revocations, [target]);
});
test('ADMIN cannot change own name through other-account exception', async () => {
    const f = fixture(); assert.equal((await f.run({ displayName: 'Tên mới' }, actor.toUpperCase())).code, 404);
    assert.ok(!f.writes[0].where.role.in.includes('ADMIN')); assert.deepEqual(f.revocations, []);
});
test('ADMIN status, role and mixed updates stay protected', async () => {
    for (const body of [{ isActive: false }, { displayName: 'Tên mới', isActive: false }, { role: 'STAFF' }]) {
        const f = fixture(); assert.equal((await f.run(body)).code, 404);
        assert.ok(!f.writes[0].where.role.in.includes('ADMIN')); assert.deepEqual(f.revocations, []);
    }
});
test('non-admin cannot rename any account', async () => {
    for (const role of ['STAFF', 'BRANCH_MANAGER']) {
        const f = fixture(role, 'STAFF'); assert.equal((await f.run({ displayName: 'Tên mới' })).code, 403);
        assert.deepEqual(f.writes, []);
    }
});
test('invalid names and protected fields rejected before write', async () => {
    for (const body of [{displayName:' '}, {displayName:'x'.repeat(121)}, {displayName:'a\u0000b'}, {displayName:1}, {displayName:'Tên mới',email:'a@b.test'}, {displayName:'Tên mới',password:'secret'}]) {
        const f = fixture(); assert.equal((await f.run(body)).code, 400); assert.deepEqual(f.writes, []);
    }
});
test('existing staff and manager rename and status management still work', async () => {
    for (const role of ['STAFF', 'BRANCH_MANAGER']) {
        const f = fixture('ADMIN', role); assert.equal((await f.run({ displayName: 'Tên mới' })).code, 200);
        assert.equal((await f.run({ isActive: false })).code, 200);
    }
});
