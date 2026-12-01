
import React, { useState, useMemo } from 'react';
import { AppState, InventoryItem, Category, Location } from '../types';

interface DashboardProps {
  state: AppState;
  setTab: (tab: string) => void;
}

type DrillDownView =
  | { type: 'none' }
  | { type: 'location'; id: string }
  | { type: 'category'; id: string }
  | { type: 'expired' }
  | { type: 'outOfStock' };

const getTimeAgo = (dateStr: string): string => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
};

const Dashboard: React.FC<DashboardProps> = ({ state, setTab }) => {
  const { items, locations, currentUser, categories } = state;
  const isOwner = currentUser?.role === 'Owner';

  const [drillDown, setDrillDown] = useState<DrillDownView>({ type: 'none' });
  const now = Date.now();

  // Lock body scroll when drill-down modal is open
  React.useEffect(() => {
    if (drillDown.type !== 'none') {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [drillDown]);

  const stats = useMemo(() => {
    const locStats = locations.reduce((acc, loc) => {
      const locItems = items.filter(i => i.location_id === loc.location_id);
      acc[loc.location_id] = {
        itemCount: locItems.length,
        totalQty: locItems.reduce((sum, i) => sum + i.quantity, 0),
        items: locItems
      };
      return acc;
    }, {} as Record<string, { itemCount: number; totalQty: number; items: InventoryItem[] }>);

    const catStats = categories.reduce((acc, cat) => {
      const catItems = items.filter(i => i.category_id === cat.category_id);
      acc[cat.category_id] = {
        itemCount: catItems.length,
        totalQty: catItems.reduce((sum, i) => sum + i.quantity, 0),
        items: catItems
      };
      return acc;
    }, {} as Record<string, { itemCount: number; totalQty: number; items: InventoryItem[] }>);

    return { locStats, catStats };
  }, [items, locations, categories]);

  const renderItemTable = (filteredItems: InventoryItem[], title: string) => (
    <div className="bg-white rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm md:overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col md:min-h-[50vh]">
      {/* Header with back button */}
      <div className="px-4 py-4 md:px-10 md:py-8 bg-slate-50/50 border-b border-slate-100 flex items-center gap-3 sticky top-0 z-10 backdrop-blur-md">
        <button
          onClick={() => setDrillDown({ type: 'none' })}
          className="w-9 h-9 md:w-10 md:h-10 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-900 hover:text-white transition-all shadow-sm active:scale-95 shrink-0"
        >
          <span className="text-sm">&larr;</span>
        </button>
        <div className="min-w-0 flex-1">
          <h4 className="text-lg md:text-2xl font-black text-slate-900 tracking-tighter truncate">{title}</h4>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{filteredItems.length} items</p>
        </div>
      </div>

      {/* Mobile view for drill-down */}
      <div className="md:hidden p-3 space-y-2">
        {filteredItems.length === 0 ? (
          <div className="py-8 text-center text-gray-400 italic text-sm">No items found.</div>
        ) : (
          filteredItems.map(item => (
            <div key={item.item_id} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex justify-between items-center">
              <div className="min-w-0 flex-1 pr-3">
                <p className="font-bold text-gray-900 truncate text-sm">{item.name}</p>
                <p className="text-[10px] font-medium text-gray-500 uppercase">{item.categories?.name} &middot; {item.locations?.name?.split(',')[0]}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className={`text-lg font-black ${item.quantity <= 0 ? 'text-red-500' : 'text-gray-900'}`}>{item.quantity}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop view for drill-down */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-gray-50/50 border-b border-gray-100">
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Item</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Category</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Location</th>
              <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase text-center">Qty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filteredItems.length === 0 ? (
              <tr><td colSpan={4} className="px-6 py-8 text-center text-gray-400 italic">No items found.</td></tr>
            ) : (
              filteredItems.map(item => (
                <tr key={item.item_id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{item.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{item.categories?.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {item.locations?.name || locations.find(l => l.location_id === item.location_id)?.name || 'Unknown'}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`font-bold ${item.quantity <= 0 ? 'text-red-500' : 'text-gray-900'}`}>
                      {item.quantity}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderOwnerDashboard = () => (
    <div className="space-y-12">
      {/* Strategic Overview Section */}
      <div className="bg-slate-900 rounded-[3rem] p-10 text-white relative overflow-hidden shadow-2xl shadow-indigo-200 group">
        <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-indigo-500/10 rounded-full -mr-40 -mt-40 blur-[100px] animate-pulse"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full -ml-20 -mb-20 blur-[100px]"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <div className="flex items-center gap-3 mb-4">
              <span className="px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-[10px] font-black tracking-[0.2em] text-indigo-300 uppercase">System Ready</span>
            </div>
            <h3 className="text-3xl font-black tracking-tighter mb-4">Travel Checklist & Out of Stock Items</h3>
            <p className="text-indigo-100/70 text-lg font-medium leading-relaxed">
              You have {items.filter(i => i.quantity <= 0).length} items that are currently out of stock.
              Check your things in East and West before you travel.
            </p>
          </div>
          <button
            onClick={() => setTab('travel')}
            className="shrink-0 bg-white text-slate-900 px-10 py-5 rounded-2xl font-black text-sm tracking-tight hover:bg-slate-50 transition-all hover:scale-105 active:scale-95 shadow-xl shadow-white/5"
          >
            Plan My Travel ✈️
          </button>
        </div>
      </div>

      {/* Terminal Rooms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 md:gap-10">
        {locations.map((loc, index) => {
          const isWest = loc.name.toLowerCase().includes('west');
          return (
            <div
              key={loc.location_id}
              onClick={() => setDrillDown({ type: 'location', id: loc.location_id })}
              className={`group relative h-[22rem] md:h-[32rem] rounded-[2rem] md:rounded-[3.5rem] overflow-hidden cursor-pointer transition-all duration-700 hover:shadow-[0_40px_80px_rgba(0,0,0,0.12)] active:scale-[0.98] border border-slate-100 ${index === 0 ? 'bg-gradient-to-br from-white to-slate-50' : 'bg-gradient-to-bl from-white to-slate-50'
                }`}
            >
              {/* Background Geometric Decor */}
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                <div className={`absolute top-0 right-0 w-96 h-96 rounded-full blur-3xl -mr-20 -mt-20 ${isWest ? 'bg-orange-100/40' : 'bg-emerald-100/40'}`}></div>
                <div className={`absolute bottom-0 left-0 w-80 h-80 rounded-full blur-3xl -ml-20 -mb-20 ${isWest ? 'bg-indigo-100/40' : 'bg-blue-100/40'}`}></div>
              </div>

              <div className="relative h-full p-6 md:p-12 flex flex-col justify-between z-10">
                <div className="flex justify-between items-start">
                  <div className={`w-14 h-14 md:w-20 md:h-20 rounded-2xl md:rounded-3xl flex items-center justify-center text-2xl md:text-4xl shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:rotate-6 ${isWest ? 'bg-slate-900 text-white shadow-slate-200' : 'bg-indigo-600 text-white shadow-indigo-100'
                    }`}>
                    {isWest ? '🏢' : '🏔️'}
                  </div>
                  <div className="bg-white/80 backdrop-blur-md px-4 py-2 md:px-6 md:py-3 rounded-xl md:rounded-2xl border border-slate-100 shadow-sm">
                    <span className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Safe Storage</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-[12px] font-black text-indigo-500 uppercase tracking-[0.4em] mb-3">Storage Location</h4>
                  <h2 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tighter mb-4 md:mb-6">{loc.name.split(',')[0]}</h2>

                  <div className="flex gap-6 md:gap-8 items-center mb-5 md:mb-8">
                    <div className="flex flex-col">
                      <span className="text-2xl md:text-3xl font-black text-slate-900">{stats.locStats[loc.location_id]?.itemCount || 0}</span>
                      <span className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">Type of Items</span>
                    </div>
                    <div className="w-px h-8 md:h-10 bg-slate-200"></div>
                    <div className="flex flex-col">
                      <span className="text-2xl md:text-3xl font-black text-slate-900">{stats.locStats[loc.location_id]?.totalQty || 0}</span>
                      <span className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Quantity</span>
                    </div>
                  </div>

                  <button className="w-full py-3.5 md:py-5 bg-slate-900 text-white rounded-xl md:rounded-2xl font-black text-sm tracking-tight transition-all duration-500 group-hover:bg-indigo-600 group-hover:translate-y-[-4px] shadow-xl active:scale-95">
                    See All Items ➜
                  </button>
                </div>
              </div>

              {/* Architecture Line Overlay */}
              <div className="absolute top-0 right-0 p-6 md:p-12 pointer-events-none opacity-10 group-hover:opacity-20 transition-opacity">
                <svg width="200" height="200" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M0 1H199V200" stroke="currentColor" strokeWidth="2" />
                  <path d="M40 40H199V200" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                </svg>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderAgentDashboard = () => {
    const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

    const expiredItems = items.filter(i => i.expiry_date && new Date(i.expiry_date).getTime() < now);
    const expiringSoonItems = items.filter(i => {
      if (!i.expiry_date) return false;
      const exp = new Date(i.expiry_date).getTime();
      return exp >= now && exp <= now + THIRTY_DAYS;
    });
    const outOfStock = items.filter(i => i.quantity <= 0);
    const lowStock = items.filter(i => i.quantity === 1);

    const totalAlerts = expiredItems.length + expiringSoonItems.length + outOfStock.length;

    return (
      <div className="space-y-8">

        {/* ── Stat Cards Row ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Items</p>
            <p className="text-3xl font-black text-slate-900 tracking-tighter">{items.length}</p>
            <p className="text-xs text-slate-400 font-semibold mt-1">across {locations.length} locations</p>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Units</p>
            <p className="text-3xl font-black text-indigo-600 tracking-tighter">{items.reduce((s, i) => s + i.quantity, 0)}</p>
            <p className="text-xs text-slate-400 font-semibold mt-1">in stock right now</p>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Transfers</p>
            <p className="text-3xl font-black text-emerald-600 tracking-tighter">{state.transferLogs.length}</p>
            <p className="text-xs text-slate-400 font-semibold mt-1">total movements</p>
          </div>
          <div className={`border rounded-2xl p-5 shadow-sm ${totalAlerts > 0 ? 'bg-red-50 border-red-100' : 'bg-white border-slate-100'}`}>
            <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${totalAlerts > 0 ? 'text-red-500' : 'text-slate-400'}`}>Alerts</p>
            <p className={`text-3xl font-black tracking-tighter ${totalAlerts > 0 ? 'text-red-600' : 'text-slate-900'}`}>{totalAlerts}</p>
            <p className={`text-xs font-semibold mt-1 ${totalAlerts > 0 ? 'text-red-400' : 'text-slate-400'}`}>{totalAlerts > 0 ? 'need attention' : 'all clear'}</p>
          </div>
        </div>

        {/* ── Alerts Section ── */}
        {totalAlerts > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-1 w-8 bg-red-500 rounded-full"></div>
              <h3 className="text-xs font-black text-red-500 uppercase tracking-widest">Action Required</h3>
            </div>

            {/* Expired Items */}
            {expiredItems.length > 0 && (
              <div className="bg-red-50 border border-red-100 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-red-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                    <span className="text-xs font-black text-red-700 uppercase tracking-wide">Expired Items ({expiredItems.length})</span>
                  </div>
                  <button onClick={() => setDrillDown({ type: 'expired' })} className="text-[10px] font-black text-red-500 uppercase tracking-widest hover:text-red-700 transition-colors">View All &rarr;</button>
                </div>
                <div className="divide-y divide-red-100/60">
                  {expiredItems.slice(0, 4).map(item => (
                    <div key={item.item_id} className="px-5 py-3 flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-red-800 truncate">{item.name}</p>
                        <p className="text-[10px] text-red-500 font-semibold">{item.locations?.name?.split(',')[0]} &middot; Expired {new Date(item.expiry_date!).toLocaleDateString()}</p>
                      </div>
                      <span className="shrink-0 ml-3 px-2.5 py-1 bg-red-200/60 text-red-700 rounded-lg text-[10px] font-black uppercase">Expired</span>
                    </div>
                  ))}
                  {expiredItems.length > 4 && (
                    <div className="px-5 py-2 text-center">
                      <span className="text-[10px] font-bold text-red-400">+ {expiredItems.length - 4} more expired items</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Expiring Soon */}
            {expiringSoonItems.length > 0 && (
              <div className="bg-amber-50 border border-amber-100 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-amber-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    <span className="text-xs font-black text-amber-700 uppercase tracking-wide">Expiring Within 30 Days ({expiringSoonItems.length})</span>
                  </div>
                </div>
                <div className="divide-y divide-amber-100/60">
                  {expiringSoonItems.slice(0, 4).map(item => {
                    const daysLeft = Math.ceil((new Date(item.expiry_date!).getTime() - now) / (24 * 60 * 60 * 1000));
                    return (
                      <div key={item.item_id} className="px-5 py-3 flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-amber-800 truncate">{item.name}</p>
                          <p className="text-[10px] text-amber-600 font-semibold">{item.locations?.name?.split(',')[0]} &middot; Qty: {item.quantity}</p>
                        </div>
                        <span className="shrink-0 ml-3 px-2.5 py-1 bg-amber-200/60 text-amber-700 rounded-lg text-[10px] font-black">{daysLeft}d left</span>
                      </div>
                    );
                  })}
                  {expiringSoonItems.length > 4 && (
                    <div className="px-5 py-2 text-center">
                      <span className="text-[10px] font-bold text-amber-400">+ {expiringSoonItems.length - 4} more</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Out of Stock */}
            {outOfStock.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                    <span className="text-xs font-black text-slate-700 uppercase tracking-wide">Out of Stock ({outOfStock.length})</span>
                  </div>
                  <button onClick={() => setDrillDown({ type: 'outOfStock' })} className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-700 transition-colors">View All &rarr;</button>
                </div>
                <div className="divide-y divide-slate-100">
                  {outOfStock.slice(0, 4).map(item => (
                    <div key={item.item_id} className="px-5 py-3 flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-700 truncate">{item.name}</p>
                        <p className="text-[10px] text-slate-400 font-semibold">{item.locations?.name?.split(',')[0]} &middot; {item.categories?.name}</p>
                      </div>
                      <span className="shrink-0 ml-3 px-2.5 py-1 bg-slate-200 text-slate-600 rounded-lg text-[10px] font-black uppercase">0 units</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Low Stock Warning ── */}
        {lowStock.length > 0 && (
          <div className="bg-orange-50 border border-orange-100 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-orange-400"></span>
              <span className="text-xs font-black text-orange-600 uppercase tracking-wide">Low Stock &mdash; Only 1 Left ({lowStock.length})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStock.map(item => (
                <span key={item.item_id} className="px-3 py-1.5 bg-white border border-orange-200 rounded-lg text-xs font-semibold text-orange-700">
                  {item.name} <span className="text-orange-400 font-medium">&middot; {item.locations?.name?.split(',')[0]}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Location Overview ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {locations.map(loc => {
            const locStat = stats.locStats[loc.location_id];
            const locExpired = (locStat?.items || []).filter(i => i.expiry_date && new Date(i.expiry_date).getTime() < now).length;
            const locOutOfStock = (locStat?.items || []).filter(i => i.quantity <= 0).length;
            const isWest = loc.name.toLowerCase().includes('west');
            return (
              <div
                key={loc.location_id}
                onClick={() => setDrillDown({ type: 'location', id: loc.location_id })}
                className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group"
              >
                <div className={`px-6 py-5 border-b border-slate-100 flex items-center justify-between ${isWest ? 'bg-gradient-to-r from-orange-50/50 to-white' : 'bg-gradient-to-r from-emerald-50/50 to-white'}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${isWest ? 'bg-orange-100' : 'bg-emerald-100'}`}>
                      {isWest ? '🏢' : '🏔️'}
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-slate-900 tracking-tight">{loc.name.split(',')[0]}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{loc.country}</p>
                    </div>
                  </div>
                  <span className="text-xs font-black text-slate-400 group-hover:text-indigo-600 transition-colors">View &rarr;</span>
                </div>

                <div className="p-5">
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="text-center">
                      <p className="text-xl font-black text-slate-900">{locStat?.itemCount || 0}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">Items</p>
                    </div>
                    <div className="text-center border-x border-slate-100">
                      <p className="text-xl font-black text-indigo-600">{locStat?.totalQty || 0}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">Units</p>
                    </div>
                    <div className="text-center">
                      <p className={`text-xl font-black ${locExpired + locOutOfStock > 0 ? 'text-red-500' : 'text-emerald-600'}`}>{locExpired + locOutOfStock}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">Issues</p>
                    </div>
                  </div>

                  {/* Top 3 items preview */}
                  <div className="space-y-1.5">
                    {locStat?.items.slice(0, 3).map(item => (
                      <div key={item.item_id} className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-lg">
                        <span className="text-xs font-semibold text-slate-600 truncate flex-1 mr-2">{item.name}</span>
                        <span className={`text-xs font-black shrink-0 ${item.quantity <= 0 ? 'text-red-500' : 'text-slate-800'}`}>{item.quantity}</span>
                      </div>
                    ))}
                    {(locStat?.itemCount || 0) > 3 && (
                      <p className="text-center text-[10px] font-bold text-slate-300 pt-1">+ {locStat!.itemCount - 3} more</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    );
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 ease-out">
      {drillDown.type === 'none' ? (
        <>
          <div className="mb-12">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-1 w-12 bg-indigo-600 rounded-full"></div>
              <p className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.3em]">Quick Overview</p>
            </div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tighter mb-2">
              Welcome, <span className="bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">{currentUser?.full_name.split(' ')[0]}</span>!
            </h1>
            <p className="text-slate-500 font-medium text-lg tracking-tight">
              {isOwner
                ? "Your inventory in West and East is up to date."
                : "Checking items in West and East storage."}
            </p>
          </div>

          {isOwner ? renderOwnerDashboard() : renderAgentDashboard()}
        </>
      ) : (
        <div className="fixed top-14 left-0 right-0 bottom-0 z-40 overflow-y-auto pb-[4.5rem] bg-slate-50/95 md:static md:inset-auto md:z-auto md:overflow-visible md:pb-0 md:bg-transparent animate-in fade-in slide-in-from-right-4 duration-500">
          {drillDown.type === 'location' ? (
            renderItemTable(
              stats.locStats[drillDown.id]?.items || [],
              `${locations.find(l => l.location_id === drillDown.id)?.name.split(',')[0]} Storage`
            )
          ) : drillDown.type === 'category' ? (
            renderItemTable(
              stats.catStats[drillDown.id]?.items || [],
              `Category: ${categories.find(c => c.category_id === drillDown.id)?.name}`
            )
          ) : drillDown.type === 'expired' ? (
            renderItemTable(
              items.filter(i => i.expiry_date && new Date(i.expiry_date).getTime() < now),
              'Expired Items'
            )
          ) : drillDown.type === 'outOfStock' ? (
            renderItemTable(
              items.filter(i => i.quantity <= 0),
              'Out of Stock Items'
            )
          ) : null}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
