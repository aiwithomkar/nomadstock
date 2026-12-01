import { insforge } from './insforge';
import { InventoryItem, TransferLog, User, Location, Category } from '../types';

const db = insforge?.database!;

// ============================================
// FETCH OPERATIONS
// ============================================

export async function fetchUsers() {
  const { data, error } = await db.from('users').select();
  if (error) throw error;
  return data as User[];
}

export async function fetchCategories() {
  const { data, error } = await db.from('categories').select();
  if (error) throw error;
  return data as Category[];
}

export async function fetchLocations() {
  const { data, error } = await db.from('locations').select();
  if (error) throw error;
  return data as Location[];
}

export async function fetchInventoryItems() {
  const { data, error } = await db
    .from('inventory_items')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  // Map updated_by (name string) into the users object the UI expects
  // categories/locations enrichment is done in the store using fetched lookup data
  return (data || []).map((item: any) => ({
    ...item,
    users: { full_name: item.updated_by || 'System' },
  })) as InventoryItem[];
}

export async function fetchTransferLogs() {
  const { data, error } = await db
    .from('transfer_logs')
    .select()
    .order('transferred_at', { ascending: false });
  if (error) throw error;
  return data as TransferLog[];
}

// ============================================
// CATEGORY CRUD
// ============================================

/**
 * Generate an uppercase abbreviation ID from a category name.
 * Logic mirrors existing IDs:  Clothes→CL, Documents→DOC, Electronics→ELC,
 * Household→HH, Medicines→MD, Miscellaneous→MISC.
 *
 * Rules:
 *  - Multi-word → take first letter of each word  (e.g. "First Aid" → "FA")
 *  - Single word ≤ 4 chars → full uppercase         (e.g. "Food" → "FOOD")
 *  - Single word > 4 chars → first 2-4 consonant-heavy chars (e.g. "Clothes" → "CL")
 *  - If the generated ID already exists, append a digit (CL2, CL3 …)
 */
function generateCategoryId(name: string, existingIds: string[]): string {
  const words = name.trim().split(/\s+/);
  let id: string;

  if (words.length > 1) {
    // Multi-word: take initials
    id = words.map(w => w.charAt(0)).join('').toUpperCase();
  } else {
    const w = words[0];
    if (w.length <= 4) {
      id = w.toUpperCase();
    } else {
      // Take consonant-heavy prefix: keep chars that aren't lowercase vowels, up to 4
      const consonants = w.replace(/[aeiou]/gi, '');
      id = (consonants.length >= 2 ? consonants.slice(0, 4) : w.slice(0, 3)).toUpperCase();
    }
  }

  // Deduplicate
  if (!existingIds.includes(id)) return id;
  let n = 2;
  while (existingIds.includes(id + n)) n++;
  return id + n;
}

export async function addCategory(name: string) {
  // Fetch existing IDs so we can generate a unique abbreviation
  const { data: existing } = await db.from('categories').select('category_id');
  const existingIds = (existing || []).map((c: any) => c.category_id);
  const category_id = generateCategoryId(name, existingIds);

  const { error } = await db
    .from('categories')
    .insert({ category_id, name });
  if (error) throw error;

  // Backend doesn't echo back inserted row — fetch it
  const { data, error: fetchError } = await db
    .from('categories')
    .select()
    .eq('category_id', category_id);
  if (fetchError) throw fetchError;
  return (data as any[])[0] as Category;
}

export async function updateCategory(category_id: string, name: string) {
  const { error } = await db
    .from('categories')
    .update({ name })
    .eq('category_id', category_id);
  if (error) throw error;

  // Backend doesn't echo back updated row — fetch it
  const { data, error: fetchError } = await db
    .from('categories')
    .select()
    .eq('category_id', category_id);
  if (fetchError) throw fetchError;
  return (data as any[])[0] as Category;
}

export async function deleteCategory(category_id: string) {
  const { error } = await db
    .from('categories')
    .delete()
    .eq('category_id', category_id);
  if (error) throw error;
}

// ============================================
// INVENTORY CRUD
// ============================================

