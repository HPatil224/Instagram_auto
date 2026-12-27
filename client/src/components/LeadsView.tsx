import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { LeadItem, LeadStatus } from '../types';

interface LeadsViewProps {
  onOpenChat: (conversationId: string) => void;
}

const STATUS_BADGES: Record<LeadStatus, string> = {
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
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Leads', value: counts.total, color: 'text-white' },
          { label: 'New', value: counts.new, color: 'text-sky-400' },
          { label: 'Contacted', value: counts.contacted, color: 'text-amber-400' },
          { label: 'Enrolled', value: counts.enrolled, color: 'text-emerald-400' },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400">{card.label}</p>
            <p className={`mt-1 text-2xl font-bold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(['all', 'new', 'contacted', 'enrolled'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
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
          placeholder="Filter by name, phone, email, interest..."
          className="w-full sm:w-72 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider bg-slate-900">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Interest</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Loading leads...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No leads captured yet.
                </td>
              </tr>
            ) : (
              filtered.map((lead) => (
                <tr key={lead._id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-white text-sm">{lead.name || 'Unnamed Lead'}</p>
                    <p className="text-slate-400">
                      {lead.username ? `@${lead.username}` : lead.igScopedUserId}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-300 space-y-0.5">
                    <p>{lead.phone || 'No phone'}</p>
                    <p className="text-slate-400">{lead.email || 'No email'}</p>
                  </td>
                  <td className="px-4 py-3.5 text-indigo-300 font-medium">
                    {lead.interest || '—'}
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={lead.status}
                      onChange={(e) => void handleStatusChange(lead._id, e.target.value as LeadStatus)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold bg-slate-950 focus:outline-none ${STATUS_BADGES[lead.status]}`}
                    >
                      <option value="new">new</option>
                      <option value="contacted">contacted</option>
                      <option value="enrolled">enrolled</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      onClick={() => onOpenChat(lead.conversationId)}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition"
                    >
                      Open Chat
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
