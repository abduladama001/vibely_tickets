import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { downloadCsv, formatTimestamp } from '../../lib/format';
import { useVibely } from '../../lib/store';
import { DropdownSelect } from '../../components/DropdownSelect';

export const StaffAuditLogPage: React.FC = () => {
  const { db } = useVibely();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const actionTypes = useMemo(() => {
    const set = new Set(db.auditLogs.map((a) => a.action));
    return ['ALL', ...Array.from(set).sort()];
  }, [db.auditLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.auditLogs.filter((entry) => {
      if (actionFilter !== 'ALL' && entry.action !== actionFilter) return false;
      if (q) {
        return `${entry.action} ${entry.userEmail} ${entry.details}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [db.auditLogs, search, actionFilter]);

  const handleExport = () => {
    downloadCsv(
      'vibely-audit-log.csv',
      ['Timestamp', 'Action', 'Actor', 'Details'],
      filtered.map((a) => [a.createdAt, a.action, a.userEmail, a.details])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
            Audit log
          </h1>
          <p className="text-sm text-[#5A6270] mt-0.5">
            Immutable operational history across purchases, refunds, transfers, check-ins, and cancellations.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5C46] text-white text-xs font-bold hover:bg-[#074635] min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <div className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DDD7C9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#5A6270] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor email or event details…"
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <DropdownSelect
            ariaLabel="Filter by action"
            compact
            value={actionFilter}
            onChange={setActionFilter}
            menuAlign="right"
            className="w-full sm:w-56"
            options={actionTypes.map((type) => ({
              value: type,
              label: type === 'ALL' ? 'All actions' : type,
            }))}
          />
        </div>

        {/* Mobile stacked audit cards */}
        <div className="md:hidden divide-y divide-[#DDD7C9]">
          {filtered.length === 0 ? (
            <p className="py-10 px-4 text-center text-sm text-[#5A6270]">
              No audit entries match your filter.
            </p>
          ) : (
            filtered.map((entry) => (
              <div key={entry.id} className="p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#F7F5F0] text-[#14181F] font-mono text-[11px] font-bold">
                    {entry.action}
                  </span>
                  <span className="text-[#5A6270] tabular-nums">
                    {formatTimestamp(entry.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-[#14181F]">{entry.details}</p>
                <p className="font-semibold text-[#5A6270] truncate">{entry.userEmail}</p>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDD7C9] bg-[#FBF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5A6270]">
                <th className="py-3 px-6">Time</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-6">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7C9] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-[#5A6270]">
                    No audit entries match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FBF9F5]">
                    <td className="py-3.5 px-6 text-xs text-[#5A6270] whitespace-nowrap tabular-nums">
                      {formatTimestamp(entry.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-[#F7F5F0] text-[#14181F] font-mono text-[11px] font-bold whitespace-nowrap">
                        {entry.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#14181F] whitespace-nowrap">
                      {entry.userEmail}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-[#14181F]">{entry.details}</td>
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
