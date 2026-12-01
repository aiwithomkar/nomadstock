
import React from 'react';
import { UserRole } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  userName: string;
  role: UserRole;
  currentTab: string;
  setTab: (tab: string) => void;
  onLogout: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, userName, role, currentTab, setTab, onLogout }) => {
  const navItems = [
    { id: 'dashboard', label: 'Home', icon: '📊', roles: ['Owner', 'Agent'] },
    { id: 'inventory', label: 'Items', icon: '📦', roles: ['Owner', 'Agent'] },
    { id: 'transfers', label: 'Move', icon: '🔄', roles: ['Owner', 'Agent'] },
    { id: 'logs', label: 'History', icon: '📝', roles: ['Owner', 'Agent'] },
    { id: 'categories', label: 'Tags', icon: '🏷️', roles: ['Owner', 'Agent'] },
    { id: 'travel', label: 'Travel', icon: '✈️', roles: ['Owner', 'Agent'] },
  ];

  const visibleNavItems = navItems.filter(item => item.roles.includes(role));

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-slate-50/50 pb-[4.5rem] md:pb-0 font-sans selection:bg-indigo-100 selection:text-indigo-600">
      {/* Sidebar - Hidden on mobile */}
      <aside className="hidden md:flex w-72 bg-white/80 backdrop-blur-xl border-r border-slate-200 flex-col sticky top-0 h-screen z-20">
        <div className="p-8">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center text-xl shadow-lg shadow-indigo-200">📦</div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Nomad<span className="text-indigo-600">Stock</span>
            </h1>
          </div>
          <p className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-black ml-13">Inventory Tracker</p>
        </div>

        <nav className="flex-1 px-4 py-2 space-y-1">
          {visibleNavItems.map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-3 px-5 py-4 rounded-[1.25rem] text-sm font-black transition-all group ${currentTab === item.id
                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-100 transform scale-[1.02]'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
            >
              <span className={`text-xl transition-transform duration-300 ${currentTab === item.id ? 'scale-110' : 'group-hover:scale-110'}`}>
                {item.icon}
              </span>
              {item.label}
              {currentTab === item.id && (
                <div className="ml-auto w-1.5 h-1.5 bg-white rounded-full shadow-[0_0_8px_white]"></div>
              )}
            </button>
          ))}
        </nav>

        <div className="p-6 border-t border-slate-100">
          <div className="bg-slate-50 rounded-[1.5rem] p-5 mb-4 border border-slate-100 shadow-inner">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Logged In As</p>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-blue-500 flex items-center justify-center text-xs text-white font-black">
                {userName.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-slate-800 truncate">{userName}</p>
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <p className="text-[10px] text-slate-500 font-bold uppercase">{role}</p>
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-xs font-black text-white bg-red-500 hover:bg-red-600 rounded-xl transition-all border border-red-600 shadow-md shadow-red-100 active:scale-95"
            title="Sign out"
          >
            🚪 SIGN OUT
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 md:hidden z-50 safe-area-bottom">
        <div className="flex justify-around items-stretch px-1 h-16">
          {visibleNavItems.map(item => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 transition-all relative ${isActive ? 'text-indigo-600' : 'text-slate-400 active:text-slate-600'}`}
              >
                {/* Active indicator line */}
                {isActive && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-indigo-600 rounded-full"></div>
                )}
                <span className={`text-lg transition-transform ${isActive ? 'scale-110' : ''}`}>{item.icon}</span>
                <span className={`text-[9px] font-bold leading-none ${isActive ? 'text-indigo-600 font-black' : 'text-slate-400'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 md:h-screen">
        {/* Mobile Header */}
        <header className="h-14 md:h-20 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 md:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-sm shadow-md shadow-indigo-100 shrink-0">📦</div>
            <div className="min-w-0">
              <h2 className="text-base md:text-xl font-black text-slate-800 tracking-tight truncate">
                {navItems.find(i => i.id === currentTab)?.label || 'Overview'}
              </h2>
              <div className="flex items-center gap-1.5 md:hidden">
                <span className="w-1 h-1 rounded-full bg-emerald-500"></span>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">{userName.split(' ')[0]} &middot; {role}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 md:gap-6">
            <div className="hidden lg:flex flex-col items-end">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Today's Date</span>
              <span className="text-xs font-bold text-slate-600">
                {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
            <button
              onClick={onLogout}
              className="md:hidden w-8 h-8 rounded-lg bg-red-500 text-white flex items-center justify-center text-sm hover:bg-red-600 active:scale-90 transition-all shrink-0 shadow-sm shadow-red-100"
              title="Sign out"
            >
              🚪
            </button>
            <div className="hidden md:flex w-10 h-10 rounded-2xl bg-slate-100 items-center justify-center text-slate-400 text-lg hover:bg-slate-200 transition-colors cursor-help">
              🔔
            </div>
          </div>
        </header>
        <div className="p-4 sm:p-6 md:p-10 flex-1 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
