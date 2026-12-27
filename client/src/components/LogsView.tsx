import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { DeliveryActionType, DeliveryLogItem, JobItem } from '../types';

const ACTION_FILTERS: Array<DeliveryActionType | 'ALL'> = [
  'ALL',
  'PUBLIC_REPLY',
  'PRIVATE_REPLY',
  'SEND_DM',
  'CREATE_CONTAINER',
  'PUBLISH_MEDIA',
  'HIDE_COMMENT',
  'DELETE_COMMENT',
  'SET_MESSENGER_PROFILE',
];

export function LogsView() {
  const [logs, setLogs] = useState<DeliveryLogItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, success: 0, failed: 0 });
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [actionFilter, setActionFilter] = useState<DeliveryActionType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  async function loadAll() {
    const [logsRes, jobsRes] = await Promise.all([
      api.getLogs({ actionType: actionFilter, status: statusFilter }),
      api.getJobs(),
    ]);
    setLogs(logsRes.logs);
    setSummary(logsRes.summary);
    setJobs(jobsRes.jobs);
  }

  useEffect(() => {
    void loadAll();
    const timer = setInterval(() => {
      void loadAll();
    }, 6000);
    return () => clearInterval(timer);
  }, [actionFilter, statusFilter]);

  async function handleRetryJob(id: string) {
    setRetryingId(id);
    try {
      await api.retryJob(id);
      await loadAll();
    } finally {
      setRetryingId(null);
    }
  }

  const failedJobs = jobs.filter((j) => j.status === 'failed');

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#F4F1EA]">
            Observability &amp; <span className="italic text-shimmer">Logs</span>
          </h1>
          <p className="text-xs text-[#8A867C] mt-1">
            Every outbound Meta Graph API action, HTTP response payload, and MongoDB queue job.
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          className="rounded-full border border-white/15 bg-[#16161B] px-4 py-2 text-xs font-semibold text-[#F4F1EA] hover:border-[#F0643E] transition"
        >
          Refresh
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Outbound Calls', value: summary.total, accent: 'border-t-[#F0643E]' },
          { label: 'Delivered (2xx)', value: summary.success, accent: 'border-t-emerald-400' },
          { label: 'Failed Calls', value: summary.failed, accent: 'border-t-rose-400' },
          { label: 'Failed Queue Jobs', value: failedJobs.length, accent: 'border-t-amber-400' },
        ].map((card) => (
          <div
            key={card.label}
            className={`studio-card rounded-2xl border-t-4 ${card.accent} p-5`}
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#8A867C]">
              {card.label}
            </p>
            <p className="mt-2 font-display text-4xl text-[#F4F1EA]">{card.value}</p>
          </div>
        ))}
      </div>

      {failedJobs.length > 0 && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Failed Queue Jobs ({failedJobs.length})
          </h2>
          <div className="space-y-2">
            {failedJobs.map((job) => (
              <div
                key={job._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#16161B] px-4 py-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#F4F1EA]">{job.type}</span>
                    <span className="font-mono text-[11px] text-[#8A867C] truncate">
                      {job.idempotencyKey}
                    </span>
                  </div>
                  <p className="text-rose-300">{job.lastError || 'Unknown error'}</p>
                </div>
                <button
                  onClick={() => void handleRetryJob(job._id)}
                  disabled={retryingId === job._id}
                  className="rounded-full bg-[#F0643E] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {retryingId === job._id ? 'Re-queueing...' : 'Retry Job'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {ACTION_FILTERS.map((act) => (
            <button
              key={act}
              onClick={() => setActionFilter(act)}
              className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] font-semibold transition ${
                actionFilter === act
                  ? 'bg-[#F0643E] text-white'
                  : 'bg-[#16161B] border border-white/10 text-[#A4A096] hover:border-white/25'
              }`}
            >
              {act}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-full border border-white/10 bg-[#16161B] p-1">
          {(['all', 'success', 'failed'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-[#22222A] text-[#F4F1EA] shadow-sm'
                  : 'text-[#8A867C] hover:text-[#F4F1EA]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Delivery Logs Table */}
      <div className="studio-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#121216] font-mono text-[10px] uppercase tracking-wider text-[#8A867C]">
              <tr>
                <th className="px-6 py-4">Action</th>
                <th className="px-6 py-4">Target</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Meta Error / Payload</th>
                <th className="px-6 py-4 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[#8A867C]">
                    No outbound delivery logs match these filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const expanded = expandedId === log._id;
                  return (
                    <tr
                      key={log._id}
                      onClick={() => setExpandedId(expanded ? null : log._id)}
                      className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-6 py-3.5 font-mono font-bold text-[#F4F1EA]">
                        {log.actionType}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-[#A4A096] max-w-[200px] truncate">
                        {log.targetId}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                            log.status === 'success'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {log.status} {log.httpStatus ? `(${log.httpStatus})` : ''}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 max-w-md">
                        {log.errorMessage ? (
                          <span className="text-rose-300 font-medium">{log.errorMessage}</span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#8A867C]">
                            {expanded ? 'Hide JSON' : 'Click to inspect Meta response'}
                          </span>
                        )}
                        {expanded && log.metaResponse && (
                          <pre className="mt-2 rounded-xl bg-[#0D0D10] border border-white/10 text-[#E8E4DA] p-3 font-mono text-[10px] overflow-x-auto">
                            {JSON.stringify(log.metaResponse, null, 2)}
                          </pre>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-[11px] text-[#8A867C]">
                        {new Date(log.createdAt).toLocaleString()}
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
