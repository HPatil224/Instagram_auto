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
    <div className="max-w-[1440px] mx-auto p-3 sm:p-5">
      <div className="grid h-[calc(100vh-6.5rem)] grid-cols-1 lg:grid-cols-12 rounded-3xl border border-[#E6E4DC] bg-white shadow-studio overflow-hidden">
        {/* Left: Conversations List */}
        <aside className="lg:col-span-3 border-r border-[#EEEDE7] bg-[#FAF9F5]/60 flex flex-col min-h-0">
          <div className="p-4 border-b border-[#EEEDE7] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-[#141413]">Messages</h2>
              <span className="font-mono text-[11px] rounded-full bg-[#EFEDE6] px-2.5 py-0.5 text-[#57564F]">
                {filteredChats.length}
              </span>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search @handle or message..."
              className="w-full rounded-xl border border-[#E2E0D8] bg-white px-3.5 py-2 text-xs text-[#141413] placeholder-[#A3A096] transition focus:border-[#141413] focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#EFEDE6] p-1">
              {(['all', 'active', 'paused'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilterMode(mode)}
                  className={`rounded-lg py-1 text-[11px] font-semibold capitalize transition-all duration-200 ${
                    filterMode === mode
                      ? 'bg-white text-[#141413] shadow-sm'
                      : 'text-[#6B6960] hover:text-[#141413]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredChats.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8C897E]">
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
                    className={`w-full text-left rounded-2xl p-3 transition-all duration-200 flex items-start gap-3 ${
                      selected
                        ? 'bg-white shadow-studio border border-[#E6E4DC]'
                        : 'hover:bg-white/70 border border-transparent'
                    }`}
                  >
                    <div
                      className={`shrink-0 h-10 w-10 rounded-full p-[2px] ${
                        c.within24hWindow
                          ? 'bg-gradient-to-tr from-[#F59E0B] via-[#E8502C] to-[#DB2777]'
                          : 'bg-[#E2E0D8]'
                      }`}
                    >
                      <div className="h-full w-full rounded-full bg-white flex items-center justify-center font-bold text-xs text-[#141413]">
                        {initials(c.username, c.lead?.name)}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-[#141413] truncate">
                          {displayName}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            c.botPaused
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {c.botPaused ? 'Paused' : 'Auto'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#6B6960] line-clamp-1">
                        {c.lastMessagePreview || 'No messages yet'}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#9A978C]">
                        <span>{formatTime(c.updatedAt)}</span>
                        {c.within24hWindow && <span className="text-[#E8502C]">24h open</span>}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Center: Active Conversation Thread */}
        <section className="lg:col-span-6 flex flex-col bg-white min-h-0">
          {!activeChat ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="h-14 w-14 rounded-2xl bg-[#F6F5F0] border border-[#E6E4DC] flex items-center justify-center font-display text-3xl italic text-[#E8502C]">
                A
              </div>
              <p className="mt-3 text-sm font-semibold text-[#141413]">Select a conversation</p>
              <p className="mt-1 text-xs text-[#7A786F] max-w-xs">
                Inspect AI replies, pause automation for human takeover, or send a manual DM.
              </p>
            </div>
          ) : (
            <>
              <header className="px-6 py-4 border-b border-[#EEEDE7] flex flex-wrap items-center justify-between gap-3 bg-white">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-[#141413] text-white flex items-center justify-center text-xs font-bold">
                    {initials(activeChat.username, lead?.name)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#141413]">
                        {activeChat.username ? `@${activeChat.username}` : activeChat.igScopedUserId}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          activeChat.within24hWindow
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#F6F5F0] text-[#7A786F] border border-[#E2E0D8]'
                        }`}
                      >
                        {activeChat.within24hWindow ? '24h Window Open' : '24h Window Closed'}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[#8C897E] mt-0.5">
                      IGSID: {activeChat.igScopedUserId}
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleTogglePause}
                  disabled={togglingPause}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.97] border ${
                    activeChat.botPaused
                      ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                      : 'bg-[#FFF5EB] border-[#FCD5B5] text-[#B45309] hover:bg-[#FFEDD5]'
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
                <div className="px-6 py-2 bg-amber-50/90 border-b border-amber-200/80 flex items-center justify-between text-xs text-amber-900 animate-fade-in">
                  <span>
                    <strong>Human takeover active</strong>
                    {activeChat.pauseReason ? ` (${activeChat.pauseReason.replace('_', ' ')})` : ''} —
                    AI replies are paused for this student.
                  </span>
                </div>
              )}

              {banner && (
                <div
                  className={`mx-6 mt-3 animate-fade-in rounded-xl px-4 py-2.5 text-xs font-medium border ${
                    banner.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {banner.text}
                </div>
              )}

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 bg-[#FCFBF8]">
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
                            ? 'bg-white border border-[#E6E4DC] text-[#141413] rounded-bl-sm shadow-sm'
                            : isHuman
                              ? 'bg-[#0F766E] text-white rounded-br-sm shadow-sm'
                              : 'bg-[#141413] text-[#FAF9F5] rounded-br-sm shadow-sm'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1 font-mono text-[10px] uppercase tracking-wider opacity-70">
                          <span>
                            {isInbound ? 'Student' : isHuman ? 'Counselor' : 'Apex AI'}
                          </span>
                          {m.replyToCommentId && <span>· Comment DM</span>}
                          {m.contextType && m.contextType !== 'dm' && (
                            <span>· {m.contextType.replace('_', ' ')}</span>
                          )}
                          {m.status === 'failed' && (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200 font-semibold">
                              Delivery Failed
                            </span>
                          )}
                        </div>
                        {m.text}
                      </div>
                      <span className="mt-1 font-mono text-[10px] text-[#9A978C]">
                        {formatTime(m.createdAt)}
                      </span>
                    </div>
                  );
                })}
                <div ref={threadEndRef} />
              </div>

              <form
                onSubmit={handleSendReply}
                className="p-4 border-t border-[#EEEDE7] bg-white space-y-2"
              >
                <div className="flex items-center gap-2 rounded-2xl border border-[#E2E0D8] bg-[#FAF9F5] p-1.5 focus-within:border-[#141413] focus-within:bg-white transition-all duration-200">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply manually as counselor (automatically pauses AI)..."
                    className="flex-1 bg-transparent px-3 py-2 text-sm text-[#141413] placeholder-[#A3A096] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="rounded-xl bg-[#E8502C] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#D14320] active:scale-[0.97] disabled:opacity-40"
                  >
                    {sending ? 'Sending...' : 'Send DM'}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>

        {/* Right: Student Lead Dossier */}
        <aside className="lg:col-span-3 border-l border-[#EEEDE7] bg-[#FAF9F5]/60 p-5 overflow-y-auto">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7A786F] mb-4">
            Student Dossier
          </h3>
          {!activeChat ? (
            <p className="text-xs text-[#8C897E]">Select a conversation to view lead details.</p>
          ) : !lead ? (
            <div className="rounded-2xl border border-dashed border-[#D8D5CB] bg-white/60 p-5 text-xs text-[#6B6960] leading-relaxed">
              No contact details extracted yet. When the student mentions their name, phone, email,
              or target JEE batch, the AI captures it here automatically.
            </div>
          ) : (
            <div className="space-y-4 animate-fade-in">
              <div className="rounded-2xl border border-[#E6E4DC] bg-white p-4 shadow-sm space-y-3 text-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#8C897E]">Full Name</span>
                  <p className="text-sm font-bold text-[#141413] mt-0.5">{lead.name || '—'}</p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#8C897E]">Phone</span>
                  <p className="font-mono text-xs text-[#141413] mt-0.5">{lead.phone || '—'}</p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#8C897E]">Email</span>
                  <p className="text-xs text-[#141413] break-all mt-0.5">{lead.email || '—'}</p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#8C897E]">Batch Interest</span>
                  <p className="text-xs font-semibold text-[#E8502C] mt-0.5">
                    {lead.interest || '—'}
                  </p>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[#E6E4DC] bg-white p-4 shadow-sm">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A786F] mb-1">
                    Pipeline Status
                  </label>
                  <select
                    value={leadStatus}
                    onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                    className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs font-semibold text-[#141413] focus:border-[#141413] focus:outline-none"
                  >
                    <option value="new">New Inquiry</option>
                    <option value="contacted">Contacted</option>
                    <option value="enrolled">Enrolled</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A786F] mb-1">
                    Counselor Notes
                  </label>
                  <textarea
                    rows={4}
                    value={leadNotes}
                    onChange={(e) => setLeadNotes(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] placeholder-[#A3A096] focus:border-[#141413] focus:outline-none"
                    placeholder="Preferred batch, follow-up call summary..."
                  />
                </div>

                <button
                  onClick={handleSaveLead}
                  disabled={savingLead}
                  className="w-full rounded-xl bg-[#141413] hover:bg-[#2A2A27] px-3 py-2 text-xs font-semibold text-white transition-all duration-200 active:scale-[0.98]"
                >
                  {savingLead ? 'Saving...' : 'Save Dossier'}
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
