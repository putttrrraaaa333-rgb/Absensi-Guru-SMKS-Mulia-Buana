import React from 'react';
import { Link2 } from 'lucide-react';

export type ActiveTab = 'abs' | 'tdk' | 'bln' | 'sheet';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onCopyShareLink: () => void;
  pendingSyncCount: number;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'abs', label: 'Absensi Jam' },
  { id: 'tdk', label: 'Tidak Hadir' },
  { id: 'bln', label: 'Rekap Bulanan' },
  { id: 'sheet', label: 'Spreadsheet' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onCopyShareLink,
  pendingSyncCount,
}) => {
  return (
    <header className="no-print border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
        <a
          href="/absensigurusmksmuliabuana"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('abs');
          }}
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100 sm:text-lg"
        >
          absensigurusmksmuliabuana
        </a>

        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-blue-700 font-semibold dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {item.id === 'sheet' && pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-blue-700 dark:bg-blue-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onCopyShareLink}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Bagikan Link</span>
          </button>
        </div>
      </div>

      {/* Compact single-row mobile navigation */}
      <nav
        aria-label="Navigasi seluler"
        className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 text-xs font-medium dark:border-slate-800"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                active
                  ? 'text-blue-700 font-semibold dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
              {item.id === 'sheet' && pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
