import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { LeadItem, LeadStatus } from '../types';

interface LeadsViewProps {
  onOpenChat: (conversationId: string) => void;
}

const STATUS_STYLE: Record<LeadStatus, string> = {
  new: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  contacted: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  enrolled: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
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
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#F4F1EA]">
            Student <span className="italic text-shimmer">Pipeline</span>
          </h1>
          <p className="text-xs text-[#8A867C] mt-1">
            Automatically captured from multi-turn Instagram DM conversations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full border border-white/10 bg-[#16161B] p-1">
            {(['all', 'new', 'contacted', 'enrolled'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-all duration-200 ${
                  statusFilter === st
                    ? 'bg-[#F0643E] text-white shadow-sm'
                    : 'text-[#8A867C] hover:text-[#F4F1EA]'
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
            className="w-full sm:w-72 rounded-full border border-white/10 bg-[#16161B] px-4 py-2 text-xs text-[#F4F1EA] placeholder-[#6E6B64] focus:border-[#F0643E] focus:outline-none"
          />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Captured', value: counts.total, accent: 'border-t-[#F0643E]' },
          { label: 'New Inquiries', value: counts.new, accent: 'border-t-sky-400' },
          { label: 'Contacted', value: counts.contacted, accent: 'border-t-amber-400' },
          { label: 'Enrolled', value: counts.enrolled, accent: 'border-t-emerald-400' },
        ].map((card, i) => (
          <div
            key={card.label}
            style={{ animationDelay: `${i * 50}ms` }}
            className={`animate-fade-up studio-card rounded-2xl border-t-4 ${card.accent} p-5 transition-transform duration-200 hover:-translate-y-0.5`}
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#8A867C]">
              {card.label}
            </p>
            <p className="mt-2 font-display text-4xl text-[#F4F1EA]">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="studio-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#121216] font-mono text-[10px] uppercase tracking-wider text-[#8A867C]">
              <tr>
                <th className="px-6 py-4">Student</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Interest</th>
                <th className="px-6 py-4">Notes</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Thread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-[#8A867C]">
                    Loading student pipeline...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center text-[#8A867C]">
                    No leads captured yet. Once students share contact details in DMs, they appear here.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => (
                  <tr key={lead._id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-6 py-4">
                      <p className="font-bold text-[#F4F1EA] text-sm">
                        {lead.name || 'Unnamed Inquiry'}
                      </p>
                      <p className="font-mono text-[11px] text-[#8A867C]">
                        {lead.username ? `@${lead.username}` : lead.igScopedUserId}
                      </p>
                    </td>
                    <td className="px-6 py-4 space-y-0.5">
                      <p className="font-mono text-[#F4F1EA]">{lead.phone || '—'}</p>
                      <p className="text-[#A4A096]">{lead.email || '—'}</p>
                    </td>
                    <td className="px-6 py-4 font-semibold text-[#F0643E]">
                      {lead.interest || '—'}
                    </td>
                    <td className="px-6 py-4 text-[#A4A096] max-w-xs truncate">
                      {lead.notes || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={lead.status}
                        onChange={(e) => void handleStatusChange(lead._id, e.target.value as LeadStatus)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize bg-[#0D0D10] focus:outline-none cursor-pointer ${STATUS_STYLE[lead.status]}`}
                      >
                        <option value="new">new</option>
                        <option value="contacted">contacted</option>
                        <option value="enrolled">enrolled</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => onOpenChat(lead.conversationId)}
                        className="rounded-full border border-white/15 bg-[#1D1D24] px-3.5 py-1.5 text-xs font-semibold text-[#F4F1EA] transition-all duration-200 hover:bg-[#F0643E] hover:border-[#F0643E] active:scale-[0.97]"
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
