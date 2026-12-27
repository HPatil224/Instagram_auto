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

  async function handleSaveLead() {
    if (!lead) return;
    setSavingLead(true);
    try {
      const res = await api.updateLead(lead._id, { status: leadStatus, notes: leadNotes });
      setLead(res.lead);
      setBanner({ type: 'ok', text: 'Student lead notes updated.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save lead' });
    } finally {
      setSavingLead(false);
    }
  }

  return (
    <div className="w-full h-[calc(100vh-4rem)] grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
      {/* Left: Conversations List */}
      <aside className="lg:col-span-3 border-r border-white/10 bg-[#121216] flex flex-col min-h-0">
        <div className="p-4 border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="animate-text-reveal font-display text-2xl text-[#F4F1EA]">
              Inbox <span className="italic text-shimmer">Threads</span>
            </h2>
            <span className="font-mono text-[11px] rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 text-[#A4A096]">
              {filteredChats.length}
            </span>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search @handle or message..."
            className="w-full rounded-xl border border-white/10 bg-[#0D0D10] px-3.5 py-2 text-xs text-[#F4F1EA] placeholder-[#6E6B64] transition focus:border-[#F0643E] focus:outline-none"
          />
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#0D0D10] p-1 border border-white/5">
            {(['all', 'active', 'paused'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterMode(mode)}
                className={`rounded-lg py-1 text-[11px] font-semibold capitalize transition-all duration-200 ${
                  filterMode === mode
                    ? 'bg-[#22222A] text-[#F4F1EA] shadow-sm'
                    : 'text-[#8A867C] hover:text-[#F4F1EA]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {filteredChats.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6E6B64]">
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
                  className={`w-full text-left rounded-2xl p-3.5 transition-all duration-200 flex items-start gap-3 ${
                    selected
                      ? 'bg-[#1D1D24] border border-[#F0643E]/40 shadow-studio'
                      : 'hover:bg-[#16161B] border border-transparent'
                  }`}
                >
                  <div
                    className={`shrink-0 h-10 w-10 rounded-full p-[2px] ${
                      c.within24hWindow
                        ? 'bg-gradient-to-tr from-[#F59E0B] via-[#F0643E] to-[#DB2777]'
                        : 'bg-white/15'
                    }`}
                  >
                    <div className="h-full w-full rounded-full bg-[#121216] flex items-center justify-center font-bold text-xs text-[#F4F1EA]">
                      {initials(c.username, c.lead?.name)}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#F4F1EA] truncate">
                        {displayName}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.botPaused
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {c.botPaused ? 'Paused' : 'Auto'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#A4A096] line-clamp-1">
                      {c.lastMessagePreview || 'No messages yet'}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#6E6B64]">
                      <span>{formatTime(c.updatedAt)}</span>
                      {c.within24hWindow && <span className="text-[#F0643E]">24h open</span>}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Center: Active Conversation Thread */}
      <section className="lg:col-span-6 flex flex-col bg-[#0D0D10] min-h-0">
        {!activeChat ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="h-14 w-14 rounded-2xl bg-[#16161B] border border-white/10 flex items-center justify-center font-display text-3xl italic text-[#F0643E]">
              A
            </div>
            <p className="mt-3 text-sm font-semibold text-[#F4F1EA]">Select a conversation</p>
            <p className="mt-1 text-xs text-[#8A867C] max-w-xs">
              Inspect AI replies, pause automation for human takeover, or send a manual DM.
            </p>
          </div>
        ) : (
          <>
            <header className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#141419]">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#F0643E] to-[#D97706] text-white flex items-center justify-center text-xs font-bold">
                  {initials(activeChat.username, lead?.name)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#F4F1EA]">
                      {activeChat.username ? `@${activeChat.username}` : activeChat.igScopedUserId}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        activeChat.within24hWindow
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-white/5 text-[#8A867C] border border-white/10'
                      }`}
                    >
                      {activeChat.within24hWindow ? '24h Window Open' : '24h Window Closed'}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[#6E6B64] mt-0.5">
                    IGSID: {activeChat.igScopedUserId}
                  </p>
                </div>
              </div>

              <button
                onClick={handleTogglePause}
                disabled={togglingPause}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.97] border ${
                  activeChat.botPaused
                    ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500 shadow-sm'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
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
              <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between text-xs text-amber-200 animate-fade-in">
                <span>
                  <strong>Human takeover active</strong>
                  {activeChat.pauseReason ? ` (${activeChat.pauseReason.replace('_', ' ')})` : ''} — AI
                  replies are paused for this student.
                </span>
              </div>
            )}

            {banner && (
              <div
                className={`mx-6 mt-3 animate-fade-in rounded-xl px-4 py-2.5 text-xs font-medium border ${
                  banner.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {banner.text}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {messages.map((m) => {
                const isInbound = m.direction === 'inbound';
                const isHuman = m.senderType === 'human';
                return (
                  <div
                    key={m._id}
                    className={`animate-msg flex flex-col ${isInbound ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap transition ${
                        isInbound
                          ? 'bg-[#1A1A22] border border-white/10 text-[#F4F1EA] rounded-bl-sm shadow-sm'
                          : isHuman
                            ? 'bg-[#0F766E] text-white rounded-br-sm shadow-md'
                            : 'bg-gradient-to-br from-[#F0643E] to-[#D94F2B] text-white rounded-br-sm shadow-md'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1 font-mono text-[10px] uppercase tracking-wider opacity-80">
                        <span>{isInbound ? 'Student' : isHuman ? 'Counselor' : 'Apex AI'}</span>
                        {m.replyToCommentId && <span>· Comment DM</span>}
                        {m.contextType && m.contextType !== 'dm' && (
                          <span>· {m.contextType.replace('_', ' ')}</span>
                        )}
                        {m.status === 'failed' && (
                          <span className="rounded bg-black/30 px-1.5 py-0.5 text-rose-200 font-semibold">
                            Delivery Failed
                          </span>
                        )}
                      </div>
                      {m.text}
                    </div>
                    <span className="mt-1 font-mono text-[10px] text-[#6E6B64]">
                      {formatTime(m.createdAt)}
                    </span>
                  </div>
                );
              })}
              <div ref={threadEndRef} />
            </div>

            <form
              onSubmit={handleSendReply}
              className="p-4 border-t border-white/10 bg-[#141419]"
            >
              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0D0D10] p-1.5 focus-within:border-[#F0643E] transition-all duration-200">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply manually as counselor (automatically pauses AI)..."
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-[#F4F1EA] placeholder-[#6E6B64] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="rounded-xl bg-[#F0643E] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:brightness-110 active:scale-[0.97] disabled:opacity-40"
                >
                  {sending ? 'Sending...' : 'Send DM'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Right: Student Lead Dossier */}
      <aside className="lg:col-span-3 border-l border-white/10 bg-[#121216] p-5 overflow-y-auto">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8A867C] mb-4">
          Student Dossier
        </h3>
        {!activeChat ? (
          <p className="text-xs text-[#6E6B64]">Select a conversation to view lead details.</p>
        ) : !lead ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#16161B] p-5 text-xs text-[#8A867C] leading-relaxed">
            No contact details extracted yet. When the student mentions their name, phone, email, or
            target JEE batch, the AI captures it here automatically.
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            <div className="studio-card rounded-2xl p-4 space-y-3 text-xs">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#6E6B64]">Full Name</span>
                <p className="text-sm font-bold text-[#F4F1EA] mt-0.5">{lead.name || '—'}</p>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#6E6B64]">Phone</span>
                <p className="font-mono text-xs text-[#F4F1EA] mt-0.5">{lead.phone || '—'}</p>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#6E6B64]">Email</span>
                <p className="text-xs text-[#D8D4CA] break-all mt-0.5">{lead.email || '—'}</p>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#6E6B64]">Batch Interest</span>
                <p className="text-xs font-semibold text-[#F0643E] mt-0.5">
                  {lead.interest || '—'}
                </p>
              </div>
            </div>

            <div className="studio-card space-y-3 rounded-2xl p-4">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#8A867C] mb-1">
                  Pipeline Status
                </label>
                <select
                  value={leadStatus}
                  onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D10] px-3 py-2 text-xs font-semibold text-[#F4F1EA] focus:border-[#F0643E] focus:outline-none"
                >
                  <option value="new">New Inquiry</option>
                  <option value="contacted">Contacted</option>
                  <option value="enrolled">Enrolled</option>
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#8A867C] mb-1">
                  Counselor Notes
                </label>
                <textarea
                  rows={4}
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D10] px-3 py-2 text-xs text-[#F4F1EA] placeholder-[#6E6B64] focus:border-[#F0643E] focus:outline-none"
                  placeholder="Preferred batch, follow-up call summary..."
                />
              </div>

              <button
                onClick={handleSaveLead}
                disabled={savingLead}
                className="w-full rounded-xl bg-[#F0643E] hover:brightness-110 px-3 py-2 text-xs font-semibold text-white transition-all duration-200 active:scale-[0.98]"
              >
                {savingLead ? 'Saving...' : 'Save Dossier'}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
