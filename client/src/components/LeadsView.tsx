import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { LeadItem, LeadStatus } from '../types';

interface LeadsViewProps {
  onOpenChat: (conversationId: string) => void;
}

const STATUS_BADGE: Record<LeadStatus, { bg: string; text: string; dot: string }> = {
  new: { bg: 'bg-[#EEF0FB]', text: 'text-[#5246AD]', dot: 'bg-[#5246AD]' },
  contacted: { bg: 'bg-[#FFF1F4]', text: 'text-[#E11D48]', dot: 'bg-[#FF6384]' },
  enrolled: { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', dot: 'bg-[#22C55E]' },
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
    <div className="w-full px-5 sm:px-8 py-4 pb-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-studio">
          {(['all', 'new', 'contacted', 'enrolled'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'hero-indigo text-white'
                  : 'text-[#646787] hover:text-[#181833]'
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
          className="w-full sm:w-80 rounded-xl bg-white px-4 py-2.5 text-xs font-medium text-[#181833] placeholder-[#7A7D9C] shadow-studio focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
        />
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="hero-indigo rounded-[20px] p-5 text-white">
          <p className="text-xs font-medium text-white/80">Total Captured</p>
          <p className="mt-1.5 text-3xl font-extrabold">{counts.total}</p>
        </div>
        <div className="studio-card studio-card-hover rounded-[20px] p-5">
          <p className="text-xs font-semibold text-[#6A6C8E]">New Inquiries</p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#5246AD]">{counts.new}</p>
        </div>
        <div className="studio-card studio-card-hover rounded-[20px] p-5">
          <p className="text-xs font-semibold text-[#6A6C8E]">Contacted</p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#FF6384]">{counts.contacted}</p>
        </div>
        <div className="studio-card studio-card-hover rounded-[20px] p-5">
          <p className="text-xs font-semibold text-[#6A6C8E]">Enrolled</p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#16A34A]">{counts.enrolled}</p>
        </div>
      </div>

      {/* Leads Table */}
      <div className="studio-card rounded-[22px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F7FC] text-[11px] font-bold uppercase tracking-wider text-[#646787]">
              <tr>
                <th className="px-6 py-4">Student</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Interest</th>
                <th className="px-6 py-4">Notes</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Thread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F8]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-[#6A6C8E]">
                    Loading student pipeline...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center text-[#6A6C8E]">
                    No leads captured yet. Once students share contact details in DMs, they appear
                    here.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => {
                  const badge = STATUS_BADGE[lead.status];
                  return (
                    <tr key={lead._id} className="transition-colors hover:bg-[#F9FAFD]">
                      <td className="px-6 py-4">
                        <p className="font-bold text-[#181833] text-sm">
                          {lead.name || 'Unnamed Inquiry'}
                        </p>
                        <p className="font-mono text-[11px] text-[#6A6C8E]">
                          {lead.username ? `@${lead.username}` : lead.igScopedUserId}
                        </p>
                      </td>
                      <td className="px-6 py-4 space-y-0.5">
                        <p className="font-mono font-semibold text-[#181833]">
                          {lead.phone || '—'}
                        </p>
                        <p className="text-[#5B5E7D]">{lead.email || '—'}</p>
                      </td>
                      <td className="px-6 py-4 font-bold text-[#5246AD]">
                        {lead.interest || '—'}
                      </td>
                      <td className="px-6 py-4 text-[#5B5E7D] max-w-xs truncate">
                        {lead.notes || '—'}
                      </td>
                      <td className="px-6 py-4">
                        <div
                          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 ${badge.bg} ${badge.text}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          <select
                            value={lead.status}
                            onChange={(e) =>
                              void handleStatusChange(lead._id, e.target.value as LeadStatus)
                            }
                            className="bg-transparent text-xs font-bold capitalize focus:outline-none cursor-pointer"
                          >
                            <option value="new" className="bg-white text-[#181833]">
                              new
                            </option>
                            <option value="contacted" className="bg-white text-[#181833]">
                              contacted
                            </option>
                            <option value="enrolled" className="bg-white text-[#181833]">
                              enrolled
                            </option>
                          </select>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => onOpenChat(lead.conversationId)}
                          className="rounded-lg bg-[#EEF0FB] px-3.5 py-1.5 text-xs font-semibold text-[#5246AD] transition hover:bg-[#5246AD] hover:text-white"
                        >
                          Open Chat &rarr;
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
