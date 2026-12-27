import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { LeadItem, LeadStatus } from '../types';

interface LeadsViewProps {
  onOpenChat: (conversationId: string) => void;
}

const STATUS_STYLE: Record<LeadStatus, string> = {
  new: 'bg-sky-50 text-sky-700 border-sky-200',
  contacted: 'bg-amber-50 text-amber-800 border-amber-200',
  enrolled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function LeadsView({ onOpenChat }: LeadsViewProps) {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'all'>('all');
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
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (l.name ?? '').toLowerCase().includes(q) ||
        (l.username ?? '').toLowerCase().includes(q) ||
        (l.phone ?? '').toLowerCase().includes(q) ||
        (l.email ?? '').toLowerCase().includes(q) ||
        (l.interest ?? '').toLowerCase().includes(q)
      );
    });
  }, [leads, statusFilter, search]);

  async function handleStatusChange(id: string, status: LeadStatus) {
    const res = await api.updateLead(id, { status });
    setLeads((prev) => prev.map((l) => (l._id === id ? { ...l, ...res.lead } : l)));
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-[#141413]">Student Pipeline</h1>
          <p className="text-xs text-[#6B6960] mt-1">
            Automatically captured from multi-turn Instagram DM conversations.
          </p>
        </div>
      </div>

      {/* Editorial KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Captured', value: counts.total, accent: 'border-t-[#141413]' },
          { label: 'New Inquiries', value: counts.new, accent: 'border-t-sky-500' },
          { label: 'Contacted', value: counts.contacted, accent: 'border-t-amber-500' },
          { label: 'Enrolled', value: counts.enrolled, accent: 'border-t-emerald-600' },
        ].map((card, i) => (
          <div
            key={card.label}
            style={{ animationDelay: `${i * 50}ms` }}
            className={`animate-fade-up rounded-2xl border border-[#E6E4DC] border-t-4 ${card.accent} bg-white p-5 shadow-studio transition-transform duration-200 hover:-translate-y-0.5`}
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#7A786F]">
              {card.label}
            </p>
            <p className="mt-2 font-display text-4xl text-[#141413]">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E6E4DC] bg-[#EFEDE6] p-1">
          {(['all', 'new', 'contacted', 'enrolled'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-all duration-200 ${
                statusFilter === st
                  ? 'bg-white text-[#141413] shadow-sm'
                  : 'text-[#6B6960] hover:text-[#141413]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, phone, email, batch..."
          className="w-full sm:w-72 rounded-full border border-[#E2E0D8] bg-white px-4 py-2 text-xs text-[#141413] placeholder-[#A3A096] shadow-sm focus:border-[#141413] focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="rounded-3xl border border-[#E6E4DC] bg-white shadow-studio overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EEEDE7] bg-[#FAF9F5] font-mono text-[10px] uppercase tracking-wider text-[#7A786F]">
              <tr>
                <th className="px-5 py-3.5">Student</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">Interest</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Thread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EFEA]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-[#7A786F]">
                    Loading student pipeline...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-[#7A786F]">
                    No leads captured yet. Once students share contact details in DMs, they appear here.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => (
                  <tr key={lead._id} className="transition-colors hover:bg-[#FAF9F5]">
                    <td className="px-5 py-4">
                      <p className="font-bold text-[#141413] text-sm">
                        {lead.name || 'Unnamed Inquiry'}
                      </p>
                      <p className="font-mono text-[11px] text-[#7A786F]">
                        {lead.username ? `@${lead.username}` : lead.igScopedUserId}
                      </p>
                    </td>
                    <td className="px-5 py-4 space-y-0.5">
                      <p className="font-mono text-[#141413]">{lead.phone || '—'}</p>
                      <p className="text-[#6B6960]">{lead.email || '—'}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-[#E8502C]">
                      {lead.interest || '—'}
                    </td>
                    <td className="px-5 py-4">
                      <select
                        value={lead.status}
                        onChange={(e) => void handleStatusChange(lead._id, e.target.value as LeadStatus)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize focus:outline-none cursor-pointer ${STATUS_STYLE[lead.status]}`}
                      >
                        <option value="new">new</option>
                        <option value="contacted">contacted</option>
                        <option value="enrolled">enrolled</option>
                      </select>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => onOpenChat(lead.conversationId)}
                        className="rounded-full border border-[#E2E0D8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141413] transition-all duration-200 hover:bg-[#141413] hover:text-white hover:border-[#141413] active:scale-[0.97]"
                      >
                        Open Chat →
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
  );
}
