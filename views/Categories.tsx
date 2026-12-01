
import React, { useState } from 'react';
import { AppState, Category } from '../types';
import { NotificationData } from '../components/Notification';

interface CategoriesProps {
  state: AppState;
  onAddCategory: (name: string) => Promise<Category>;
  onUpdateCategory: (id: string, name: string) => Promise<Category>;
  onDeleteCategory: (id: string) => Promise<void>;
  notify: (type: NotificationData['type'], title: string, message?: string) => void;
}

const Categories: React.FC<CategoriesProps> = ({ state, onAddCategory, onUpdateCategory, onDeleteCategory, notify }) => {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [originalEditingName, setOriginalEditingName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  // Lock body scroll when delete confirmation modal is open
  React.useEffect(() => {
    if (deleteConfirm) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [deleteConfirm]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    // Check duplicate
    if (state.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) {
      notify('warning', 'Duplicate', `Category "${name}" already exists`);
      return;
    }
    setSubmitting(true);
    try {
      await onAddCategory(name);
      setNewName('');
      notify('success', 'Category Added', `"${name}" is now available`);
    } catch (error: any) {
      notify('error', 'Failed to Add', error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.category_id);
    setEditingName(cat.name);
    setOriginalEditingName(cat.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
    setOriginalEditingName('');
  };

  const handleUpdate = async () => {
    if (!editingId) return;
    const name = editingName.trim();
    if (!name) return;
    if (state.categories.some(c => c.category_id !== editingId && c.name.toLowerCase() === name.toLowerCase())) {
      notify('warning', 'Duplicate', `Category "${name}" already exists`);
      return;
    }
    setSubmitting(true);
    try {
      await onUpdateCategory(editingId, name);
      cancelEdit();
      notify('success', 'Category Updated', `Renamed to "${name}"`);
    } catch (error: any) {
      notify('error', 'Failed to Update', error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (cat: Category) => {
    const itemsUsing = state.items.filter(i => i.category_id === cat.category_id).length;
    if (itemsUsing > 0) {
      notify('warning', 'Cannot Delete', `"${cat.name}" is used by ${itemsUsing} item${itemsUsing > 1 ? 's' : ''}. Reassign them first.`);
      return;
    }
    setDeleteConfirm({ id: cat.category_id, name: cat.name });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    setDeletingId(deleteConfirm.id);
    try {
      await onDeleteCategory(deleteConfirm.id);
      notify('success', 'Category Deleted', `"${deleteConfirm.name}" has been removed`);
      setDeleteConfirm(null);
    } catch (error: any) {
      notify('error', 'Failed to Delete', error.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* Header */}
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Manage Categories</h2>
        <p className="text-sm text-slate-400 font-medium mt-1">Add, rename, or remove item categories</p>
      </div>

      {/* Add New Category */}
      <form onSubmit={handleAdd} className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Add New Category</label>
        <div className="flex gap-3">
          <input
            type="text"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="e.g. Kitchen, Toiletries, Gadgets..."
            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm"
          />
          <button
            type="submit"
            disabled={submitting || !newName.trim()}
            className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 shadow-md shadow-indigo-100 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            {submitting ? 'Adding...' : '+ Add'}
          </button>
        </div>
      </form>

      {/* Categories List */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">All Categories</h3>
          <span className="text-xs font-bold text-slate-400">{state.categories.length} total</span>
        </div>

        {state.categories.length === 0 ? (
          <div className="p-12 text-center text-slate-400 italic text-sm">
            No categories yet. Add your first one above.
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {state.categories.map(cat => {
              const itemCount = state.items.filter(i => i.category_id === cat.category_id).length;
              const isEditing = editingId === cat.category_id;
              const isDeleting = deletingId === cat.category_id;

              return (
                <div key={cat.category_id} className="px-5 py-4 flex items-center gap-4 hover:bg-slate-50/50 transition-colors group">
                  {isEditing ? (
                    /* Edit Mode */
                    <div className="flex-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editingName}
                        onChange={e => setEditingName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleUpdate();
                          if (e.key === 'Escape') cancelEdit();
                        }}
                        autoFocus
                        className="px-2.5 py-1.5 bg-white border-2 border-indigo-300 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-xs w-32 sm:w-auto sm:flex-1"
                      />
                      <button
                        onClick={handleUpdate}
                        disabled={submitting || !editingName.trim() || editingName.trim() === originalEditingName.trim()}
                        className="px-2.5 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-50 shrink-0"
                      >
                        Save
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="px-2.5 py-1.5 bg-slate-100 text-slate-500 rounded-lg text-xs font-bold hover:bg-slate-200 transition-all active:scale-95 shrink-0"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    /* Display Mode */
                    <>
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                        <span className="text-xs font-black text-indigo-500">{cat.name.charAt(0).toUpperCase()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-800">{cat.name}</p>
                        <p className="text-[10px] text-slate-400 font-semibold">
                          {itemCount} item{itemCount !== 1 ? 's' : ''} using this category
                        </p>
                      </div>

                      {/* Actions - always visible on mobile, hover on desktop */}
                      <div className="flex items-center gap-2 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={() => startEdit(cat)}
                          className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-200 rounded-lg transition-all active:scale-95 text-sm"
                          title="Rename"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleDelete(cat)}
                          disabled={isDeleting}
                          className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 text-red-400 hover:bg-red-500 hover:text-white hover:border-red-500 rounded-lg transition-all active:scale-95 text-sm disabled:opacity-50"
                          title={itemCount > 0 ? `Cannot delete: ${itemCount} items use this` : 'Delete'}
                        >
                          🗑️
                        </button>
                      </div>

                      {/* Item count badge - always visible */}
                      <span className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-black ${itemCount > 0 ? 'bg-slate-100 text-slate-600' : 'bg-slate-50 text-slate-300'}`}>
                        {itemCount}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Info card */}
      <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <span className="text-lg mt-0.5">&#9432;</span>
          <div>
            <p className="text-sm font-bold text-amber-800">About Deleting Categories</p>
            <p className="text-xs text-amber-600 mt-1 leading-relaxed">
              Categories that are currently assigned to inventory items cannot be deleted.
              Reassign or remove those items first, then delete the category.
            </p>
          </div>
        </div>
      </div>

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
                  <p className="font-black text-lg sm:text-xl text-red-700">Delete Category?</p>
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
                  onClick={confirmDelete}
                  disabled={deletingId === deleteConfirm.id}
                  className="flex-1 px-4 py-3 rounded-lg font-black text-white bg-red-500 hover:bg-red-600 transition-all active:scale-[0.98] text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deletingId === deleteConfirm.id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Categories;
