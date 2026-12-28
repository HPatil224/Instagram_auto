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
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Meta Graph API <span className="ig-text-gradient">Delivery &amp; Job Logs</span>
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Inspect every outbound Instagram API call, HTTP status, payload, and queue job.
          </p>
        </div>

        <button
          onClick={() => void loadAll()}
          className="rounded-xl ig-gradient px-4 py-2 text-xs font-bold text-white hover:brightness-110 transition"
        >
          Refresh Logs
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Calls', val: summary.total, bg: 'bg-[#833AB4]' },
          { label: 'Delivered (2xx)', val: summary.success, bg: 'bg-emerald-500' },
          { label: 'Failed Calls', val: summary.failed, bg: 'bg-[#E1306C]' },
          { label: 'Failed Jobs', val: failedJobs.length, bg: 'bg-[#F77737]' },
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

      {failedJobs.length > 0 && (
        <section className="studio-card rounded-2xl p-5 space-y-3 border-l-4 border-[#E1306C]">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-rose-600">
            Failed Queue Jobs ({failedJobs.length})
          </h2>
          <div className="space-y-2">
            {failedJobs.map((job) => (
              <div
                key={job._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">{job.type}</span>
                    <span className="font-mono text-[11px] text-slate-500 truncate">
                      {job.idempotencyKey}
                    </span>
                  </div>
                  <p className="font-semibold text-rose-600">{job.lastError || 'Unknown error'}</p>
                </div>
                <button
                  onClick={() => void handleRetryJob(job._id)}
                  disabled={retryingId === job._id}
                  className="rounded-xl ig-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50"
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
              className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                actionFilter === act
                  ? 'ig-gradient text-white'
                  : 'bg-white text-slate-600 studio-card hover:text-slate-900'
              }`}
            >
              {act}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl bg-white p-1 studio-card">
          {(['all', 'success', 'failed'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3.5 py-1 text-xs font-bold capitalize transition ${
                statusFilter === st ? 'ig-gradient text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Delivery Logs Table */}
      <div className="studio-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Action</th>
                <th className="px-6 py-3.5">Target</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Meta Response / Error</th>
                <th className="px-6 py-3.5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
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
                      className="cursor-pointer transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-900">
                        {log.actionType}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-slate-600 max-w-[200px] truncate">
                        {log.targetId}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                            log.status === 'success'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              log.status === 'success' ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          {log.status} {log.httpStatus ? `(${log.httpStatus})` : ''}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 max-w-md">
                        {log.errorMessage ? (
                          <span className="text-rose-600 font-semibold">{log.errorMessage}</span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#833AB4] font-semibold">
                            {expanded ? 'Hide JSON' : 'Click to inspect Meta response'}
                          </span>
                        )}
                        {expanded && log.metaResponse && (
                          <pre className="mt-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 p-3 font-mono text-[10px] overflow-x-auto">
                            {JSON.stringify(log.metaResponse, null, 2)}
                          </pre>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-[11px] text-slate-500">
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
