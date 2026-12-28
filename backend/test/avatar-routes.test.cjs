const test = require('node:test');
const assert = require('node:assert/strict');
const { ownAvatarHandler, mountAdminAvatarRoutes } = require('../dist/routes/avatar.routes.js');
const actor = '11111111-1111-4111-8111-111111111111';
const target = '22222222-2222-4222-8222-222222222222';
function fixture(role) {
  const calls = [], routes = {};
  const db = { user: { findUnique: async q => { calls.push(['user', q.where.id]); return { id: q.where.id }; } },
    userAvatar: { findUnique: async q => { calls.push(['read', q.where.userId]); return null; },
      upsert: async q => { calls.push(['write', q]); return { imageBytes: q.create.imageBytes }; } } };
  const res = { locals: { authUser: { id: actor, role } }, code: 200, setHeader() {}, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  mountAdminAvatarRoutes({ get(path, handler) { routes.get = handler; }, patch(path, handler) { routes.patch = handler; } }, db);
  return { calls, routes, db, res };
}
test('STAFF cannot read or mutate another account avatar', async () => {
  const f = fixture('STAFF');
  await f.routes.get({ params: { id: target } }, f.res);
  assert.equal(f.res.code, 403);
  await f.routes.patch({ params: { id: target }, body: { avatar: null } }, f.res);
  assert.equal(f.res.code, 403); assert.deepEqual(f.calls, []);
});
test('self avatar uses only authenticated identity, ignores target parameters', async () => {
  const f = fixture('STAFF');
  await ownAvatarHandler(f.db)({ params: { id: target }, query: { id: target } }, f.res);
  assert.deepEqual(f.calls, [['read', actor]]); assert.deepEqual(f.res.body, { avatar: null });
});
test('ADMIN updates selected account, records authenticated updater and rejects extra fields', async () => {
  const f = fixture('ADMIN');
  await f.routes.patch({ params: { id: target }, body: { avatar: null, updatedById: target } }, f.res);
  assert.equal(f.res.code, 400); assert.deepEqual(f.calls, []);
  f.res.code = 200;
  await f.routes.patch({ params: { id: target }, body: { avatar: null } }, f.res);
  const q = f.calls[1][1]; assert.equal(q.where.userId, target); assert.equal(q.create.updatedById, actor);
  assert.equal(q.update.updatedById, actor); assert.equal(q.create.imageBytes, null); assert.equal(f.res.code, 200);
});
