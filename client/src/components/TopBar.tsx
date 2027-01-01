import React from 'react';
import { Cpu, Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { LocalAgentState } from '../hooks/useAgentStatus';

interface TopBarProps {
  title: string;
  sessionActive: boolean;
  agentStatus: LocalAgentState;
  dark: boolean;
  onToggleTheme: () => void;
  onOpenAgentWizard: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  sessionActive,
  agentStatus,
  dark,
  onToggleTheme,
  onOpenAgentWizard,
}) => (
  <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/80 px-6 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
    <h1 className="text-lg font-semibold tracking-tight">{title}</h1>

    <div className="flex items-center gap-3">
      <div
        className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:flex ${
          sessionActive
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
            : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
        }`}
      >
        {sessionActive ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
        {sessionActive ? 'QR Session Active' : 'QR Session Paused'}
      </div>

      <button
        onClick={onOpenAgentWizard}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
          agentStatus === 'connected'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
            : agentStatus === 'disconnected'
              ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
        }`}
      >
        <Cpu className="h-3.5 w-3.5" />
        {agentStatus === 'connected'
          ? 'Agent Connected'
          : agentStatus === 'disconnected'
            ? 'Agent Disconnected'
            : 'Agent Not Installed'}
      </button>

      <button
        onClick={onToggleTheme}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        title="Toggle dark mode"
      >
        {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    </div>
  </header>
);
