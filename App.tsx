
import React, { useState, useCallback } from 'react';
import { useStore } from './store';
import { InventoryItem } from './types';
import Layout from './components/Layout';
import Dashboard from './views/Dashboard';
import Inventory from './views/Inventory';
import TravelIntel from './views/TravelIntel';
import Categories from './views/Categories';
import Notification, { NotificationData } from './components/Notification';

const App: React.FC = () => {
  const { state, loading, login, logout, addCategory, updateCategory, deleteCategory, addItem, bulkAddItems, updateItem, bulkUpdateItems, deleteItem, transferItem } = useStore();
  const [activeTab, setActiveTabState] = useState(() => localStorage.getItem('activeTab') || 'dashboard');

  const setActiveTab = (tab: string) => {
    localStorage.setItem('activeTab', tab);
    setActiveTabState(tab);
  };

  const [transferingItem, setTransferingItem] = useState<InventoryItem | null>(null);
  const [transferQty, setTransferQty] = useState(1);
  const [transferToLoc, setTransferToLoc] = useState('');
  const [notification, setNotification] = useState<NotificationData | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);


  const notify = useCallback((type: NotificationData['type'], title: string, message?: string) => {
    setNotification({ type, title, message });
  }, []);

  // Handle browser back button
  React.useEffect(() => {
    const handlePopState = () => {
      if (activeTab === 'dashboard') {
        // Already on home, show exit confirmation
        setShowExitConfirm(true);
      } else {
        // Not on home, go back to home
        setActiveTab('dashboard');
        // Push state to allow another back press
        window.history.pushState(null, '', window.location.href);
      }
    };

    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', handlePopState);

    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeTab]);

  // Lock body scroll when any modal is open
  React.useEffect(() => {
    const hasOpenModal = transferingItem || showExitConfirm;
    if (hasOpenModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [transferingItem, showExitConfirm]);

  const handleExitConfirm = () => {
    setShowExitConfirm(false);
    window.history.back();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/20 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/20 blur-[120px] rounded-full"></div>

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-24 h-24 mb-8 relative">
            <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-3xl animate-pulse"></div>
            <div className="absolute inset-0 border-t-4 border-indigo-500 rounded-3xl animate-spin shadow-[0_0_15px_rgba(99,102,241,0.5)]"></div>
            <div className="absolute inset-0 flex items-center justify-center text-4xl">📦</div>
          </div>
          <h2 className="text-white text-3xl font-black tracking-tighter mb-2">NOMADSTOCK</h2>
          <div className="flex items-center gap-2">
            <div className="h-1 w-12 bg-indigo-500 rounded-full animate-pulse"></div>
            <p className="text-indigo-300/60 text-xs font-black uppercase tracking-[0.3em]">Loading your things...</p>
            <div className="h-1 w-12 bg-indigo-500 rounded-full animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!state.currentUser) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6 relative overflow-hidden font-sans">
        <div className="absolute top-0 left-0 w-full h-full opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#4f46e5 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>

        <div className="w-full max-w-md relative">
          <div className="absolute -top-20 -left-20 w-64 h-64 bg-indigo-100 rounded-full blur-3xl opacity-60"></div>
          <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-blue-100 rounded-full blur-3xl opacity-60"></div>

          <div className="bg-white/80 backdrop-blur-2xl rounded-[2.5rem] p-10 shadow-[0_20px_50px_rgba(0,0,0,0.08)] border border-white/50 relative overflow-hidden">
            <div className="text-center mb-10">
              <div className="inline-flex items-center justify-center w-24 h-24 bg-indigo-600 rounded-[2rem] text-5xl mb-6 shadow-xl shadow-indigo-200 transform hover:scale-105 transition-transform duration-500">
                📦
              </div>
              <h1 className="text-4xl font-black text-slate-900 mb-2 tracking-tight">NomadStock</h1>
              <p className="text-slate-500 font-medium">Your Personal Inventory Helper</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-px flex-1 bg-slate-100"></div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Who are you?</span>
                <div className="h-px flex-1 bg-slate-100"></div>
              </div>

              {state.users.map(user => (
                <button
                  key={user.user_id}
                  onClick={() => login(user)}
                  className="w-full flex items-center justify-between px-6 py-5 bg-white hover:bg-indigo-600 border border-slate-100 hover:border-indigo-600 rounded-3xl transition-all group shadow-sm hover:shadow-xl hover:shadow-indigo-100 active:scale-[0.98]"
                >
                  <div className="text-left">
                    <p className="font-black text-slate-800 group-hover:text-white transition-colors">{user.full_name}</p>
                    <p className="text-xs text-slate-400 group-hover:text-indigo-100 font-bold uppercase tracking-tighter">{user.role}</p>
                  </div>
                  <div className="w-10 h-10 bg-slate-50 group-hover:bg-white/20 rounded-xl flex items-center justify-center group-hover:translate-x-1 transition-all">
                    <span className="text-xl group-hover:text-white transition-colors">→</span>
                  </div>
                </button>
              ))}

              {state.users.length === 0 && (
                <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                  <p className="text-slate-400 text-sm font-bold italic">Establishing connection...</p>
                </div>
              )}
            </div>

            <div className="mt-12 text-center">
              <span className="px-4 py-2 bg-slate-50 text-slate-400 text-[10px] font-black rounded-full uppercase tracking-tighter shadow-inner border border-slate-100">
                Two-location demo • Store Tracker
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleTransferRequest = (item: InventoryItem) => {
    setTransferingItem(item);
    setTransferQty(1);
    const otherLoc = state.locations.find(l => l.location_id !== item.location_id);
    setTransferToLoc(otherLoc?.location_id || '');
  };

  const executeTransfer = async () => {
    if (transferingItem && transferQty > 0 && transferToLoc) {
      try {
        const destName = state.locations.find(l => l.location_id === transferToLoc)?.name || 'destination';
        await transferItem(transferingItem.item_id, transferQty, transferToLoc);
        setTransferingItem(null);
        notify('success', 'Transfer Complete', `${transferQty} unit(s) of "${transferingItem.name}" moved to ${destName}`);
      } catch (error: any) {
        notify('error', 'Transfer Failed', error.message);
      }
    }
  };

  return (
    <Layout
      userName={state.currentUser.full_name}
      role={state.currentUser.role}
      currentTab={activeTab}
      setTab={setActiveTab}
      onLogout={logout}
    >
      <Notification notification={notification} onClose={() => setNotification(null)} />

      {activeTab === 'dashboard' && <Dashboard state={state} setTab={setActiveTab} />}

      {activeTab === 'inventory' && (
        <Inventory
          state={state}
          onUpdateQty={(id, q) => updateItem(id, { quantity: q })}
          onAddItem={addItem}
          onBulkAddItems={bulkAddItems}
          onUpdateItem={updateItem}
          onBulkUpdateItems={bulkUpdateItems}
          onDeleteItem={deleteItem}
          onTransfer={handleTransferRequest}
          notify={notify}
        />
      )}

      {activeTab === 'transfers' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm text-center">
            <h3 className="text-2xl font-bold text-gray-800 mb-2">Move Items</h3>
            <p className="text-gray-500 mb-8">You can move items between your locations by clicking the "Move" button on any item in your list.</p>
            <button
              onClick={() => setActiveTab('inventory')}
              className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-2xl shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
            >
              Go to My Items to Move Stock
            </button>
          </div>

          <div className="space-y-4">
            <h4 className="text-lg font-bold text-gray-800">How it works</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-6 bg-blue-50 border border-blue-100 rounded-2xl">
                <p className="text-xs font-bold text-blue-400 uppercase mb-1">Stock Update</p>
                <p className="text-sm text-blue-700">Stock is removed from the current location as soon as you confirm the move.</p>
              </div>
              <div className="p-6 bg-green-50 border border-green-100 rounded-2xl">
                <p className="text-xs font-bold text-green-400 uppercase mb-1">New Location</p>
                <p className="text-sm text-green-700">If the item isn't at the new location yet, it will be added there automatically.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="space-y-4">
          {/* Mobile Logs View */}
          <div className="md:hidden space-y-3">
            {state.transferLogs.length === 0 ? (
              <div className="bg-white p-12 text-center text-gray-400 italic rounded-2xl border border-dashed border-gray-200">
                No transfer logs recorded yet.
              </div>
            ) : (
              state.transferLogs.map(log => (
                <div key={log.transfer_id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
                  <div className="flex justify-between items-start">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-tight">{new Date(log.transferred_at).toLocaleString()}</p>
                      <p className="font-bold text-gray-800 truncate">{log.item_name || 'Unknown Item'}</p>
                    </div>
                    <div className="shrink-0 bg-indigo-50 text-indigo-600 px-3 py-1 rounded-lg font-black text-sm">
                      {log.quantity_moved}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 bg-gray-50 p-2 rounded-xl">
                    <div className="flex-1 text-center">
                      <p className="text-[10px] font-black text-gray-400 uppercase">From</p>
                      <p className="text-xs font-bold text-gray-700 truncate">{state.locations.find(l => l.location_id === log.from_location_id)?.name.split(',')[0]}</p>
                    </div>
                    <div className="text-indigo-300">➡️</div>
                    <div className="flex-1 text-center">
                      <p className="text-[10px] font-black text-gray-400 uppercase">To</p>
                      <p className="text-xs font-bold text-gray-900 truncate">{state.locations.find(l => l.location_id === log.to_location_id)?.name.split(',')[0]}</p>
                    </div>
                  </div>
                  <p className="text-[10px] text-gray-400 italic">Performed by: {log.performed_by || 'System'}</p>
                </div>
              ))
            )}
          </div>

          {/* Desktop Logs View */}
          <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Timestamp</th>
                  <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Item</th>
                  <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase text-center">Qty</th>
                  <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Movement</th>
                  <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {state.transferLogs.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic">No transfer logs recorded yet.</td></tr>
                ) : (
                  state.transferLogs.map(log => (
                    <tr key={log.transfer_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm text-gray-500">{new Date(log.transferred_at).toLocaleString()}</td>
                      <td className="px-6 py-4 font-semibold text-gray-800">{log.item_name || 'Unknown Item'}</td>
                      <td className="px-6 py-4 text-center font-bold text-indigo-600">{log.quantity_moved}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <span className="text-gray-400 uppercase">{state.locations.find(l => l.location_id === log.from_location_id)?.name.split(',')[0]}</span>
                          <span className="text-indigo-300">➜</span>
                          <span className="text-gray-800 uppercase">{state.locations.find(l => l.location_id === log.to_location_id)?.name.split(',')[0]}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">{log.performed_by || 'System'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'categories' && (
        <Categories
          state={state}
          onAddCategory={addCategory}
          onUpdateCategory={updateCategory}
          onDeleteCategory={deleteCategory}
          notify={notify}
        />
      )}

      {activeTab === 'travel' && <TravelIntel state={state} />}

      {/* Transfer Modal */}
      {transferingItem && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md z-[60] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 max-h-[85vh] flex flex-col">
            <div className="sticky top-0 z-10 bg-white p-3 sm:p-4 border-b border-gray-100 flex justify-between items-start gap-2">
              <h3 className="text-base sm:text-lg font-black text-gray-800">Move Item</h3>
              <button onClick={() => setTransferingItem(null)} className="shrink-0 text-gray-400 hover:text-gray-600 text-lg w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">&times;</button>
            </div>
            <div className="p-3 sm:p-5 space-y-3 sm:space-y-4 overflow-y-auto">
              <div className="bg-indigo-50 p-3 sm:p-4 rounded-xl border border-indigo-100">
                <p className="text-[9px] sm:text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-0.5">Moving</p>
                <p className="text-base sm:text-lg font-black text-indigo-900 line-clamp-2">{transferingItem.name}</p>
                <div className="mt-2 inline-flex items-center px-2 sm:px-3 py-1 bg-white rounded-lg text-[10px] sm:text-xs font-bold text-indigo-600 border border-indigo-100 italic">
                  Available: {transferingItem.quantity} units
                </div>
              </div>

              <div>
                <label className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Destination</label>
                <select
                  value={transferToLoc}
                  onChange={e => setTransferToLoc(e.target.value)}
                  className="w-full px-3 sm:px-4 py-2 sm:py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-xs sm:text-sm"
                >
                  {state.locations.filter(l => l.location_id !== transferingItem.location_id).map(l => (
                    <option key={l.location_id} value={l.location_id}>{l.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 block">Quantity</label>
                <div className="flex items-center gap-2 sm:gap-3">
                  <button
                    onClick={() => setTransferQty(Math.max(1, transferQty - 1))}
                    className="w-10 sm:w-12 h-10 sm:h-12 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center text-lg hover:bg-white active:scale-95 transition-all shadow-sm"
                  >
                    ➖
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={transferingItem.quantity}
                    value={transferQty}
                    onChange={e => setTransferQty(Math.min(transferingItem.quantity, Math.max(1, parseInt(e.target.value) || 0)))}
                    className="flex-1 h-10 sm:h-12 px-3 sm:px-4 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 font-black text-center text-sm sm:text-base"
                  />
                  <button
                    onClick={() => setTransferQty(Math.min(transferingItem.quantity, transferQty + 1))}
                    className="w-10 sm:w-12 h-10 sm:h-12 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center text-lg hover:bg-white active:scale-95 transition-all shadow-sm"
                  >
                    ➕
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setTransferingItem(null)}
                  className="flex-1 px-4 sm:px-5 py-2 sm:py-2.5 border border-gray-200 rounded-lg font-bold text-gray-500 hover:bg-gray-50 transition-colors text-xs sm:text-sm"
                >
                  Discard
                </button>
                <button
                  onClick={executeTransfer}
                  className="flex-1 px-4 sm:px-5 py-2 sm:py-2.5 bg-indigo-600 text-white rounded-lg font-black hover:bg-indigo-700 shadow-md shadow-indigo-100 transition-all active:scale-[0.98] text-xs sm:text-sm"
                >
                  Move
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Exit Confirmation Modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-amber-200 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300">
            {/* Accent bar */}
            <div className="h-1 bg-amber-500" />

            <div className="p-6 sm:p-8">
              {/* Icon + Title */}
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 font-black text-2xl">
                  !
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-lg sm:text-xl text-amber-700">Exit App?</p>
                </div>
              </div>

              {/* Message */}
              <p className="text-sm text-gray-600 leading-relaxed mb-6 ml-16">Are you sure you want to exit NomadStock?</p>

              {/* Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowExitConfirm(false)}
                  className="flex-1 px-4 py-3 rounded-lg font-black text-amber-700 bg-amber-50 hover:bg-amber-100 transition-all active:scale-[0.98] text-sm sm:text-base border border-amber-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExitConfirm}
                  className="flex-1 px-4 py-3 rounded-lg font-black text-white bg-amber-500 hover:bg-amber-600 transition-all active:scale-[0.98] text-sm sm:text-base"
                >
                  Exit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </Layout>
  );
};

export default App;
