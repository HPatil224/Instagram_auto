import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { LeadItem, LeadStatus } from '../types';

interface LeadsViewProps {
  onOpenChat: (conversationId: string) => void;
}

const STAGE_META: Record<
  LeadStatus,
  { label: string; next?: LeadStatus; nextLabel?: string; badge: string; accent: string }
> = {
  new: {
    label: 'New Inquiries',
    next: 'contacted',
    nextLabel: 'Mark Contacted →',
    badge: 'bg-purple-50 text-[#833AB4]',
    accent: 'border-t-[#833AB4]',
  },
  contacted: {
    label: 'Counseling / Contacted',
    next: 'enrolled',
    nextLabel: 'Mark Enrolled →',
    badge: 'bg-pink-50 text-[#E1306C]',
    accent: 'border-t-[#E1306C]',
  },
  enrolled: {
    label: 'Enrolled',
    badge: 'bg-emerald-50 text-emerald-700',
    accent: 'border-t-emerald-500',
  },
};

export function LeadsView({ onOpenChat }: LeadsViewProps) {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'pipeline' | 'table'>('pipeline');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadLeads() {
    setLoading(true);
    try {
      const res = await api.getLeads('all');
      setLeads(res.leads);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLeads();
  }, []);

  const counts = useMemo(() => {
    return {
      total: leads.length,
      new: leads.filter((l) => l.status === 'new').length,
      contacted: leads.filter((l) => l.status === 'contacted').length,
      enrolled: leads.filter((l) => l.status === 'enrolled').length,
    };
  }, [leads]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (viewMode === 'table' && statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (l.name ?? '').toLowerCase().includes(q) ||
        (l.username ?? '').toLowerCase().includes(q) ||
        (l.phone ?? '').toLowerCase().includes(q) ||
        (l.email ?? '').toLowerCase().includes(q) ||
        (l.interest ?? '').toLowerCase().includes(q)
      );
    });
  }, [leads, statusFilter, viewMode, search]);

  async function handleStatusChange(id: string, status: LeadStatus) {
    const res = await api.updateLead(id, { status });
    setLeads((prev) => prev.map((l) => (l._id === id ? { ...l, ...res.lead } : l)));
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Student <span className="ig-text-gradient">Admissions Pipeline</span>
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Move students smoothly from Instagram DM inquiries through counseling to enrollment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-white p-1 studio-card">
            <button
              onClick={() => setViewMode('pipeline')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                viewMode === 'pipeline'
                  ? 'ig-gradient text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pipeline Flow
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                viewMode === 'table'
                  ? 'ig-gradient text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Table View
            </button>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, batch..."
            className="w-full sm:w-64 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-900 placeholder-slate-400 focus:border-[#E1306C] focus:outline-none"
          />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Leads', val: counts.total, bg: 'bg-[#833AB4]' },
          { label: 'New Inquiries', val: counts.new, bg: 'bg-[#C13584]' },
          { label: 'Contacted', val: counts.contacted, bg: 'bg-[#E1306C]' },
          { label: 'Enrolled', val: counts.enrolled, bg: 'bg-emerald-500' },
        ].map((k) => (
          <div key={k.label} className="studio-card rounded-2xl p-4 flex items-center gap-3.5">
            <div
              className={`h-10 w-10 rounded-full ${k.bg} text-white flex items-center justify-center text-sm font-extrabold`}
            >
              {k.val}
            </div>
            <p className="text-xs font-bold text-slate-700">{k.label}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="studio-card rounded-2xl p-12 text-center text-xs font-medium text-slate-500">
          Loading student pipeline...
        </div>
      ) : viewMode === 'pipeline' ? (
        /* Interactive 3-Stage Flow Board */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {(['new', 'contacted', 'enrolled'] as const).map((stageKey) => {
            const meta = STAGE_META[stageKey];
            const items = filtered.filter((l) => l.status === stageKey);
            return (
              <section
                key={stageKey}
                className={`studio-card rounded-2xl border-t-4 ${meta.accent} p-4 space-y-3`}
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                    {meta.label}
                  </h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                    {items.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                      No leads in this stage
                    </div>
                  ) : (
                    items.map((lead) => (
                      <div
                        key={lead._id}
                        className="rounded-xl bg-slate-50/90 border border-slate-100 p-4 space-y-2.5 hover:bg-white hover:shadow-sm transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {lead.name || 'Unnamed Inquiry'}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500">
                              {lead.username ? `@${lead.username}` : lead.igScopedUserId}
                            </p>
                          </div>
                          {lead.interest && (
                            <span className="rounded-lg bg-pink-50 px-2 py-0.5 text-[10px] font-bold text-[#E1306C]">
                              {lead.interest}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-600 space-y-0.5">
                          {lead.phone && <p className="font-mono font-semibold">{lead.phone}</p>}
                          {lead.email && <p className="truncate">{lead.email}</p>}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                          <button
                            onClick={() => onOpenChat(lead.conversationId)}
                            className="text-xs font-bold text-[#833AB4] hover:underline"
                          >
                            Open DM
                          </button>
                          {meta.next && (
                            <button
                              onClick={() => void handleStatusChange(lead._id, meta.next!)}
                              className="rounded-lg ig-gradient px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-110 transition"
                            >
                              {meta.nextLabel}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* Table Mode */
        <div className="space-y-3">
          <div className="inline-flex rounded-xl bg-white p-1 studio-card">
            {(['all', 'new', 'contacted', 'enrolled'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3.5 py-1 text-xs font-bold capitalize transition ${
                  statusFilter === st ? 'ig-gradient text-white' : 'text-slate-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="studio-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Student</th>
                    <th className="px-6 py-3.5">Contact</th>
                    <th className="px-6 py-3.5">Interest</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Thread</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                        No matching leads.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((lead) => (
                      <tr key={lead._id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5">
                          <p className="font-bold text-slate-900">
                            {lead.name || 'Unnamed Inquiry'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {lead.username ? `@${lead.username}` : lead.igScopedUserId}
                          </p>
                        </td>
                        <td className="px-6 py-3.5">
                          <p className="font-mono font-semibold text-slate-800">
                            {lead.phone || '—'}
                          </p>
                          <p className="text-slate-500">{lead.email || '—'}</p>
                        </td>
                        <td className="px-6 py-3.5 font-bold text-[#E1306C]">
                          {lead.interest || '—'}
                        </td>
                        <td className="px-6 py-3.5">
                          <select
                            value={lead.status}
                            onChange={(e) =>
                              void handleStatusChange(lead._id, e.target.value as LeadStatus)
                            }
                            className={`rounded-full px-3 py-1 text-xs font-bold capitalize cursor-pointer focus:outline-none ${STAGE_META[lead.status].badge}`}
                          >
                            <option value="new">new</option>
                            <option value="contacted">contacted</option>
                            <option value="enrolled">enrolled</option>
                          </select>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            onClick={() => onOpenChat(lead.conversationId)}
                            className="rounded-lg bg-purple-50 px-3 py-1.5 font-bold text-[#833AB4] hover:bg-[#833AB4] hover:text-white transition"
                          >
                            Open Chat &rarr;
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
