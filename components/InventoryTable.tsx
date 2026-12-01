
import React from 'react';
import { InventoryItem, UserRole, Location } from '../types';

interface InventoryTableProps {
  items: InventoryItem[];
  locations: Location[];
  role: UserRole;
  onUpdate: (id: string, qty: number) => void;
  onDelete?: (id: string) => void;
  onTransfer: (item: InventoryItem) => void;
  onEdit: (item: InventoryItem) => void;
}

const InventoryTable: React.FC<InventoryTableProps> = ({ items, locations, role, onUpdate, onDelete, onTransfer, onEdit }) => {
  const getLocationName = (id: string) => locations.find(l => l.location_id === id)?.name || 'Unknown';

  const isExpired = (date?: string) => {
    if (!date) return false;
    return new Date(date).getTime() < Date.now();
  };

  return (
    <div className="space-y-4">
      {/* Mobile Card Layout */}
      <div className="md:hidden space-y-2">
        {items.length === 0 ? (
          <div className="bg-white/60 backdrop-blur-sm p-8 sm:p-12 text-center text-gray-400 italic rounded-2xl border border-dashed border-gray-200">
            No items found matching your criteria.
          </div>
        ) : (
          items.map((item) => (
            <div key={item.item_id} className="group bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm border border-slate-100 hover:shadow-md hover:shadow-indigo-50/50 transition-all duration-200 relative overflow-hidden">
              {/* Top Section: Icon, Info, Expiry */}
              <div className="flex gap-3 sm:gap-4 relative z-10">
                {/* Icon + Qty Badge */}
                <div className="relative shrink-0">
                  <div className="w-12 sm:w-16 h-12 sm:h-16 rounded-xl sm:rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-100 flex items-center justify-center text-lg sm:text-2xl">
                    📦
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 sm:w-8 sm:h-8 bg-white rounded-lg sm:rounded-xl shadow-md border border-slate-100 flex items-center justify-center text-xs sm:text-sm font-black text-indigo-600">
                    {item.quantity}
                  </div>
                </div>

                {/* Name, Category, Location */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                  <span className="inline-block px-1.5 sm:px-2 py-0.5 rounded text-[8px] sm:text-[9px] font-black uppercase tracking-widest bg-indigo-50 text-indigo-500 max-w-fit">
                    {item.categories?.name || 'Uncategorized'}
                  </span>
                  <h3 className="text-sm sm:text-base font-black text-slate-800 leading-tight truncate">{item.name}</h3>
                  <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-slate-400">
                    <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-emerald-400"></span>
                    <span className="truncate">{item.locations?.name || getLocationName(item.location_id)}</span>
                  </div>
                </div>

                {/* Expiry Info - Moved to right */}
                <div className="flex flex-col gap-0.5 text-right shrink-0">
                  {item.expiry_date ? (
                    <span className={`text-[9px] sm:text-[10px] font-bold ${isExpired(item.expiry_date) ? 'text-red-500' : 'text-slate-400'}`}>
                      {isExpired(item.expiry_date) ? '⚠️ EXPIRED' : `Exp: ${new Date(item.expiry_date).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}`}
                    </span>
                  ) : (
                    <span className="text-[9px] sm:text-[10px] font-bold text-slate-300">No Expiry</span>
                  )}
                  <span className="text-[8px] sm:text-[10px] text-slate-400">by {item.users?.full_name?.split(' ')[0] || 'System'}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-2.5 sm:mt-4 flex gap-1.5 sm:gap-2 pt-2.5 sm:pt-3 border-t border-slate-50 relative z-10">
                <button onClick={() => onEdit(item)} className="flex-1 h-8 sm:h-10 flex items-center justify-center bg-slate-50 border border-slate-100 rounded-lg sm:rounded-xl text-slate-500 hover:text-indigo-600 hover:border-indigo-100 hover:bg-indigo-50 transition-all active:scale-90 text-sm" title="Edit">✏️ Edit</button>
                <button onClick={() => onTransfer(item)} className="flex-1 h-8 sm:h-10 flex items-center justify-center bg-indigo-600 rounded-lg sm:rounded-xl text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-200 hover:bg-indigo-700 transition-all active:scale-90" title="Transfer">🔄 Move</button>
                {onDelete && (
                  <button
                    onClick={() => onDelete(item.item_id)}
                    className="h-8 sm:h-10 w-8 sm:w-10 flex items-center justify-center bg-red-50 border border-red-100 rounded-lg sm:rounded-xl text-red-400 hover:bg-red-500 hover:text-white transition-all active:scale-90"
                    title="Delete"
                  >🗑️</button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table Layout */}
      <div className="hidden md:block bg-white/80 backdrop-blur-md rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Item</th>
                <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</th>
                <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Location</th>
                <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Qty</th>
                <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Expiry</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 italic">No items found matching your criteria.</td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.item_id} className="hover:bg-slate-50/60 transition-all group">
                    <td className="px-6 py-3.5">
                      <div>
                        <div className="font-bold text-slate-800 group-hover:text-indigo-600 transition-colors text-sm">{item.name}</div>
                        <span className="text-[10px] text-slate-400 italic">@{item.users?.full_name?.split(' ')[0] || 'System'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wide bg-slate-100 text-slate-600">
                        {item.categories?.name || 'N/A'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                        <span className="text-sm font-semibold text-slate-700">
                          {item.locations?.name?.split(',')[0] || getLocationName(item.location_id).split(',')[0]}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-flex items-center justify-center min-w-[2.5rem] h-8 px-2.5 bg-slate-800 text-white rounded-lg text-sm font-black">
                        {item.quantity}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {item.expiry_date ? (
                        <span className={`text-xs font-semibold ${isExpired(item.expiry_date) ? 'text-red-500' : 'text-slate-500'}`}>
                          {isExpired(item.expiry_date) ? 'Expired' : new Date(item.expiry_date).toLocaleDateString()}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-300 uppercase">N/A</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button onClick={() => onEdit(item)} className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-200 rounded-lg transition-all active:scale-95 text-sm" title="Edit">✏️</button>
                        <button onClick={() => onTransfer(item)} className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 text-indigo-600 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 rounded-lg transition-all active:scale-95 text-sm" title="Transfer">🔄</button>
                        {onDelete && (
                          <button
                            onClick={() => onDelete(item.item_id)}
                            className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 text-red-400 hover:bg-red-500 hover:text-white hover:border-red-500 rounded-lg transition-all active:scale-95 text-sm"
                            title="Delete"
                          >🗑️</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default InventoryTable;
