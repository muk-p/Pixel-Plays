"use client";

import { useState } from 'react';
import PcPartsManager from '@/Components/Manager/PcPartsManager';

export default function ManagerPcPartsPage() {
  const [search, setSearch] = useState('');

  return (
    <>
      <div className="mb-6 mt-6 max-w-md">
        <label htmlFor="pc-parts-search" className="sr-only">Search PC parts</label>
        <input
          id="pc-parts-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search PC parts..."
          className="w-full rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm shadow-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900/50"
        />
      </div>
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        <PcPartsManager search={search} />
      </div>
    </>
  );
}
