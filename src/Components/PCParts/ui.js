// Shared look of the PC parts showcase: one place for the button, chip and card styles.

export const VIEWER_SIZE = 'min-h-[320px] md:min-h-[480px]';

export const cartButtonClass = (enabled) => `block w-full rounded-xl border py-2 text-center text-[11px] font-bold tracking-wide transition-all active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 md:text-xs ${
  enabled
    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-200 hover:border-indigo-700 hover:bg-indigo-700 dark:border-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400'
    : 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 dark:border-(--border) dark:bg-zinc-900/50 dark:text-zinc-600'
}`;

export const viewButtonClass = 'block w-full rounded-xl border border-indigo-200 bg-(--surface) py-2 text-center text-[11px] font-bold tracking-wide text-indigo-600 transition-all hover:border-indigo-400 hover:bg-indigo-50 active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:hover:bg-indigo-950/40 md:text-xs';

export const chipClass = (active) => `rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
  active
    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
    : 'border-border bg-(--surface) text-foreground hover:border-indigo-300'
}`;

export const cardClass = (selected) => `group flex flex-col overflow-hidden rounded-2xl border bg-(--surface) transition-all duration-300 ${
  selected ? 'border-indigo-500 ring-2 ring-indigo-500/30' : 'border-border hover:border-indigo-300'
}`;

export const listRowClass = (selected) => `flex w-full items-baseline justify-between gap-3 rounded-lg py-1.5 pr-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 ${
  selected
    ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
    : 'text-foreground hover:bg-(--surface-alt)'
}`;
