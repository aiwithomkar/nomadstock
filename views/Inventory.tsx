
import React, { useState, useRef } from 'react';
import { AppState, InventoryItem, Category } from '../types';
import { NotificationData } from '../components/Notification';
import InventoryTable from '../components/InventoryTable';

interface BulkRow {
  name: string;
  category_id: string;
  quantity: number;
  expiry_date: string;
  notes: string;
}

interface BulkEditRow {
  item_id: string;
  name: string;
  category_id: string;
  quantity: number;
  expiry_date: string;
  notes: string;
  location_name: string;
  // Original values for change detection
  originalName: string;
  originalCategoryId: string;
  originalQuantity: number;
  originalExpiryDate: string;
  originalNotes: string;
}

interface InventoryProps {
  state: AppState;
  onUpdateQty: (id: string, qty: number) => void;
  onAddItem: (item: any) => void;
  onBulkAddItems: (items: any[]) => Promise<any>;
  onUpdateItem: (id: string, updates: Partial<InventoryItem>) => void;
  onBulkUpdateItems: (updates: { item_id: string; changes: Partial<InventoryItem> }[]) => Promise<any>;
  onDeleteItem: (id: string) => void;
  onTransfer: (item: InventoryItem) => void;
  notify: (type: NotificationData['type'], title: string, message?: string) => void;
}

