import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { fetchInventoryItems, fetchTransferLogs, transferItem } from '../services/local-inventory.ts';

beforeEach(() => {
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)
  } });
});
test('two transfers merge into one destination row and preserve total stock', async () => {
  await transferItem('sample-box', 'east', 3, 'Demo Owner');
  await transferItem('sample-box', 'east', 2, 'Demo Owner');
  const boxes = (await fetchInventoryItems()).filter(row => row.name === 'Packing box');
  assert.deepEqual(Object.fromEntries(boxes.map(row => [row.location_id, row.quantity])), { west: 7, east: 5 });
  assert.equal((await fetchTransferLogs()).length, 2);
});
test('an invalid movement never mutates inventory or history', async () => {
  const inventory = await fetchInventoryItems();
  for (const [destination, qty] of [['east', 13], ['east', -1], ['west', 1], ['missing', 1]]) {
    await assert.rejects(transferItem('sample-box', destination, qty, 'Demo Owner'));
  }
  const after = await fetchInventoryItems();
  assert.deepEqual(after.map(row => [row.item_id, row.quantity]), inventory.map(row => [row.item_id, row.quantity]));
  assert.deepEqual(await fetchTransferLogs(), []);
});
