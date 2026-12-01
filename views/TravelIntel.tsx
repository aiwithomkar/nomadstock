import React, { useState, useMemo } from 'react';
import { AppState, InventoryItem } from '../types';

interface TravelIntelProps {
  state: AppState;
}

const TravelIntel: React.FC<TravelIntelProps> = ({ state }) => {
  const [fromLoc, setFromLoc] = useState(state.locations[0]?.location_id || '');
  const [toLoc, setToLoc] = useState(state.locations[1]?.location_id || '');

  const { items, locations } = state;

  const analysis = useMemo(() => {
    if (!fromLoc || !toLoc) return null;

    const sourceItems = items.filter(i => i.location_id === fromLoc && i.quantity > 0);
    const destItems = items.filter(i => i.location_id === toLoc);

    const missingAtDest = sourceItems.filter(s => {
      const atDest = destItems.find(d => d.name.toLowerCase() === s.name.toLowerCase());
      return !atDest || atDest.quantity <= 0;
    });

    const expiringSoon = destItems.filter(d => {
      if (!d.expiry_date || d.quantity <= 0) return false;
      const daysLeft = (new Date(d.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return daysLeft > 0 && daysLeft <= 30;
    });

    const sourceCats = new Set(sourceItems.map(i => i.categories?.name || 'Uncategorized'));
    const destCats = new Set(destItems.filter(i => i.quantity > 0).map(i => i.categories?.name || 'Uncategorized'));
    const catGaps = Array.from(sourceCats).filter(c => !destCats.has(c));

    // Group missing items by category
    const groupedByCategory = missingAtDest.reduce((acc: any, item) => {
      const cat = item.categories?.name || 'Uncategorized';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(item);
      return acc;
    }, {});

    return { missingAtDest, expiringSoon, catGaps, groupedByCategory };
  }, [fromLoc, toLoc, items]);

  const swapLocations = () => {
    const temp = fromLoc;
    setFromLoc(toLoc);
    setToLoc(temp);
  };

  const toLocName = locations.find(l => l.location_id === toLoc)?.name.split(',')[0];
  const fromLocName = locations.find(l => l.location_id === fromLoc)?.name.split(',')[0];

  return (
    <div className="w-full space-y-4 sm:space-y-6 md:space-y-8 pb-8">
      {/* Travel Helper Card */}
      <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 md:p-8 text-white shadow-xl shadow-indigo-200">
        <h2 className="text-lg sm:text-xl md:text-2xl font-black mb-3 sm:mb-4 md:mb-6">🧳 Travel Helper</h2>
        <div className="space-y-2 sm:space-y-3 md:space-y-4">
          {/* From Location */}
          <div>
            <label className="text-[9px] sm:text-[10px] font-black text-indigo-200 uppercase tracking-widest mb-1.5 block">Moving From</label>
            <select
              value={fromLoc}
              onChange={e => setFromLoc(e.target.value)}
              className="w-full bg-white text-gray-900 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-sm sm:text-base font-bold outline-none focus:ring-2 focus:ring-indigo-300 shadow-sm"
            >
              {locations.map(l => <option key={l.location_id} value={l.location_id}>{l.name}</option>)}
            </select>
          </div>

          {/* Swap Button */}
          <div className="flex justify-center py-1">
            <button
              onClick={swapLocations}
              className="w-10 sm:w-12 h-10 sm:h-12 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-all shadow-lg active:scale-90 border-2 border-white/30 text-lg sm:text-xl"
            >
              ⇅
            </button>
          </div>

          {/* To Location */}
          <div>
            <label className="text-[9px] sm:text-[10px] font-black text-indigo-200 uppercase tracking-widest mb-1.5 block">Moving To</label>
            <select
              value={toLoc}
              onChange={e => setToLoc(e.target.value)}
              className="w-full bg-white text-gray-900 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-sm sm:text-base font-bold outline-none focus:ring-2 focus:ring-indigo-300 shadow-sm"
            >
              {locations.map(l => <option key={l.location_id} value={l.location_id}>{l.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {!analysis ? (
        <div className="text-center py-8 sm:py-12 text-gray-400 italic text-sm">Select where you are moving between to see what's missing.</div>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {/* Missing Items Section */}
          {analysis.missingAtDest.length > 0 && (
            <div className="bg-white rounded-2xl border border-red-100 shadow-sm overflow-hidden">
              <div className="bg-red-50 border-b border-red-100 px-4 sm:px-6 py-3 sm:py-4 flex items-center gap-2">
                <span className="text-lg sm:text-xl">🚨</span>
                <h3 className="font-black text-red-700 text-sm sm:text-base">Missing in {toLocName}</h3>
                <span className="ml-auto bg-red-600 text-white text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full">{analysis.missingAtDest.length} Item{analysis.missingAtDest.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="p-0">
                {Object.entries(analysis.groupedByCategory).map(([category, items]: [string, any]) => (
                  <div key={category} className="border-b border-gray-50 last:border-b-0">
                    <div className="px-4 sm:px-6 py-2 bg-gray-50/50">
                      <p className="text-[10px] sm:text-xs font-black text-gray-400 uppercase tracking-widest">{category}</p>
                    </div>
                    <div className="space-y-0 divide-y divide-gray-50">
                      {items.map((item: InventoryItem) => (
                        <div key={item.item_id} className="px-4 sm:px-6 py-3 sm:py-4 flex items-start justify-between gap-3 hover:bg-gray-50/50 transition-colors">
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-gray-900 text-sm sm:text-base truncate">{item.name}</p>
                            <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5">{locations.find(l => l.location_id === item.location_id)?.name?.split(',')[0]} • {item.quantity} units</p>
                          </div>
                          <div className="shrink-0 bg-red-100 text-red-700 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-black whitespace-nowrap">NOT IN</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Expiring Soon Section */}
          {analysis.expiringSoon.length > 0 && (
            <div className="bg-white rounded-2xl border border-amber-100 shadow-sm overflow-hidden">
              <div className="bg-amber-50 border-b border-amber-100 px-4 sm:px-6 py-3 sm:py-4 flex items-center gap-2">
                <span className="text-lg sm:text-xl">⏰</span>
                <h3 className="font-black text-amber-700 text-sm sm:text-base">Expiring Soon in {toLocName}</h3>
                <span className="ml-auto bg-amber-600 text-white text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full">{analysis.expiringSoon.length} Item{analysis.expiringSoon.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="divide-y divide-gray-50">
                {analysis.expiringSoon.map(item => (
                  <div key={item.item_id} className="px-4 sm:px-6 py-3 sm:py-4 flex items-start justify-between gap-3 hover:bg-amber-50/50 transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-gray-900 text-sm sm:text-base">{item.name}</p>
                      <p className="text-[10px] sm:text-xs text-amber-600 mt-0.5">Expires: {new Date(item.expiry_date!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                    </div>
                    <div className="shrink-0 bg-amber-100 text-amber-700 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-black whitespace-nowrap">USE SOON</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Categories Empty Section */}
          {analysis.catGaps.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="bg-gray-50 border-b border-gray-200 px-4 sm:px-6 py-3 sm:py-4 flex items-center gap-2">
                <span className="text-lg sm:text-xl">📁</span>
                <h3 className="font-black text-gray-700 text-sm sm:text-base">Empty Categories in {toLocName}</h3>
              </div>
              <div className="px-4 sm:px-6 py-4 flex flex-wrap gap-2">
                {analysis.catGaps.map(cat => (
                  <span key={cat} className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-full text-[10px] sm:text-xs font-bold border border-gray-200">
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Summary & Suggestion */}
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl border border-indigo-200 p-4 sm:p-6">
            <h3 className="font-black text-indigo-900 mb-2 text-sm sm:text-base flex items-center gap-2">
              💡 Our Recommendation
            </h3>
            <p className="text-sm text-indigo-800 leading-relaxed">
              {analysis.missingAtDest.length > 0 || analysis.catGaps.length > 0 || analysis.expiringSoon.length > 0 ? (
                <>
                  Move <span className="font-black">{analysis.missingAtDest.length} item{analysis.missingAtDest.length !== 1 ? 's' : ''}</span> from {fromLocName} to {toLocName}. 
                  {analysis.catGaps.length > 0 && <> Focus on <span className="font-black">{analysis.catGaps.join(', ')}</span> categories which have zero stock.</>}
                  {analysis.expiringSoon.length > 0 && <> Also use or check <span className="font-black">{analysis.expiringSoon.length} item{analysis.expiringSoon.length !== 1 ? 's' : ''}</span> that are expiring soon.</>}
                </>
              ) : (
                "✅ Your destination is well-stocked! You're ready to travel."
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default TravelIntel;