const Inventory: React.FC<InventoryProps> = ({ state, onUpdateQty, onAddItem, onBulkAddItems, onUpdateItem, onBulkUpdateItems, onDeleteItem, onTransfer, notify }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: "item" | "category"; id: string; name: string } | null>(null);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [originalEditingItem, setOriginalEditingItem] = useState<InventoryItem | null>(null);
  const [filterLoc, setFilterLoc] = useState('all');
  const [filterCat, setFilterCat] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  // Bulk Edit search + rows
  const [bulkEditSearch, setBulkEditSearch] = useState('');
  const [bulkEditRows, setBulkEditRows] = useState<BulkEditRow[]>([]);
  const [bulkEditSearchFocused, setBulkEditSearchFocused] = useState(false);
  const [filterBulkEditLoc, setFilterBulkEditLoc] = useState('all');
  const [filterBulkEditCat, setFilterBulkEditCat] = useState('all');
  const [filterBulkEditStatus, setFilterBulkEditStatus] = useState('all');
  const bulkEditSearchRef = useRef<HTMLInputElement>(null);

  const [newItem, setNewItem] = useState({
    name: '',
    category_id: state.categories[0]?.category_id || '',
    quantity: 1,
    location_id: state.locations[0]?.location_id || '',
    expiry_date: '',
    notes: '',
  });

  // Bulk Add state
  const emptyRow = (): BulkRow => ({
    name: '',
    category_id: state.categories[0]?.category_id || '',
    quantity: 1,
    expiry_date: '',
    notes: '',
  });
  const [bulkRows, setBulkRows] = useState<BulkRow[]>([emptyRow(), emptyRow(), emptyRow()]);
  const [bulkLocation, setBulkLocation] = useState(state.locations[0]?.location_id || '');

  React.useEffect(() => {
    if (state.categories.length > 0 && !newItem.category_id) {
      setNewItem(prev => ({ ...prev, category_id: state.categories[0].category_id }));
    }
    if (state.locations.length > 0 && !newItem.location_id) {
      setNewItem(prev => ({ ...prev, location_id: state.locations[0].location_id }));
    }
  }, [state.categories, state.locations, newItem.category_id, newItem.location_id]);

  // Lock body scroll when any modal is open
  React.useEffect(() => {
    const hasOpenModal = showAddForm || showBulkAdd || showBulkEdit || editingItem || deleteConfirm;
    if (hasOpenModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [showAddForm, showBulkAdd, showBulkEdit, editingItem, deleteConfirm]);

  // Check if a bulk row is complete (all required fields filled)
  const isRowComplete = (row: BulkRow) => {
    return row.name.trim() !== '' && row.category_id !== '' && row.quantity > 0;
  };

  // Count complete rows
  const completeRowCount = bulkRows.filter(isRowComplete).length;

    const filteredItems = state.items.filter(item => {
    const matchesLoc = filterLoc === 'all' || item.location_id === filterLoc;
    const matchesCat = filterCat === 'all' || item.category_id === filterCat;
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());

    // Status filter logic
    let matchesStatus = true;
    if (filterStatus !== 'all') {
      const isExpired = item.expiry_date && new Date(item.expiry_date) < new Date();
      const isOutOfStock = item.quantity <= 0;

      if (filterStatus === 'expired') matchesStatus = isExpired;
      else if (filterStatus === 'outofstock') matchesStatus = isOutOfStock;
      else if (filterStatus === 'available') matchesStatus = !isExpired && item.quantity > 0;
    }

    return matchesLoc && matchesCat && matchesSearch && matchesStatus;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const itemName = newItem.name;
      await onAddItem({
        ...newItem,
        updated_by: state.currentUser?.user_id || 'System',
      });
      setNewItem({
        name: '',
        category_id: state.categories[0]?.category_id || '',
        quantity: 1,
        location_id: state.locations[0]?.location_id || '',
        expiry_date: '',
        notes: '',
      });
      setShowAddForm(false);
      notify('success', 'Item Added', `"${itemName}" has been added to your inventory`);
    } catch (error: any) {
      notify('error', 'Failed to Add Item', error.message);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingItem) {
      try {
        const { item_id, ...updates } = editingItem;
        await onUpdateItem(item_id, updates);
        setEditingItem(null); setOriginalEditingItem(null);;
        notify('success', 'Item Updated', `"${editingItem.name}" has been updated`);
      } catch (error: any) {
        notify('error', 'Failed to Update Item', error.message);
      }
    }
  };

  // Bulk Add handlers
  const handleBulkRowChange = (index: number, field: keyof BulkRow, value: string | number) => {
    setBulkRows(prev => prev.map((row, i) => i === index ? { ...row, [field]: value } : row));
  };

  const addBulkRow = () => setBulkRows(prev => [...prev, emptyRow()]);

  const removeBulkRow = (index: number) => {
    if (bulkRows.length <= 1) return;
    setBulkRows(prev => prev.filter((_, i) => i !== index));
  };

  const handleBulkAddSubmit = async () => {
    const validRows = bulkRows.filter(r => r.name.trim());
    if (validRows.length === 0) {
      notify('warning', 'No Items', 'Add at least one item with a name');
      return;
    }
    setBulkSubmitting(true);
    try {
      const items = validRows.map(row => ({
        ...row,
        location_id: bulkLocation,
        updated_by: state.currentUser?.full_name || 'System',
      }));
      await onBulkAddItems(items);
      setShowBulkAdd(false);
      setBulkRows([emptyRow(), emptyRow(), emptyRow()]);
      notify('success', 'Bulk Add Complete', `${validRows.length} item(s) added successfully`);
    } catch (error: any) {
      notify('error', 'Bulk Add Failed', error.message);
    } finally {
      setBulkSubmitting(false);
    }
  };

  // Bulk Edit handlers
  const bulkEditSearchResults = state.items.filter(item => {
    const matchesSearch = bulkEditSearch.trim().length === 0 || item.name.toLowerCase().includes(bulkEditSearch.toLowerCase());
    const matchesLoc = filterBulkEditLoc === 'all' || item.location_id === filterBulkEditLoc;
    const matchesCat = filterBulkEditCat === 'all' || item.category_id === filterBulkEditCat;
    const alreadyAdded = bulkEditRows.some(r => r.item_id === item.item_id);

    // Status filter logic
    let matchesStatus = true;
    if (filterBulkEditStatus !== 'all') {
      const isExpired = item.expiry_date && new Date(item.expiry_date) < new Date();
      const isOutOfStock = item.quantity <= 0;

      if (filterBulkEditStatus === 'expired') matchesStatus = isExpired;
      else if (filterBulkEditStatus === 'outofstock') matchesStatus = isOutOfStock;
      else if (filterBulkEditStatus === 'available') matchesStatus = !isExpired && item.quantity > 0;
    }

    return matchesSearch && matchesLoc && matchesCat && matchesStatus && !alreadyAdded;
  }).slice(0, 8);

  const addItemToBulkEdit = (item: InventoryItem) => {
    const locationName = item.locations?.name || state.locations.find(l => l.location_id === item.location_id)?.name || 'Unknown';
    setBulkEditRows(prev => [...prev, {
      item_id: item.item_id,
      name: item.name,
      category_id: item.category_id,
      quantity: item.quantity,
      expiry_date: item.expiry_date || '',
      notes: item.notes || '',
      location_name: locationName,
      // Store original values for change detection
      originalName: item.name,
      originalCategoryId: item.category_id,
      originalQuantity: item.quantity,
      originalExpiryDate: item.expiry_date || '',
      originalNotes: item.notes || '',
    }]);
    setBulkEditSearch('');
  };

  const updateBulkEditRow = (index: number, field: keyof BulkEditRow, value: string | number) => {
    setBulkEditRows(prev => prev.map((row, i) => i === index ? { ...row, [field]: value } : row));
  };

  const removeBulkEditRow = (index: number) => {
    setBulkEditRows(prev => prev.filter((_, i) => i !== index));
  };

  // Check if bulk edit has any changes
  const hasBulkEditChanges = bulkEditRows.some(row => {
    return row.name !== row.originalName ||
           row.category_id !== row.originalCategoryId ||
           row.quantity !== row.originalQuantity ||
           row.expiry_date !== row.originalExpiryDate ||
           row.notes !== row.originalNotes;
  });

  // Check if edit item has changes
  const hasEditItemChanges = editingItem && originalEditingItem && (
    editingItem.name !== originalEditingItem.name ||
    editingItem.category_id !== originalEditingItem.category_id ||
    editingItem.quantity !== originalEditingItem.quantity ||
    editingItem.expiry_date !== originalEditingItem.expiry_date ||
    (editingItem.notes || '') !== (originalEditingItem.notes || '')
  );

  const handleBulkEditSubmit = async () => {
    if (bulkEditRows.length === 0) {
      notify('warning', 'No Items', 'Search and add items to edit');
      return;
    }
    setBulkSubmitting(true);
    try {
      const updates = bulkEditRows.map(row => ({
        item_id: row.item_id,
        changes: {
          name: row.name,
          category_id: row.category_id,
          quantity: row.quantity,
          expiry_date: row.expiry_date || undefined,
          notes: row.notes || undefined,
        } as Partial<InventoryItem>,
      }));
      await onBulkUpdateItems(updates);
      setShowBulkEdit(false);
      setBulkEditRows([]);
      setBulkEditSearch('');
      notify('success', 'Bulk Edit Complete', `${updates.length} item(s) updated`);
    } catch (error: any) {
      notify('error', 'Bulk Edit Failed', error.message);
    } finally {
      setBulkSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar + Actions */}
      <div className="flex flex-col gap-2">
        {/* Search */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search items..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 sm:py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm font-medium"
          />
          <span className="absolute left-3.5 top-2.5 sm:top-3.5 text-gray-400 text-sm">&#128269;</span>
        </div>

        {/* Filters Grid - All in one row */}
        <div className="flex gap-1.5 sm:gap-2 items-end overflow-x-auto pb-1">
          <select
            value={filterLoc}
            onChange={e => setFilterLoc(e.target.value)}
            className="px-1.5 py-2 sm:px-3 sm:py-3 bg-white border border-gray-200 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm shrink-0"
          >
            <option value="all">Location</option>
            {state.locations.map(l => <option key={l.location_id} value={l.location_id}>{l.name.split(',')[0]}</option>)}
          </select>

          <select
            value={filterCat}
            onChange={e => setFilterCat(e.target.value)}
            className="px-1.5 py-2 sm:px-3 sm:py-3 bg-white border border-gray-200 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm shrink-0"
          >
            <option value="all">Category</option>
            {state.categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
          </select>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-1.5 py-2 sm:px-3 sm:py-3 bg-white border border-gray-200 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm shrink-0"
          >
            <option value="all">Status</option>
            <option value="available">Available</option>
            <option value="outofstock">Out of Stock</option>
            <option value="expired">Expired</option>
          </select>

          <button
            onClick={() => { setFilterLoc('all'); setFilterCat('all'); setFilterStatus('all'); setSearch(''); }}
            className="px-2 py-2 sm:px-3 sm:py-3 bg-gray-100 border border-gray-200 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-bold text-gray-600 hover:bg-gray-200 hover:text-gray-800 transition-all shadow-sm shrink-0"
            title="Clear all filters"
          >
            <span className="sm:hidden">✕</span>
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 sm:flex gap-2">
          <button
            onClick={() => setShowAddForm(true)}
            className="px-2 sm:px-5 py-2 sm:py-3 bg-indigo-600 text-white rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-bold hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 active:scale-95"
          >
            <span className="sm:hidden">+ Add</span>
            <span className="hidden sm:inline">+ Add Item</span>
          </button>
          <button
            onClick={() => {
              setBulkRows([emptyRow(), emptyRow(), emptyRow()]);
              setBulkLocation(state.locations[0]?.location_id || '');
              setShowBulkAdd(true);
            }}
            className="px-2 sm:px-5 py-2 sm:py-3 bg-indigo-600 text-white rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-bold hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 active:scale-95"
          >
            <span className="sm:hidden">+ Bulk</span>
            <span className="hidden sm:inline">+ Bulk Add</span>
          </button>
          <button
            onClick={() => {
              setBulkEditRows([]);
              setBulkEditSearch('');
              setShowBulkEdit(true);
            }}
            className="px-2 sm:px-5 py-2 sm:py-3 bg-indigo-600 text-white rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-bold hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 active:scale-95"
          >
            <span className="sm:hidden">Edit</span>
            <span className="hidden sm:inline">Bulk Edit</span>
          </button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="flex gap-3 overflow-x-auto pb-1">
        <div className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-100 rounded-xl shadow-sm shrink-0">
          <span className="text-xs font-bold text-slate-400">Total:</span>
          <span className="text-sm font-black text-slate-800">{filteredItems.length}</span>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-100 rounded-xl shadow-sm shrink-0">
          <span className="text-xs font-bold text-slate-400">Units:</span>
          <span className="text-sm font-black text-indigo-600">{filteredItems.reduce((s, i) => s + i.quantity, 0)}</span>
        </div>
        {filterLoc !== 'all' && (
          <div className="flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-xl shadow-sm shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
            <span className="text-xs font-bold text-indigo-700">{state.locations.find(l => l.location_id === filterLoc)?.name.split(',')[0]}</span>
          </div>
        )}
      </div>

      <InventoryTable
        items={filteredItems}
        locations={state.locations}
        role={state.currentUser?.role || 'Agent'}
        onUpdate={(id, q) => onUpdateQty(id, q)}
        onDelete={(id) => {
          const item = state.items.find(i => i.item_id === id);
          setDeleteConfirm({ type: 'item', id, name: item?.name || 'Item' });
        }}
        onTransfer={onTransfer}
        onEdit={(item) => {
        setEditingItem(item);
        setOriginalEditingItem(JSON.parse(JSON.stringify(item)));
      }}
      />

      {/* ==================== ADD ITEM MODAL ==================== */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowAddForm(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 z-10 bg-white p-5 border-b border-gray-100 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-black text-gray-800">Add New Item</h3>
                <p className="text-xs text-gray-400 mt-0.5">Single item entry</p>
              </div>
              <button onClick={() => setShowAddForm(false)} className="text-gray-400 hover:text-gray-600 text-xl w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">&times;</button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Item Name</label>
                  <input required type="text" value={newItem.name}
                    onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                    placeholder="e.g. Sony WH-1000XM4"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Category</label>
                  <select value={newItem.category_id} onChange={e => setNewItem({ ...newItem, category_id: e.target.value })} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm">
                    {state.categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Location</label>
                  <select value={newItem.location_id} onChange={e => setNewItem({ ...newItem, location_id: e.target.value })} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm">
                    {state.locations.map(l => <option key={l.location_id} value={l.location_id}>{l.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Quantity</label>
                  <input required type="number" min="1" value={newItem.quantity}
                    onChange={e => setNewItem({ ...newItem, quantity: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Expiry Date</label>
                  <input type="date" value={newItem.expiry_date}
                    onChange={e => setNewItem({ ...newItem, expiry_date: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Notes</label>
                  <textarea value={newItem.notes} onChange={e => setNewItem({ ...newItem, notes: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm min-h-[80px]"
                    placeholder="Optional notes..."
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3 border-t border-gray-50">
                <button type="button" onClick={() => setShowAddForm(false)} className="flex-1 px-5 py-3 border border-gray-200 rounded-xl font-bold text-gray-500 hover:bg-gray-50 transition-colors text-sm">Cancel</button>
                <button type="submit" className="flex-1 px-5 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all active:scale-[0.98] text-sm">Add Item</button>
              </div>
            </form>
          </div>
        </div>
      )}

{/* ==================== EDIT ITEM MODAL ==================== */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4" onClick={() => { setEditingItem(null); setOriginalEditingItem(null); }}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 z-10 bg-white p-3 sm:p-4 border-b border-gray-100 flex justify-between items-start gap-2">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-black text-gray-800">Edit Item</h3>
                <p className="text-[11px] sm:text-xs text-gray-400 mt-0.5 truncate">{editingItem.name}</p>
              </div>
              <button onClick={() => { setEditingItem(null); setOriginalEditingItem(null); }} className="shrink-0 text-gray-400 hover:text-gray-600 text-lg w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">&times;</button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-3 sm:p-4 space-y-2.5 sm:space-y-3 overflow-y-auto">
              <div className="bg-slate-50 rounded-lg p-2.5 flex flex-col gap-1 text-[10px] sm:text-xs">
                <span className="font-semibold text-slate-600">📍 {state.locations.find(l => l.location_id === editingItem.location_id)?.name}</span>
                <span className="font-medium text-slate-400">by {editingItem.users?.full_name?.split(' ')[0] || 'System'}</span>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Name</label>
                  <input required type="text" value={editingItem.name}
                    onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                    className="w-full px-3 py-2 sm:py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-xs sm:text-sm"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Category</label>
                    <select value={editingItem.category_id} onChange={e => setEditingItem({ ...editingItem, category_id: e.target.value })} className="w-full px-3 py-2 sm:py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-xs sm:text-sm">
                      {state.categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Qty</label>
                    <input required type="number" min="0" value={editingItem.quantity}
                      onChange={e => setEditingItem({ ...editingItem, quantity: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 sm:py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Expiry</label>
                  <input type="date" value={editingItem.expiry_date || ''}
                    onChange={e => setEditingItem({ ...editingItem, expiry_date: e.target.value })}
                    className="w-full px-3 py-2 sm:py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Notes</label>
                  <textarea value={editingItem.notes || ''} onChange={e => setEditingItem({ ...editingItem, notes: e.target.value })}
                    className="w-full px-3 py-2 sm:py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-xs sm:text-sm min-h-[50px] sm:min-h-[60px]"
                    placeholder="Optional..."
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-gray-100">
                <button type="button" onClick={() => { setEditingItem(null); setOriginalEditingItem(null); }} className="flex-1 px-3 sm:px-4 py-2 sm:py-2.5 border border-gray-200 rounded-lg font-bold text-gray-500 hover:bg-gray-50 transition-colors text-xs sm:text-sm">Cancel</button>
                <button type="submit" disabled={!hasEditItemChanges} className="flex-1 px-3 sm:px-4 py-2 sm:py-2.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 shadow-md shadow-indigo-100 transition-all active:scale-[0.98] text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== BULK ADD MODAL ==================== */}
      {showBulkAdd && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowBulkAdd(false)}>
          <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 z-10 bg-white p-4 sm:p-5 border-b border-gray-100 flex justify-between items-start gap-3">
              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-black text-gray-800">Bulk Add Items</h3>
                <p className="text-xs text-gray-400 mt-1">Add multiple items at once</p>
              </div>
              <button onClick={() => setShowBulkAdd(false)} className="shrink-0 text-gray-400 hover:text-gray-600 text-xl w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">&times;</button>
            </div>

            <div className="p-4 sm:p-6 space-y-3 sm:space-y-4 overflow-y-auto">
              {/* Shared location */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 bg-emerald-50 border border-emerald-100 rounded-xl p-3 sm:p-4">
                <div className="shrink-0">
                  <label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block mb-1">Destination</label>
                  <select
                    value={bulkLocation}
                    onChange={e => setBulkLocation(e.target.value)}
                    className="w-full sm:min-w-[200px] px-3 sm:px-4 py-2 sm:py-2.5 bg-white border border-emerald-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-400 font-bold text-sm"
                  >
                    {state.locations.map(l => <option key={l.location_id} value={l.location_id}>{l.name}</option>)}
                  </select>
                </div>
                <p className="text-xs text-emerald-600 font-medium leading-tight">All items below will be added to this location.</p>
              </div>

              {/* Row headers */}
              <div className="hidden sm:grid sm:grid-cols-[1fr_120px_80px_110px_32px] gap-2 px-1">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Name *</span>
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Category</span>
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Qty</span>
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Expiry</span>
                <span></span>
              </div>

              {/* Rows */}
              <div className="space-y-3 max-h-[40vh] overflow-y-auto pr-1">
                {bulkRows.map((row, i) => (
                  <div key={i} className="bg-gray-50 border border-gray-100 rounded-xl p-4 space-y-3 relative group">
                    {/* Header: row number + remove button */}
                    <div className="flex items-center justify-between">
                      <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-black">{i + 1}</span>
                      <button onClick={() => removeBulkRow(i)} disabled={bulkRows.length <= 1}
                        className="w-6 h-6 rounded-lg bg-white border border-gray-200 text-gray-400 hover:bg-red-500 hover:text-white hover:border-red-500 flex items-center justify-center transition-all text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed"
                      >&times;</button>
                    </div>

                    {/* Fields grid - responsive layout */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {/* Item name - full width */}
                      <div className="col-span-2">
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Name *</label>
                        <input type="text" placeholder="Item name" value={row.name}
                          onChange={e => handleBulkRowChange(i, 'name', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-400 text-sm font-medium"
                        />
                      </div>

                      {/* Category */}
                      <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Category</label>
                        <select value={row.category_id} onChange={e => handleBulkRowChange(i, 'category_id', e.target.value)}
                          className="w-full px-2 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-400 text-xs font-medium">
                          {state.categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                        </select>
                      </div>

                      {/* Quantity */}
                      <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Qty</label>
                        <input type="number" min="1" value={row.quantity}
                          onChange={e => handleBulkRowChange(i, 'quantity', parseInt(e.target.value) || 1)}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-400 text-sm font-bold text-center"
                        />
                      </div>

                      {/* Expiry Date */}
                      <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Expiry</label>
                        <input type="date" value={row.expiry_date}
                          onChange={e => handleBulkRowChange(i, 'expiry_date', e.target.value)}
                          className="w-full px-2 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-400 text-xs"
                        />
                      </div>

                      {/* Notes - spans 3 columns on desktop, 2 on mobile */}
                      <div className="col-span-2 sm:col-span-4">
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Notes</label>
                        <input type="text" placeholder="Optional notes..." value={row.notes}
                          onChange={e => handleBulkRowChange(i, 'notes', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-400 text-sm font-medium"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button onClick={addBulkRow} className="w-full py-2.5 border-2 border-dashed border-gray-200 rounded-lg sm:rounded-xl text-sm font-bold text-gray-400 hover:border-indigo-300 hover:text-indigo-500 transition-colors">
                + Add Another Row
              </button>

              <div className="flex gap-2 sm:gap-3 pt-3 sm:pt-4 border-t border-gray-100">
                <button onClick={() => setShowBulkAdd(false)} className="flex-1 px-3 sm:px-5 py-2.5 sm:py-3 border border-gray-200 rounded-lg sm:rounded-xl font-bold text-gray-500 hover:bg-gray-50 transition-colors text-xs sm:text-sm">Cancel</button>
                <button onClick={handleBulkAddSubmit} disabled={bulkSubmitting || completeRowCount === 0}
                  className="flex-1 px-3 sm:px-5 py-2.5 sm:py-3 bg-emerald-600 text-white rounded-lg sm:rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-100 transition-all active:scale-[0.98] text-xs sm:text-sm disabled:opacity-50">
                  {bulkSubmitting ? 'Adding...' : completeRowCount === 0 ? 'Add Items' : `Add ${completeRowCount} Item${completeRowCount > 1 ? 's' : ''}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== BULK EDIT MODAL ==================== */}
      {showBulkEdit && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowBulkEdit(false)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 z-10 bg-white p-4 border-b border-gray-100 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-black text-gray-800">Bulk Edit Items</h3>
                <p className="text-xs text-gray-400 mt-0.5">Search items, add them below, edit their details, and save all at once</p>
              </div>
              <button onClick={() => setShowBulkEdit(false)} className="text-gray-400 hover:text-gray-600 text-xl w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">&times;</button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1">
              {/* Search bar + Filters */}
              <div className="space-y-3">
                {/* Search bar */}
                <div className="relative">
                  <input
                    ref={bulkEditSearchRef}
                    type="text"
                    placeholder="Search items to edit..."
                    value={bulkEditSearch}
                    onChange={e => setBulkEditSearch(e.target.value)}
                    onFocus={() => setBulkEditSearchFocused(true)}
                    onBlur={() => setTimeout(() => setBulkEditSearchFocused(false), 200)}
                    className="w-full pl-10 pr-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-400 outline-none font-medium"
                  />
                  <span className="absolute left-3.5 top-3.5 text-amber-400 text-sm">&#128269;</span>

                {/* Search dropdown results */}
                {bulkEditSearchFocused && bulkEditSearchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-10 max-h-[240px] overflow-y-auto">
                    {bulkEditSearchResults.map(item => {
                      const locName = item.locations?.name || state.locations.find(l => l.location_id === item.location_id)?.name || '';
                      const catName = item.categories?.name || state.categories.find(c => c.category_id === item.category_id)?.name || '';
                      return (
                        <button
                          key={item.item_id}
                          onClick={() => addItemToBulkEdit(item)}
                          className="w-full px-4 py-3 flex items-center justify-between hover:bg-amber-50 transition-colors text-left border-b border-gray-50 last:border-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-gray-800 truncate">{item.name}</p>
                            <p className="text-[11px] text-gray-400">
                              {catName} &middot; {locName?.split(',')[0]} &middot; Qty: {item.quantity}
                            </p>
                          </div>
                          <span className="shrink-0 ml-3 px-2.5 py-1 bg-amber-100 text-amber-700 rounded-lg text-[10px] font-black uppercase">Add</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {bulkEditSearchFocused && bulkEditSearchResults.length === 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-10 px-4 py-6 text-center">
                    <p className="text-sm text-gray-400">No items found matching the filters</p>
                  </div>
                )}
              </div>

              {/* Filters */}
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={filterBulkEditLoc}
                  onChange={e => setFilterBulkEditLoc(e.target.value)}
                  className="w-full px-2 py-2 bg-white border border-amber-100 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-[11px] font-bold shadow-sm"
                >
                  <option value="all">All Locations</option>
                  {state.locations.map(l => <option key={l.location_id} value={l.location_id}>{l.name.split(',')[0]}</option>)}
                </select>

                <select
                  value={filterBulkEditCat}
                  onChange={e => setFilterBulkEditCat(e.target.value)}
                  className="w-full px-2 py-2 bg-white border border-amber-100 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-[11px] font-bold shadow-sm"
                >
                  <option value="all">All Categories</option>
                  {state.categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                </select>

                <select
                  value={filterBulkEditStatus}
                  onChange={e => setFilterBulkEditStatus(e.target.value)}
                  className="w-full px-2 py-2 bg-white border border-amber-100 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-[11px] font-bold shadow-sm"
                >
                  <option value="all">All Items</option>
                  <option value="available">Available</option>
                  <option value="outofstock">Out of Stock</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              </div>

              {/* Editable rows */}
              {bulkEditRows.length === 0 ? (
                <div className="py-12 text-center border-2 border-dashed border-gray-200 rounded-2xl">
                  <p className="text-gray-400 font-medium text-sm">Search and select items above to start editing</p>
                  <p className="text-gray-300 text-xs mt-1">Items will appear here with their current values</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
                  {bulkEditRows.map((row, i) => (
                    <div key={row.item_id} className="bg-gray-50 border border-gray-100 rounded-xl p-4 space-y-3 relative group">
                      {/* Header: item identity + remove */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-black">{i + 1}</span>
                          <span className="text-[10px] font-bold text-gray-400 uppercase">{row.location_name?.split(',')[0]}</span>
                        </div>
                        <button
                          onClick={() => removeBulkEditRow(i)}
                          className="w-7 h-7 rounded-lg bg-white border border-gray-200 text-gray-400 hover:bg-red-500 hover:text-white hover:border-red-500 flex items-center justify-center transition-all text-sm"
                        >&times;</button>
                      </div>

                      {/* Editable fields */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="col-span-2">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Name</label>
                          <input type="text" value={row.name}
                            onChange={e => updateBulkEditRow(i, 'name', e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-sm font-medium"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Category</label>
                          <select value={row.category_id} onChange={e => updateBulkEditRow(i, 'category_id', e.target.value)}
                            className="w-full px-2 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-xs font-medium">
                            {state.categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Quantity</label>
                          <input type="number" min="0" value={row.quantity}
                            onChange={e => updateBulkEditRow(i, 'quantity', parseInt(e.target.value) || 0)}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-sm font-bold text-center"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Expiry</label>
                          <input type="date" value={row.expiry_date}
                            onChange={e => updateBulkEditRow(i, 'expiry_date', e.target.value)}
                            className="w-full px-2 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-xs"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-3">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 block">Notes</label>
                          <input type="text" value={row.notes} placeholder="Optional notes..."
                            onChange={e => updateBulkEditRow(i, 'notes', e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-400 text-sm font-medium"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-3 pt-3 border-t border-gray-100">
                <button onClick={() => setShowBulkEdit(false)} className="flex-1 px-5 py-3 border border-gray-200 rounded-xl font-bold text-gray-500 hover:bg-gray-50 transition-colors text-sm">Cancel</button>
                <button
                  onClick={handleBulkEditSubmit}
                  disabled={bulkSubmitting || bulkEditRows.length === 0 || !hasBulkEditChanges}
                  className="flex-1 px-5 py-3 bg-amber-600 text-white rounded-xl font-bold hover:bg-amber-700 shadow-lg shadow-amber-100 transition-all active:scale-[0.98] text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {bulkSubmitting ? 'Saving...' : `Save ${bulkEditRows.length} Item(s)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-red-200 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300">
            {/* Accent bar */}
            <div className="h-1 bg-red-500" />

            <div className="p-6 sm:p-8">
              {/* Icon + Title */}
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 font-black text-2xl">
                  !
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-lg sm:text-xl text-red-700">Delete {deleteConfirm.type === 'item' ? 'Item' : 'Category'}?</p>
                </div>
              </div>

              {/* Message */}
              <p className="text-sm text-gray-600 leading-relaxed mb-6 ml-16">
                Are you sure you want to delete <span className="font-black">"{deleteConfirm.name}"</span>? This action cannot be undone.
              </p>

              {/* Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-3 rounded-lg font-black text-red-700 bg-red-50 hover:bg-red-100 transition-all active:scale-[0.98] text-sm sm:text-base border border-red-200"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (!deleteConfirm) return;
                    try {
                      if (deleteConfirm.type === 'item') {
                        await onDeleteItem(deleteConfirm.id);
                        notify('success', 'Item Deleted', `"${deleteConfirm.name}" has been removed`);
                      } else {
                        // For category, we'll handle it in Categories.tsx
                        // Just close this modal and let Categories handle the delete
                      }
                      setDeleteConfirm(null);
                    } catch (error: any) {
                      notify('error', 'Failed to Delete', error.message);
                    }
                  }}
                  className="flex-1 px-4 py-3 rounded-lg font-black text-white bg-red-500 hover:bg-red-600 transition-all active:scale-[0.98] text-sm sm:text-base"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Inventory;
