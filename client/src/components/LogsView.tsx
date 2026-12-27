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
    <div className="p-6 max-w-6xl mx-auto space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-[#141413]">Observability &amp; Logs</h1>
          <p className="text-xs text-[#6B6960] mt-1">
            Every outbound Meta Graph API action, HTTP response payload, and MongoDB queue job.
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          className="rounded-full border border-[#E2E0D8] bg-white px-4 py-1.5 text-xs font-semibold text-[#141413] shadow-sm hover:border-[#141413] transition"
        >
          Refresh
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Outbound Calls', value: summary.total, accent: 'border-t-[#141413]' },
          { label: 'Delivered (2xx)', value: summary.success, accent: 'border-t-emerald-600' },
          { label: 'Failed Calls', value: summary.failed, accent: 'border-t-rose-500' },
          { label: 'Failed Queue Jobs', value: failedJobs.length, accent: 'border-t-amber-500' },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border border-[#E6E4DC] border-t-4 ${card.accent} bg-white p-5 shadow-studio`}
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#7A786F]">
              {card.label}
            </p>
            <p className="mt-2 font-display text-4xl text-[#141413]">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Failed Jobs Alert Section */}
      {failedJobs.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-900">
            Failed Queue Jobs ({failedJobs.length})
          </h2>
          <div className="space-y-2">
            {failedJobs.map((job) => (
              <div
                key={job._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#141413]">{job.type}</span>
                    <span className="font-mono text-[11px] text-[#7A786F] truncate">
                      {job.idempotencyKey}
                    </span>
                  </div>
                  <p className="text-rose-700">{job.lastError || 'Unknown error'}</p>
                </div>
                <button
                  onClick={() => void handleRetryJob(job._id)}
                  disabled={retryingId === job._id}
                  className="rounded-full bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A27] disabled:opacity-50"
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
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-[#E2E0D8] text-[#57564F] hover:border-[#141413]'
              }`}
            >
              {act}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-full border border-[#E6E4DC] bg-[#EFEDE6] p-1">
          {(['all', 'success', 'failed'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-white text-[#141413] shadow-sm'
                  : 'text-[#6B6960] hover:text-[#141413]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Delivery Logs Table */}
      <div className="rounded-3xl border border-[#E6E4DC] bg-white shadow-studio overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EEEDE7] bg-[#FAF9F5] font-mono text-[10px] uppercase tracking-wider text-[#7A786F]">
              <tr>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Target</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Meta Error / Payload</th>
                <th className="px-5 py-3.5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EFEA]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-[#7A786F]">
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
                      className="cursor-pointer transition-colors hover:bg-[#FAF9F5]"
                    >
                      <td className="px-5 py-3.5 font-mono font-bold text-[#141413]">
                        {log.actionType}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[11px] text-[#57564F] max-w-[180px] truncate">
                        {log.targetId}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                            log.status === 'success'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {log.status} {log.httpStatus ? `(${log.httpStatus})` : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 max-w-sm">
                        {log.errorMessage ? (
                          <span className="text-rose-700 font-medium">{log.errorMessage}</span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#7A786F]">
                            {expanded ? 'Hide JSON' : 'Click to inspect Meta response'}
                          </span>
                        )}
                        {expanded && log.metaResponse && (
                          <pre className="mt-2 rounded-xl bg-[#141413] text-[#FAF9F5] p-3 font-mono text-[10px] overflow-x-auto">
                            {JSON.stringify(log.metaResponse, null, 2)}
                          </pre>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-[11px] text-[#7A786F]">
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
