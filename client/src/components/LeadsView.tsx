import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { LeadItem, LeadStatus } from '../types';

interface LeadsViewProps {
  onOpenChat: (conversationId: string) => void;
}

const STATUS_DOT: Record<LeadStatus, string> = {
  new: 'bg-[#F59E0B]',
  contacted: 'bg-[#F0643E]',
  enrolled: 'bg-white',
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
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#FAFAFA]">
            Student <span className="italic text-shimmer">Pipeline</span>
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Automatically captured from multi-turn Instagram DM conversations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full border border-white/10 bg-[#121216] p-1">
            {(['all', 'new', 'contacted', 'enrolled'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-all duration-200 ${
                  statusFilter === st
                    ? 'bg-gradient-to-r from-[#F0643E] to-[#F59E0B] text-white shadow-sm'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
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
            className="w-full sm:w-72 rounded-full border border-white/10 bg-[#121216] px-4 py-2 text-xs text-[#FAFAFA] placeholder-[#52525B] focus:border-[#F0643E] focus:outline-none"
          />
        </div>
      </div>

      {/* Unified Monochrome + Copper Accent KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Captured', value: counts.total, highlight: true },
          { label: 'New Inquiries', value: counts.new, highlight: false },
          { label: 'Contacted', value: counts.contacted, highlight: false },
          { label: 'Enrolled', value: counts.enrolled, highlight: false },
        ].map((card, i) => (
          <div
            key={card.label}
            style={{ animationDelay: `${i * 45}ms` }}
            className="animate-fade-up studio-card studio-card-hover rounded-2xl p-5"
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
              {card.label}
            </p>
            <p
              className={`mt-2 font-display text-4xl ${
                card.highlight ? 'text-shimmer' : 'text-[#FAFAFA]'
              }`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="studio-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#0D0D11] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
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
                  <td colSpan={6} className="px-6 py-12 text-center text-[#71717A]">
                    Loading student pipeline...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center text-[#71717A]">
                    No leads captured yet. Once students share contact details in DMs, they appear here.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => (
                  <tr key={lead._id} className="transition-colors hover:bg-white/[0.025]">
                    <td className="px-6 py-4">
                      <p className="font-bold text-[#FAFAFA] text-sm">
                        {lead.name || 'Unnamed Inquiry'}
                      </p>
                      <p className="font-mono text-[11px] text-[#71717A]">
                        {lead.username ? `@${lead.username}` : lead.igScopedUserId}
                      </p>
                    </td>
                    <td className="px-6 py-4 space-y-0.5">
                      <p className="font-mono text-[#FAFAFA]">{lead.phone || '—'}</p>
                      <p className="text-[#A1A1AA]">{lead.email || '—'}</p>
                    </td>
                    <td className="px-6 py-4 font-semibold text-[#F0643E]">
                      {lead.interest || '—'}
                    </td>
                    <td className="px-6 py-4 text-[#A1A1AA] max-w-xs truncate">
                      {lead.notes || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#09090B] px-3 py-1">
                        <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[lead.status]}`} />
                        <select
                          value={lead.status}
                          onChange={(e) =>
                            void handleStatusChange(lead._id, e.target.value as LeadStatus)
                          }
                          className="bg-transparent text-xs font-semibold capitalize text-[#FAFAFA] focus:outline-none cursor-pointer"
                        >
                          <option value="new" className="bg-[#121216]">new</option>
                          <option value="contacted" className="bg-[#121216]">contacted</option>
                          <option value="enrolled" className="bg-[#121216]">enrolled</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => onOpenChat(lead.conversationId)}
                        className="rounded-full border border-white/15 bg-[#18181D] px-3.5 py-1.5 text-xs font-semibold text-[#FAFAFA] transition-all duration-200 hover:border-[#F0643E] hover:text-[#F0643E] active:scale-[0.97]"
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
