// Browser-only demo transport. The application store also accepts the InsForge transport.
import type { AppState, InventoryItem, TransferLog } from '../types';
type Data = Pick<AppState, 'categories' | 'locations' | 'items' | 'transferLogs' | 'users'>;
type NewItem = Omit<InventoryItem, 'item_id' | 'created_at' | 'updated_at'>;
const key = 'nomadstock:demo:v1';
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

function read(): Data {
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  return {
    users: [{ user_id: 'owner', full_name: 'Demo Owner', role: 'Owner' }],
    locations: ['West', 'East'].map(name => ({ location_id: name.toLowerCase(), name: name + ' depot', country: 'Demo' })),
    categories: [
      { category_id: 'sup', name: 'Supplies' }, { category_id: 'tech', name: 'Electronics' },
      { category_id: 'gear', name: 'Travel gear' },
    ],
    transferLogs: [],
    items: [
      { item_id: 'sample-box', name: 'Packing box', category_id: 'sup', location_id: 'west', quantity: 12 },
      { item_id: 'sample-adapter', name: 'Travel adapter', category_id: 'tech', location_id: 'east', quantity: 3 },
      { item_id: 'sample-cable', name: 'USB cable', category_id: 'tech', location_id: 'west', quantity: 4 },
      { item_id: 'sample-case', name: 'Equipment case', category_id: 'gear', location_id: 'east', quantity: 2 },
      { item_id: 'sample-tag', name: 'Luggage tag', category_id: 'gear', location_id: 'west', quantity: 0 },
    ].map(item => ({ ...item, created_at: now(), updated_at: now(), updated_by: 'Demo Owner' }))
  };
}

function change<T>(operation: (data: Data) => T): T {
  const data = read();
  const result = operation(data);
  localStorage.setItem(key, JSON.stringify(data));
  return result;
}

export const fetchUsers = async () => read().users;
export const fetchCategories = async () => read().categories;
export const fetchLocations = async () => read().locations;
export const fetchInventoryItems = async () => read().items;
export const fetchTransferLogs = async () => read().transferLogs;

export async function addCategory(name: string) {
  return change(data => {
    const category = { category_id: id(), name };
    data.categories.push(category);
    return category;
  });
}
export async function updateCategory(category_id: string, name: string) {
  return change(data => {
    const category = data.categories.find(c => c.category_id === category_id);
    if (!category) throw new Error('Category not found');
    category.name = name;
    return category;
  });
}
export async function deleteCategory(category_id: string) {
  change(data => {
    if (data.items.some(i => i.category_id === category_id)) throw new Error('Category is still in use');
    data.categories = data.categories.filter(c => c.category_id !== category_id);
  });
}
function insert(data: Data, item: NewItem) {
  const row = { ...item, item_id: id(), created_at: now(), updated_at: now() };
  if (!Number.isInteger(row.quantity) || row.quantity < 0) throw new Error('Invalid quantity');
  data.items.push(row);
  return row;
}
export const addItem = async (item: NewItem) => change(data => insert(data, item));
export const bulkAddItems = async (items: NewItem[]) => change(data => items.map(i => insert(data, i)));
function update(data: Data, item_id: string, updates: Partial<InventoryItem>) {
  const row = data.items.find(item => item.item_id === item_id);
  if (!row) throw new Error('Item not found');
  if (updates.quantity !== undefined && (!Number.isInteger(updates.quantity) || updates.quantity < 0)) throw new Error('Invalid quantity');
  return Object.assign(row, updates, { updated_at: now() });
}
export const updateItem = async (item_id: string, updates: Partial<InventoryItem>) => change(d => update(d, item_id, updates));
export const bulkUpdateItems = async (rows: { item_id: string; changes: Partial<InventoryItem> }[]) =>
  change(data => rows.map(row => update(data, row.item_id, row.changes)));
export async function deleteItem(item_id: string) {
  change(data => { data.items = data.items.filter(item => item.item_id !== item_id); });
}
export async function transferItem(item_id: string, destination: string, quantity: number, actor: string) {
  return change(data => {
    const source = data.items.find(row => row.item_id === item_id);
    if (!source || !Number.isInteger(quantity) || quantity < 1 || quantity > source.quantity) throw new Error('Invalid transfer quantity');
    if (source.location_id === destination || !data.locations.some(l => l.location_id === destination)) throw new Error('Invalid destination');
    const existing = data.items.find(row => row.location_id === destination && row.name.toLowerCase() === source.name.toLowerCase());
    source.quantity -= quantity;
    source.updated_at = now();
    source.updated_by = actor;
    const target = existing || insert(data, { ...source, location_id: destination, quantity: 0 });
    target.quantity += quantity;
    target.updated_at = now();
    target.updated_by = actor;
    const log: TransferLog = { transfer_id: id(), item_id, item_name: source.name, from_location_id: source.location_id,
      to_location_id: destination, quantity_moved: quantity, performed_by: actor, transferred_at: now() };
    data.transferLogs.unshift(log);
    return { ...log, destination_item_id: target.item_id, merged: Boolean(existing) };
  });
}
