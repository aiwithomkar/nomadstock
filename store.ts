import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, InventoryItem, TransferLog, User, Category, Location } from './types';
import * as remote from './services/inventory';
import * as local from './services/local-inventory';
import { insforge } from './services/insforge';

const api = insforge ? remote : local;

// Enrich a raw inventory item with joined category/location name fields
function enrichItem(item: InventoryItem, categories: Category[], locations: Location[]): InventoryItem {
  return {
    ...item,
    categories: { name: categories.find(c => c.category_id === item.category_id)?.name || '' },
    locations: { name: locations.find(l => l.location_id === item.location_id)?.name || '' },
  };
}

const STORAGE_KEY = 'nomadstock:active-user';

export const useStore = () => {
  const [state, setState] = useState<AppState>({
    currentUser: null,
    users: [],
    items: [],
    transferLogs: [],
    locations: [],
    categories: [],
    error: null,
  });
  const [loading, setLoading] = useState(true);
  const bootstrapperTriggered = useRef(false);
  const realtimeConnected = useRef(false);

  // ============================================
  // REALTIME SETUP
  // ============================================
  const setupRealtime = useCallback(async () => {
    if (!insforge || realtimeConnected.current) return;
    realtimeConnected.current = true;

    try {
      await insforge.realtime.connect();
      await insforge.realtime.subscribe('inventory');
      await insforge.realtime.subscribe('transfers');

      // Inventory INSERT — add item to state
      insforge.realtime.on('INSERT_inventory', (payload: any) => {
        const { meta, operation, ...itemData } = payload;
        setState(prev => {
          // Skip if we already have this item (from optimistic update)
          if (prev.items.some(i => i.item_id === itemData.item_id)) return prev;
          const enriched = enrichItem(
            { ...itemData, users: { full_name: itemData.updated_by || 'System' } },
            prev.categories,
            prev.locations
          );
          return { ...prev, items: [enriched, ...prev.items] };
        });
      });

      // Inventory UPDATE — update item in state
      insforge.realtime.on('UPDATE_inventory', (payload: any) => {
        const { meta, operation, ...itemData } = payload;
        setState(prev => {
          const enriched = enrichItem(
            { ...itemData, users: { full_name: itemData.updated_by || 'System' } },
            prev.categories,
            prev.locations
          );
          return {
            ...prev,
            items: prev.items.map(i => (i.item_id === itemData.item_id ? { ...i, ...enriched } : i)),
          };
        });
      });

      // Inventory DELETE — remove item from state
      insforge.realtime.on('DELETE_inventory', (payload: any) => {
        const { item_id } = payload;
        setState(prev => ({
          ...prev,
          items: prev.items.filter(i => i.item_id !== item_id),
        }));
      });

      // Transfer INSERT — add transfer log to state
      insforge.realtime.on('INSERT_transfer', (payload: any) => {
        const { meta, ...logData } = payload;
        setState(prev => {
          if (prev.transferLogs.some(t => t.transfer_id === logData.transfer_id)) return prev;
          return {
            ...prev,
            transferLogs: [logData as TransferLog, ...prev.transferLogs],
          };
        });
      });
    } catch (err) {
      console.error('Realtime setup failed:', err);
    }
  }, []);

  const teardownRealtime = useCallback(() => {
    if (!insforge || !realtimeConnected.current) return;
    insforge.realtime.off('INSERT_inventory', () => {});
    insforge.realtime.off('UPDATE_inventory', () => {});
    insforge.realtime.off('DELETE_inventory', () => {});
    insforge.realtime.off('INSERT_transfer', () => {});
    insforge.realtime.unsubscribe('inventory');
    insforge.realtime.unsubscribe('transfers');
    insforge.realtime.disconnect();
    realtimeConnected.current = false;
  }, []);

  // ============================================
  // DATA FETCHING
  // ============================================
  const hydrateAppData = useCallback(async (userContext: User | null = state.currentUser) => {
    if (!userContext) return;
    try {
      setLoading(true);
      const [rawItems, transferLogs, locations, categories] = await Promise.all([
        api.fetchInventoryItems(),
        api.fetchTransferLogs(),
        api.fetchLocations(),
        api.fetchCategories(),
      ]);
      const items = rawItems.map(item => enrichItem(item, categories, locations));
      setState(prev => ({
        ...prev,
        currentUser: userContext,
        items,
        transferLogs,
        locations,
        categories,
        error: null,
      }));
      // Connect realtime after initial data load
      setupRealtime();
    } catch (error: any) {
      console.error('Failed to hydrate:', error);
      setState(prev => ({ ...prev, error: "Sync failed." }));
    } finally {
      setLoading(false);
    }
  }, [state.currentUser, setupRealtime]);

  const bootstrap = useCallback(async () => {
    try {
      const savedUserStr = localStorage.getItem(STORAGE_KEY);
      let sessionUser: User | null = null;
      if (savedUserStr) {
        sessionUser = JSON.parse(savedUserStr);
      }
      const users = await api.fetchUsers();
      setState(prev => ({ ...prev, users, currentUser: sessionUser }));
      if (sessionUser) {
        await hydrateAppData(sessionUser);
      }
    } catch (e) {
      console.error("Bootstrap error", e);
    } finally {
      setLoading(false);
    }
  }, [hydrateAppData]);

  useEffect(() => {
    if (!bootstrapperTriggered.current) {
      bootstrapperTriggered.current = true;
      bootstrap();
    }
    return () => teardownRealtime();
  }, [bootstrap, teardownRealtime]);

  // ============================================
  // AUTH
  // ============================================
  const login = async (user: User) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    await hydrateAppData(user);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    teardownRealtime();
    setState(prev => ({ ...prev, currentUser: null, items: [], transferLogs: [], locations: [], categories: [] }));
  };

  // ============================================
  // CATEGORY CRUD
  // ============================================
  const addCategory = async (name: string) => {
    const newCat = await api.addCategory(name);
    setState(prev => ({ ...prev, categories: [...prev.categories, newCat] }));
    return newCat;
  };

  const updateCategory = async (category_id: string, name: string) => {
    const updated = await api.updateCategory(category_id, name);
    setState(prev => ({
      ...prev,
      categories: prev.categories.map(c => (c.category_id === category_id ? updated : c)),
      // Also update joined category names on inventory items
      items: prev.items.map(i => (i.category_id === category_id ? { ...i, categories: { name } } : i)),
    }));
    return updated;
  };

  const deleteCategory = async (category_id: string) => {
    await api.deleteCategory(category_id);
    setState(prev => ({
      ...prev,
      categories: prev.categories.filter(c => c.category_id !== category_id),
    }));
  };

  // ============================================
  // INVENTORY CRUD
  // ============================================
  const addItem = async (item: Omit<InventoryItem, 'item_id' | 'created_at' | 'updated_at'>) => {
    if (!state.currentUser) throw new Error("No user context");

    const rawItem = await api.addItem({
      name: String(item.name || ''),
      category_id: String(item.category_id || ''),
      location_id: String(item.location_id || ''),
      quantity: Number(item.quantity) || 0,
      expiry_date: item.expiry_date || undefined,
      notes: item.notes || undefined,
      updated_by: state.currentUser.full_name,
    });
    const newItem = enrichItem(rawItem, state.categories, state.locations);

    // Add only if realtime hasn't already inserted it
    setState(prev => {
      if (prev.items.some(i => i.item_id === newItem.item_id)) return prev;
      return { ...prev, items: [newItem, ...prev.items] };
    });
  };

  const updateItem = async (item_id: string, updates: Partial<InventoryItem>) => {
    if (!state.currentUser) throw new Error("No user context");

    const rawUpdated = await api.updateItem(item_id, {
      ...updates,
      updated_by: state.currentUser.full_name,
    });
    const updated = enrichItem(rawUpdated, state.categories, state.locations);

    // Optimistic: update immediately; realtime will sync
    setState(prev => ({
      ...prev,
      items: prev.items.map(i => (i.item_id === item_id ? updated : i)),
    }));
  };

  const bulkAddItems = async (items: Omit<InventoryItem, 'item_id' | 'created_at' | 'updated_at'>[]) => {
    if (!state.currentUser) throw new Error("No user context");

    const rows = items.map(item => ({
      name: String(item.name || ''),
      category_id: String(item.category_id || ''),
      location_id: String(item.location_id || ''),
      quantity: Number(item.quantity) || 0,
      expiry_date: item.expiry_date || undefined,
      notes: item.notes || undefined,
      updated_by: state.currentUser!.full_name,
    }));

    await api.bulkAddItems(rows);
    // Refetch all items since backend doesn't echo inserted rows
    const rawItems = await api.fetchInventoryItems();
    const newItems = rawItems.map(item => enrichItem(item, state.categories, state.locations));
    setState(prev => ({ ...prev, items: newItems }));
    return newItems;
  };

  const bulkUpdateItems = async (updates: { item_id: string; changes: Partial<InventoryItem> }[]) => {
    if (!state.currentUser) throw new Error("No user context");

    const withUser = updates.map(u => ({
      item_id: u.item_id,
      changes: { ...u.changes, updated_by: state.currentUser!.full_name },
    }));

    await api.bulkUpdateItems(withUser);
    // Refetch all items since backend doesn't echo updated rows
    const rawItems = await api.fetchInventoryItems();
    const updatedItems = rawItems.map(item => enrichItem(item, state.categories, state.locations));
    setState(prev => ({ ...prev, items: updatedItems }));
    return updatedItems;
  };

  const deleteItem = async (item_id: string) => {
    if (!state.currentUser) throw new Error("No user context");

    await api.deleteItem(item_id);

    // Optimistic: remove immediately; realtime will confirm
    setState(prev => ({
      ...prev,
      items: prev.items.filter(i => i.item_id !== item_id),
    }));
  };

  // ============================================
  // TRANSFER
  // ============================================
  const transferItem = async (item_id: string, quantity: number, to_location_id: string) => {
    if (!state.currentUser) throw new Error("No user context");

    await api.transferItem(
      item_id,
      to_location_id,
      quantity,
      state.currentUser.full_name,
    );

    // Refresh full inventory after transfer since the DB function
    // may have created or merged items — realtime events will also fire
    const [rawItems, transferLogs] = await Promise.all([
      api.fetchInventoryItems(),
      api.fetchTransferLogs(),
    ]);
    const items = rawItems.map(item => enrichItem(item, state.categories, state.locations));

    setState(prev => ({
      ...prev,
      items,
      transferLogs,
    }));
  };

  return {
    state,
    loading,
    login,
    logout,
    addCategory,
    updateCategory,
    deleteCategory,
    addItem,
    bulkAddItems,
    updateItem,
    bulkUpdateItems,
    deleteItem,
    transferItem,
    refresh: hydrateAppData,
  };
};
