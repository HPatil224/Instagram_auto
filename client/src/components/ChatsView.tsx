import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { ChatItem, LeadItem, LeadStatus, MessageItem } from '../types';

interface ChatsViewProps {
  selectedChatId: string | null;
  onSelectChat: (id: string | null) => void;
}

function formatTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function initials(name?: string, fallback?: string): string {
  const src = (name || fallback || 'IG').replace(/^@/, '');
  return src.slice(0, 2).toUpperCase();
}

const LEAD_STAGES: Array<{ id: LeadStatus; label: string }> = [
  { id: 'new', label: 'New' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'enrolled', label: 'Enrolled' },
];

export function ChatsView({ selectedChatId, onSelectChat }: ChatsViewProps) {
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'paused' | 'active'>('all');
  const [activeChat, setActiveChat] = useState<ChatItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [lead, setLead] = useState<LeadItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [togglingPause, setTogglingPause] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [leadNotes, setLeadNotes] = useState('');
  const [leadStatus, setLeadStatus] = useState<LeadStatus>('new');
  const [savingLead, setSavingLead] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  async function loadChats() {
    const res = await api.getChats();
    setChats(res.chats);
    if (!selectedChatId && res.chats.length > 0) {
      onSelectChat(res.chats[0]._id);
    }
  }

  async function loadDetail(id: string) {
    const res = await api.getChatDetail(id);
    setActiveChat(res.chat);
    setMessages(res.messages);
    setLead(res.lead);
    setLeadNotes(res.lead?.notes ?? '');
    setLeadStatus(res.lead?.status ?? 'new');
  }

  useEffect(() => {
    void loadChats();
    const timer = setInterval(() => {
      void loadChats();
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selectedChatId) {
      setActiveChat(null);
      setMessages([]);
      setLead(null);
      return;
    }
    void loadDetail(selectedChatId);
    const timer = setInterval(() => {
      void loadDetail(selectedChatId);
    }, 5000);
    return () => clearInterval(timer);
  }, [selectedChatId]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chats.filter((c) => {
      if (filterMode === 'paused' && !c.botPaused) return false;
      if (filterMode === 'active' && c.botPaused) return false;
      if (!q) return true;
      return (
        (c.username ?? '').toLowerCase().includes(q) ||
        c.igScopedUserId.toLowerCase().includes(q) ||
        (c.lead?.name ?? '').toLowerCase().includes(q) ||
        (c.lastMessagePreview ?? '').toLowerCase().includes(q)
      );
    });
  }, [chats, search, filterMode]);

  async function handleTogglePause() {
    if (!activeChat) return;
    setTogglingPause(true);
    setBanner(null);
    try {
      const res = await api.togglePause(activeChat._id, !activeChat.botPaused);
      setActiveChat(res.chat);
      setChats((prev) => prev.map((c) => (c._id === res.chat._id ? { ...c, ...res.chat } : c)));
      setBanner({
        type: 'ok',
        text: res.chat.botPaused
          ? 'Bot paused for human takeover.'
          : 'Bot resumed for automated replies.',
      });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to toggle pause' });
    } finally {
      setTogglingPause(false);
    }
  }

  async function handleSendReply(e: FormEvent) {
    e.preventDefault();
    if (!activeChat || !replyText.trim()) return;
    setSending(true);
    setBanner(null);
    try {
      const res = await api.sendManualReply(activeChat._id, replyText.trim());
      setReplyText('');
      setActiveChat(res.chat);
      setMessages((prev) => [...prev, res.message]);
      setChats((prev) => prev.map((c) => (c._id === res.chat._id ? { ...c, ...res.chat } : c)));
      if (res.ok) {
        setBanner({ type: 'ok', text: 'Manual DM delivered · Bot paused for this chat.' });
      } else {
        setBanner({
          type: 'err',
          text: `Bot paused & saved locally, but Meta returned: ${res.deliveryError ?? 'Delivery failed'}`,
        });
      }
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to send reply' });
    } finally {
      setSending(false);
    }
  }

  async function handleSaveLead(nextStatus?: LeadStatus) {
    if (!lead) return;
    const statusToSave = nextStatus ?? leadStatus;
    if (nextStatus) setLeadStatus(nextStatus);
    setSavingLead(true);
    try {
      const res = await api.updateLead(lead._id, { status: statusToSave, notes: leadNotes });
      setLead(res.lead);
      setBanner({ type: 'ok', text: 'Student lead dossier updated.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save lead' });
    } finally {
      setSavingLead(false);
    }
  }

  return (
    <div className="w-full h-[calc(100vh-4.5rem)] px-4 sm:px-6 lg:px-8 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
      {/* Left: IG Direct Conversations */}
      <aside className="lg:col-span-3 studio-card rounded-2xl flex flex-col min-h-0 overflow-hidden">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">Instagram Direct</h2>
            <span className="rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-bold text-[#E1306C]">
              {filteredChats.length}
            </span>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search @handle or message..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#E1306C] focus:bg-white focus:outline-none"
          />
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {(['all', 'active', 'paused'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterMode(mode)}
                className={`rounded-lg py-1 text-[11px] font-bold capitalize transition ${
                  filterMode === mode
                    ? 'ig-gradient text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredChats.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No conversations match your filter.
            </div>
          ) : (
            filteredChats.map((c) => {
              const selected = c._id === selectedChatId;
              const displayName = c.username ? `@${c.username}` : c.lead?.name ?? c.igScopedUserId;
              return (
                <button
                  key={c._id}
                  onClick={() => onSelectChat(c._id)}
                  className={`w-full text-left rounded-xl p-3 transition flex items-start gap-3 ${
                    selected ? 'bg-pink-50/70 ring-1 ring-[#E1306C]/30' : 'hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`shrink-0 h-10 w-10 rounded-full p-[2px] ${
                      c.within24hWindow ? 'ig-gradient-diag' : 'bg-slate-200'
                    }`}
                  >
                    <div className="h-full w-full rounded-full bg-white flex items-center justify-center font-extrabold text-xs text-slate-800">
                      {initials(c.username, c.lead?.name)}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-slate-900 truncate">
                        {displayName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 shrink-0 text-[10px] font-bold ${
                          c.botPaused
                            ? c.pauseReason === 'needs_human'
                              ? 'text-[#E1306C]'
                              : 'text-amber-600'
                            : 'text-[#833AB4]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            c.botPaused
                              ? c.pauseReason === 'needs_human'
                                ? 'bg-[#E1306C] animate-pulse'
                                : 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                        />
                        {c.botPaused
                          ? c.pauseReason === 'needs_human'
                            ? 'Needs Human'
                            : 'Paused'
                          : 'Auto'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 line-clamp-1">
                      {c.lastMessagePreview || 'No messages yet'}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-400">
                      <span>{formatTime(c.updatedAt)}</span>
                      {c.within24hWindow && (
                        <span className="text-emerald-600 font-bold">24h open</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Center: Thread */}
      <section className="lg:col-span-6 studio-card rounded-2xl flex flex-col min-h-0 overflow-hidden">
        {!activeChat ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="h-12 w-12 rounded-2xl ig-gradient-diag text-white flex items-center justify-center text-lg font-extrabold">
              IG
            </div>
            <p className="mt-3 text-sm font-bold text-slate-900">Select an Instagram thread</p>
            <p className="mt-1 text-xs text-slate-500 max-w-xs">
              Watch live AI counseling replies, take over manually, or resume automation anytime.
            </p>
          </div>
        ) : (
          <>
            <header className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full ig-gradient-diag p-[2px]">
                  <div className="h-full w-full rounded-full bg-white flex items-center justify-center text-xs font-extrabold text-[#833AB4]">
                    {initials(activeChat.username, lead?.name)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {activeChat.username ? `@${activeChat.username}` : activeChat.igScopedUserId}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        activeChat.within24hWindow
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          activeChat.within24hWindow ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      {activeChat.within24hWindow ? '24h Open' : '24h Closed'}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-slate-400 mt-0.5">
                    IGSID: {activeChat.igScopedUserId}
                  </p>
                </div>
              </div>

              <button
                onClick={handleTogglePause}
                disabled={togglingPause}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition active:scale-[0.98] ${
                  activeChat.botPaused
                    ? 'ig-gradient text-white'
                    : 'bg-slate-100 text-slate-800 hover:bg-amber-50 hover:text-amber-700'
                }`}
              >
                {togglingPause
                  ? 'Updating...'
                  : activeChat.botPaused
                    ? 'Resume AI Bot'
                    : 'Pause Bot · Take Over'}
              </button>
            </header>

            {activeChat.botPaused && (
              <div
                className={`px-5 py-2 border-b flex items-center gap-2 text-xs font-semibold ${
                  activeChat.pauseReason === 'needs_human'
                    ? 'bg-pink-50 border-pink-200/80 text-[#C13584]'
                    : 'bg-amber-50 border-amber-200/70 text-amber-800'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    activeChat.pauseReason === 'needs_human'
                      ? 'bg-[#E1306C] animate-pulse'
                      : 'bg-amber-500'
                  }`}
                />
                <span>
                  {activeChat.pauseReason === 'needs_human'
                    ? 'Student is waiting for a real person — AI handed off this out-of-database issue. Reply manually below to respond and take over.'
                    : `Human takeover active${activeChat.pauseReason ? ` (${activeChat.pauseReason.replace('_', ' ')})` : ''} — AI replies are paused for this student.`}
                </span>
              </div>
            )}

            {banner && (
              <div
                className={`mx-5 mt-3 animate-fade-in rounded-xl px-4 py-2 text-xs font-semibold ${
                  banner.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {banner.text}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 bg-slate-50/70">
              {messages.map((m) => {
                const isInbound = m.direction === 'inbound';
                const isHuman = m.senderType === 'human';
                return (
                  <div
                    key={m._id}
                    className={`animate-msg flex flex-col ${isInbound ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap shadow-sm ${
                        isInbound
                          ? 'bg-white border border-slate-200/70 text-slate-900 rounded-bl-sm'
                          : isHuman
                            ? 'bg-gradient-to-br from-[#F77737] to-[#E1306C] text-white rounded-br-sm'
                            : 'bg-gradient-to-br from-[#833AB4] to-[#C13584] text-white rounded-br-sm'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1 text-[10px] font-bold uppercase tracking-wider opacity-80">
                        <span>{isInbound ? 'Student' : isHuman ? 'Counselor' : 'Apex AI'}</span>
                        {m.replyToCommentId && <span>· Comment DM</span>}
                        {m.contextType && m.contextType !== 'dm' && (
                          <span>· {m.contextType.replace('_', ' ')}</span>
                        )}
                        {m.status === 'failed' && (
                          <span className="rounded bg-black/20 px-1.5 py-0.5">Failed</span>
                        )}
                      </div>
                      {m.text}
                    </div>
                    <span className="mt-1 text-[10px] font-medium text-slate-400">
                      {formatTime(m.createdAt)}
                    </span>
                  </div>
                );
              })}
              <div ref={threadEndRef} />
            </div>

            <form onSubmit={handleSendReply} className="p-3.5 border-t border-slate-100 bg-white">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 focus-within:border-[#E1306C] focus-within:bg-white transition">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply manually as counselor (automatically pauses AI)..."
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="rounded-lg ig-gradient px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-45"
                >
                  {sending ? 'Sending...' : 'Send DM'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Right: Student Lead Dossier with Stage Stepper */}
      <aside className="lg:col-span-3 studio-card rounded-2xl p-5 overflow-y-auto space-y-4">
        <h3 className="text-sm font-extrabold text-slate-900">Student Dossier</h3>
        {!activeChat ? (
          <p className="text-xs text-slate-500">Select a conversation to view lead details.</p>
        ) : !lead ? (
          <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-4 text-xs text-slate-600 leading-relaxed">
            No contact details extracted yet. When the student mentions their name, phone, email, or
            target JEE batch, AI captures it here automatically.
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            {/* Interactive Pipeline Stage Switcher */}
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Enrollment Flow Stage
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                {LEAD_STAGES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={savingLead}
                    onClick={() => void handleSaveLead(st.id)}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      leadStatus === st.id
                        ? 'ig-gradient text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 space-y-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Full Name
                </span>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{lead.name || '—'}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Phone
                </span>
                <p className="font-mono text-xs font-semibold text-slate-900 mt-0.5">
                  {lead.phone || '—'}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Email
                </span>
                <p className="text-xs font-medium text-slate-700 break-all mt-0.5">
                  {lead.email || '—'}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Batch Interest
                </span>
                <p className="text-xs font-bold text-[#E1306C] mt-0.5">{lead.interest || '—'}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Counselor Notes
                </label>
                <textarea
                  rows={4}
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#E1306C] focus:bg-white focus:outline-none"
                  placeholder="Preferred batch, follow-up call summary..."
                />
              </div>

              <button
                onClick={() => void handleSaveLead()}
                disabled={savingLead}
                className="w-full rounded-xl ig-gradient py-2.5 text-xs font-bold text-white hover:brightness-110 transition active:scale-[0.98]"
              >
                {savingLead ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