export async function addItem(
  item: Omit<InventoryItem, 'item_id' | 'created_at' | 'updated_at' | 'categories' | 'locations' | 'users'>
) {
  const { error } = await db
    .from('inventory_items')
    .insert({
      name: item.name,
      category_id: item.category_id,
      location_id: item.location_id,
      quantity: item.quantity,
      expiry_date: item.expiry_date || null,
      notes: item.notes || null,
      updated_by: item.updated_by,
    });
  if (error) throw error;

  // Backend doesn't echo back inserted row — fetch by identifying fields
  const { data, error: fetchError } = await db
    .from('inventory_items')
    .select('*')
    .eq('name', item.name)
    .eq('location_id', item.location_id)
    .eq('updated_by', item.updated_by)
    .order('created_at', { ascending: false })
    .limit(1);
  if (fetchError) throw fetchError;
  const row = (data as any[])[0];
  return { ...row, users: { full_name: row.updated_by || 'System' } } as InventoryItem;
}

export async function bulkAddItems(
  items: Omit<InventoryItem, 'item_id' | 'created_at' | 'updated_at' | 'categories' | 'locations' | 'users'>[]
) {
  const rows = items.map(item => ({
    name: item.name,
    category_id: item.category_id,
    location_id: item.location_id,
    quantity: item.quantity,
    expiry_date: item.expiry_date || null,
    notes: item.notes || null,
    updated_by: item.updated_by,
  }));

  // Backend doesn't echo back inserted rows — store will refetch after this
  const { error } = await db.from('inventory_items').insert(rows);
  if (error) throw error;
}

export async function updateItem(item_id: string, updates: Partial<InventoryItem>) {
  const payload: Record<string, unknown> = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.category_id !== undefined) payload.category_id = updates.category_id;
  if (updates.location_id !== undefined) payload.location_id = updates.location_id;
  if (updates.quantity !== undefined) payload.quantity = updates.quantity;
  if (updates.expiry_date !== undefined) payload.expiry_date = updates.expiry_date || null;
  if (updates.notes !== undefined) payload.notes = updates.notes || null;
  if (updates.updated_by !== undefined) payload.updated_by = updates.updated_by;

  const { error } = await db
    .from('inventory_items')
    .update(payload)
    .eq('item_id', item_id);
  if (error) throw error;

  // Backend doesn't echo back updated row — fetch it
  const { data, error: fetchError } = await db
    .from('inventory_items')
    .select('*')
    .eq('item_id', item_id);
  if (fetchError) throw fetchError;
  const row = (data as any[])[0];
  return { ...row, users: { full_name: row.updated_by || 'System' } } as InventoryItem;
}

export async function bulkUpdateItems(
  updates: { item_id: string; changes: Partial<InventoryItem> }[]
) {
  // Backend doesn't echo back updated rows — store will refetch after this
  for (const { item_id, changes } of updates) {
    const payload: Record<string, unknown> = {};
    if (changes.name !== undefined) payload.name = changes.name;
    if (changes.category_id !== undefined) payload.category_id = changes.category_id;
    if (changes.location_id !== undefined) payload.location_id = changes.location_id;
    if (changes.quantity !== undefined) payload.quantity = changes.quantity;
    if (changes.expiry_date !== undefined) payload.expiry_date = changes.expiry_date || null;
    if (changes.notes !== undefined) payload.notes = changes.notes || null;
    if (changes.updated_by !== undefined) payload.updated_by = changes.updated_by;

    const { error } = await db
      .from('inventory_items')
      .update(payload)
      .eq('item_id', item_id);
    if (error) throw error;
  }
}

export async function deleteItem(item_id: string) {
  const { error } = await db
    .from('inventory_items')
    .delete()
    .eq('item_id', item_id);
  if (error) throw error;
}

// ============================================
// TRANSFER OPERATION (uses DB function)
// ============================================

export async function transferItem(
  item_id: string,
  to_location_id: string,
  quantity: number,
  performed_by: string
) {
  const { data, error } = await db.rpc('perform_transfer', {
    p_item_id: item_id,
    p_to_location_id: to_location_id,
    p_quantity: quantity,
    p_performed_by: performed_by,
  });
  if (error) throw error;
  return data as {
    transfer_id: string;
    item_id: string;
    item_name: string;
    from_location_id: string;
    to_location_id: string;
    quantity_moved: number;
    performed_by: string;
    transferred_at: string;
    destination_item_id: string;
    merged: boolean;
  };
}
