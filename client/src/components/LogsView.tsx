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
    <div className="w-full px-5 sm:px-8 py-4 pb-8 space-y-5">
      <div className="flex justify-end">
        <button
          onClick={() => void loadAll()}
          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#5246AD] shadow-studio hover:bg-[#5246AD] hover:text-white transition"
        >
          Refresh Logs
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="hero-indigo rounded-[20px] p-5 text-white">
          <p className="text-xs font-medium text-white/80">Total Outbound Calls</p>
          <p className="mt-1.5 text-3xl font-extrabold">{summary.total}</p>
        </div>
        <div className="studio-card studio-card-hover rounded-[20px] p-5">
          <p className="text-xs font-semibold text-[#6A6C8E]">Delivered (2xx)</p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#16A34A]">{summary.success}</p>
        </div>
        <div className="studio-card studio-card-hover rounded-[20px] p-5">
          <p className="text-xs font-semibold text-[#6A6C8E]">Failed Calls</p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#E11D48]">{summary.failed}</p>
        </div>
        <div className="studio-card studio-card-hover rounded-[20px] p-5">
          <p className="text-xs font-semibold text-[#6A6C8E]">Failed Queue Jobs</p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#FF6384]">{failedJobs.length}</p>
        </div>
      </div>

      {failedJobs.length > 0 && (
        <section className="studio-card rounded-[20px] p-5 space-y-3 border-l-4 border-[#FF6384]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#E11D48]">
            Failed Queue Jobs ({failedJobs.length})
          </h2>
          <div className="space-y-2">
            {failedJobs.map((job) => (
              <div
                key={job._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F6F7FC] px-4 py-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#181833]">{job.type}</span>
                    <span className="font-mono text-[11px] text-[#6A6C8E] truncate">
                      {job.idempotencyKey}
                    </span>
                  </div>
                  <p className="font-medium text-[#E11D48]">{job.lastError || 'Unknown error'}</p>
                </div>
                <button
                  onClick={() => void handleRetryJob(job._id)}
                  disabled={retryingId === job._id}
                  className="rounded-xl hero-indigo px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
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
              className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                actionFilter === act
                  ? 'hero-indigo text-white'
                  : 'bg-white text-[#5B5E7D] shadow-studio hover:text-[#181833]'
              }`}
            >
              {act}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl bg-white p-1 shadow-studio">
          {(['all', 'success', 'failed'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3.5 py-1 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'hero-indigo text-white'
                  : 'text-[#646787] hover:text-[#181833]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Delivery Logs Table */}
      <div className="studio-card rounded-[22px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F7FC] text-[11px] font-bold uppercase tracking-wider text-[#646787]">
              <tr>
                <th className="px-6 py-4">Action</th>
                <th className="px-6 py-4">Target</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Meta Error / Payload</th>
                <th className="px-6 py-4 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F8]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[#6A6C8E]">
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
                      className="cursor-pointer transition-colors hover:bg-[#F9FAFD]"
                    >
                      <td className="px-6 py-3.5 font-mono font-bold text-[#181833]">
                        {log.actionType}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-[#5B5E7D] max-w-[200px] truncate">
                        {log.targetId}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                            log.status === 'success'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#FFF1F4] text-[#E11D48]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              log.status === 'success' ? 'bg-[#22C55E]' : 'bg-[#FF6384]'
                            }`}
                          />
                          {log.status} {log.httpStatus ? `(${log.httpStatus})` : ''}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 max-w-md">
                        {log.errorMessage ? (
                          <span className="text-[#E11D48] font-semibold">{log.errorMessage}</span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#5246AD] font-medium">
                            {expanded ? 'Hide JSON' : 'Click to inspect Meta response'}
                          </span>
                        )}
                        {expanded && log.metaResponse && (
                          <pre className="mt-2 rounded-xl bg-[#F4F6FB] text-[#181833] p-3 font-mono text-[10px] overflow-x-auto">
                            {JSON.stringify(log.metaResponse, null, 2)}
                          </pre>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-[11px] text-[#6A6C8E]">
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
