import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeWishHandler } from '../server/wishes.js';
import { sqliteStore } from '../server/sqlite.js';

test('shared letters survive reopening the database and private letters stay off the wall', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'pixels-wall-'));
  const original = process.cwd();
  process.chdir(directory);
  let store = sqliteStore();
  try {
    let handle = makeWishHandler({}, store);
    const url = 'http://localhost/api/wishes';
    const wish = { id: randomUUID(), name: '', message: 'สุขสันต์วันเกิด', colour: 'mint' };
    const post = (body, headers = {}) => handle(new Request(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
    }));
    const read = async (query = '') => (await handle(new Request(url + query))).json();

    store.save('pixels-letters:birthday-2026', { ...wish, message: 'private', createdAt: 10 });
    assert.deepEqual((await read()).wishes, []);
    assert.equal((await post({ ...wish, consent: true })).status, 400);
    assert.equal((await post({ ...wish, shareOnWall: true, message: '   ' })).status, 400);
    assert.equal((await post({ ...wish, shareOnWall: true }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await post({ ...wish, shareOnWall: true })).status, 201);
    assert.equal((await post({ ...wish, shareOnWall: true })).status, 201);

    store.close();
    store = sqliteStore();
    handle = makeWishHandler({}, store);
    assert.deepEqual((await read()).wishes, [{ ...wish, name: 'ดาวดวงหนึ่ง' }]);
    const onScreen = { ...wish, id: randomUUID(), name: 'Screen author', message: 'แสดงบนจอได้', shareOnWall: true, shareOnScreen: true };
    assert.equal((await post(onScreen)).status, 201);
    const screen = await read('?view=screen');
    assert.deepEqual(screen.highlights, [{ id: onScreen.id, message: onScreen.message, colour: onScreen.colour }]);
    assert.equal(screen.envelopes.length, 2);
    assert.deepEqual(Object.keys(screen.envelopes[0]).sort(), ['colour', 'id']);
    assert.equal((await post({ ...onScreen, id: randomUUID(), shareOnScreen: 'true' })).status, 201);
    assert.equal((await read('?view=screen')).highlights.length, 1);
    for (let index = 0; index < 10; index++) {
      assert.equal((await post({ ...wish, id: randomUUID(), shareOnWall: true, name: `Fan ${index}` })).status, 201);
    }
    const first = await read();
    assert.equal(first.wishes.length, 12);
    const second = await read(`?before=${encodeURIComponent(first.next)}`);
    assert.equal(second.wishes.length, 1);
    assert.equal(new Set([...first.wishes, ...second.wishes].map(item => item.id)).size, 13);
    assert.equal(second.next, null);
  } finally {
    store.close();
    process.chdir(original);
    rmSync(directory, { recursive: true, force: true });
  }
});
