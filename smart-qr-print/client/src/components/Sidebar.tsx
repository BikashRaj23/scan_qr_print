import React from 'react';
import {
  History,
  LayoutDashboard,
  ListChecks,
  Printer,
  QrCode,
  Settings,
} from 'lucide-react';

export type NavTab = 'dashboard' | 'queue' | 'printers' | 'history' | 'settings';

interface SidebarProps {
  active: NavTab;
  onSelect: (tab: NavTab) => void;
  pendingCount: number;
}

const ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'queue', label: 'Print Queue', icon: ListChecks },
  { id: 'printers', label: 'Printers', icon: Printer },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({ active, onSelect, pendingCount }) => (
  <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
    <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5 dark:border-slate-800">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-indigo-600">
        <QrCode className="h-5 w-5" />
      </div>
      <div>
        <div className="text-sm font-semibold tracking-tight">Smart QR Print</div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">Wireless Kiosk</div>
      </div>
    </div>

    <nav className="flex-1 space-y-1 p-3">
      {ITEMS.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            onClick={() => onSelect(id)}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'bg-slate-900 text-white dark:bg-indigo-600'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-4 w-4" />
              {label}
            </span>
            {id === 'queue' && pendingCount > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>

    <div className="border-t border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
      Scan QR → Upload → Approve → Print
    </div>
  </aside>
);
