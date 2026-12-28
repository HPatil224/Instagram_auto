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
          <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#FAFAFA]">
            Observability &amp; <span className="italic text-shimmer">Logs</span>
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Every outbound Meta Graph API action, HTTP response payload, and MongoDB queue job.
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          className="rounded-full border border-white/15 bg-[#16161B] px-4 py-2 text-xs font-semibold text-[#FAFAFA] hover:border-[#F0643E] transition"
        >
          Refresh
        </button>
      </div>

      {/* Unified Monochrome + Accent Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Outbound Calls', value: summary.total, highlight: true },
          { label: 'Delivered (2xx)', value: summary.success, highlight: false },
          { label: 'Failed Calls', value: summary.failed, highlight: false },
          { label: 'Failed Queue Jobs', value: failedJobs.length, highlight: false },
        ].map((card) => (
          <div key={card.label} className="studio-card studio-card-hover rounded-2xl p-5">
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

      {failedJobs.length > 0 && (
        <section className="studio-card rounded-2xl border-[#F59E0B]/30 p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
            Failed Queue Jobs ({failedJobs.length})
          </h2>
          <div className="space-y-2">
            {failedJobs.map((job) => (
              <div
                key={job._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#09090B] px-4 py-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#FAFAFA]">{job.type}</span>
                    <span className="font-mono text-[11px] text-[#71717A] truncate">
                      {job.idempotencyKey}
                    </span>
                  </div>
                  <p className="text-[#F0643E]">{job.lastError || 'Unknown error'}</p>
                </div>
                <button
                  onClick={() => void handleRetryJob(job._id)}
                  disabled={retryingId === job._id}
                  className="rounded-full bg-gradient-to-r from-[#F0643E] to-[#F59E0B] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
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
                  ? 'bg-gradient-to-r from-[#F0643E] to-[#F59E0B] text-white'
                  : 'bg-[#121216] border border-white/10 text-[#A1A1AA] hover:border-white/25 hover:text-[#FAFAFA]'
              }`}
            >
              {act}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-full border border-white/10 bg-[#121216] p-1">
          {(['all', 'success', 'failed'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-[#1D1D22] text-[#FAFAFA] shadow-sm'
                  : 'text-[#71717A] hover:text-[#FAFAFA]'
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
            <thead className="border-b border-white/10 bg-[#0D0D11] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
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
                  <td colSpan={5} className="px-6 py-12 text-center text-[#71717A]">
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
                      className="cursor-pointer transition-colors hover:bg-white/[0.025]"
                    >
                      <td className="px-6 py-3.5 font-mono font-bold text-[#FAFAFA]">
                        {log.actionType}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-[#A1A1AA] max-w-[200px] truncate">
                        {log.targetId}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#09090B] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#E4E4E7]">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              log.status === 'success' ? 'bg-white' : 'bg-[#F0643E]'
                            }`}
                          />
                          {log.status} {log.httpStatus ? `(${log.httpStatus})` : ''}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 max-w-md">
                        {log.errorMessage ? (
                          <span className="text-[#F0643E] font-medium">{log.errorMessage}</span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#71717A]">
                            {expanded ? 'Hide JSON' : 'Click to inspect Meta response'}
                          </span>
                        )}
                        {expanded && log.metaResponse && (
                          <pre className="mt-2 rounded-xl bg-[#09090B] border border-white/10 text-[#E4E4E7] p-3 font-mono text-[10px] overflow-x-auto">
                            {JSON.stringify(log.metaResponse, null, 2)}
                          </pre>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-[11px] text-[#71717A]">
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
