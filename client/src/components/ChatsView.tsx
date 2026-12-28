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
    <div className="w-full h-[calc(100vh-5.5rem)] px-5 sm:px-8 pb-5 pt-2 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
      {/* Left: Conversations List */}
      <aside className="lg:col-span-3 studio-card rounded-[20px] flex flex-col min-h-0 overflow-hidden">
        <div className="p-4 border-b border-[#EEF1F8] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#181833]">Conversations</h2>
            <span className="rounded-full bg-[#EEF1F8] px-2.5 py-0.5 text-[11px] font-bold text-[#5246AD]">
              {filteredChats.length}
            </span>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search @handle or message..."
            className="w-full rounded-xl bg-[#F4F6FB] px-3.5 py-2 text-xs text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
          />
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#EEF1F8] p-1">
            {(['all', 'active', 'paused'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterMode(mode)}
                className={`rounded-lg py-1 text-[11px] font-semibold capitalize transition ${
                  filterMode === mode
                    ? 'bg-[#5246AD] text-white shadow-sm'
                    : 'text-[#646787] hover:text-[#181833]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {filteredChats.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6A6C8E]">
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
                    selected ? 'bg-[#EEF0FB]' : 'hover:bg-[#F7F8FC]'
                  }`}
                >
                  <div
                    className={`shrink-0 h-10 w-10 rounded-full flex items-center justify-center font-bold text-xs ${
                      c.within24hWindow
                        ? 'bg-[#5246AD] text-white'
                        : 'bg-[#EEF1F8] text-[#4A4C6E]'
                    }`}
                  >
                    {initials(c.username, c.lead?.name)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#181833] truncate">
                        {displayName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 shrink-0 text-[10px] font-bold ${
                          c.botPaused ? 'text-[#E11D48]' : 'text-[#5246AD]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            c.botPaused ? 'bg-[#FF6384]' : 'bg-[#22C55E]'
                          }`}
                        />
                        {c.botPaused ? 'Paused' : 'Auto'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5B5E7D] line-clamp-1">
                      {c.lastMessagePreview || 'No messages yet'}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-[#7A7D9C]">
                      <span>{formatTime(c.updatedAt)}</span>
                      {c.within24hWindow && (
                        <span className="text-[#16A34A] font-semibold">24h open</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Center: Active Conversation Thread */}
      <section className="lg:col-span-6 studio-card rounded-[20px] flex flex-col min-h-0 overflow-hidden">
        {!activeChat ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="h-12 w-12 rounded-2xl hero-indigo text-white flex items-center justify-center text-lg font-extrabold">
              A
            </div>
            <p className="mt-3 text-sm font-bold text-[#181833]">Select a conversation</p>
            <p className="mt-1 text-xs text-[#646787] max-w-xs">
              Inspect AI replies, pause automation for human takeover, or send a manual DM.
            </p>
          </div>
        ) : (
          <>
            <header className="px-5 py-3.5 border-b border-[#EEF1F8] flex flex-wrap items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full hero-indigo text-white flex items-center justify-center text-xs font-bold">
                  {initials(activeChat.username, lead?.name)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#181833]">
                      {activeChat.username ? `@${activeChat.username}` : activeChat.igScopedUserId}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        activeChat.within24hWindow
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#EEF1F8] text-[#646787]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          activeChat.within24hWindow ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
                        }`}
                      />
                      {activeChat.within24hWindow ? '24h Open' : '24h Closed'}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[#6A6C8E] mt-0.5">
                    IGSID: {activeChat.igScopedUserId}
                  </p>
                </div>
              </div>

              <button
                onClick={handleTogglePause}
                disabled={togglingPause}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                  activeChat.botPaused
                    ? 'hero-coral text-white'
                    : 'bg-[#EEF0FB] text-[#5246AD] hover:bg-[#5246AD] hover:text-white'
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
              <div className="px-5 py-2 bg-[#FFF1F4] border-b border-[#FFD6DF] flex items-center gap-2 text-xs font-medium text-[#BE123C]">
                <span className="h-2 w-2 rounded-full bg-[#FF6384]" />
                <span>
                  <strong>Human takeover active</strong>
                  {activeChat.pauseReason ? ` (${activeChat.pauseReason.replace('_', ' ')})` : ''} —
                  AI replies are paused for this student.
                </span>
              </div>
            )}

            {banner && (
              <div
                className={`mx-5 mt-3 animate-fade-in rounded-xl px-4 py-2 text-xs font-semibold ${
                  banner.type === 'ok'
                    ? 'bg-[#EEF0FB] text-[#5246AD]'
                    : 'bg-[#FFF1F4] text-[#E11D48]'
                }`}
              >
                {banner.text}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 bg-[#F6F7FC]">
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
                          ? 'bg-white text-[#181833] rounded-bl-sm'
                          : isHuman
                            ? 'hero-coral text-white rounded-br-sm'
                            : 'hero-indigo text-white rounded-br-sm'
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
                    <span className="mt-1 text-[10px] font-medium text-[#7A7D9C]">
                      {formatTime(m.createdAt)}
                    </span>
                  </div>
                );
              })}
              <div ref={threadEndRef} />
            </div>

            <form onSubmit={handleSendReply} className="p-3.5 border-t border-[#EEF1F8] bg-white">
              <div className="flex items-center gap-2 rounded-xl bg-[#F4F6FB] p-1.5 focus-within:ring-2 focus-within:ring-[#5246AD]/30">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply manually as counselor (automatically pauses AI)..."
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-[#181833] placeholder-[#7A7D9C] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="rounded-lg hero-indigo px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
                >
                  {sending ? 'Sending...' : 'Send DM'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Right: Student Lead Dossier */}
      <aside className="lg:col-span-3 studio-card rounded-[20px] p-5 overflow-y-auto space-y-4">
        <h3 className="text-sm font-bold text-[#181833]">Student Dossier</h3>
        {!activeChat ? (
          <p className="text-xs text-[#6A6C8E]">Select a conversation to view lead details.</p>
        ) : !lead ? (
          <div className="rounded-xl bg-[#F6F7FC] p-4 text-xs text-[#5B5E7D] leading-relaxed">
            No contact details extracted yet. When the student mentions their name, phone, email, or
            target JEE batch, it appears here automatically.
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            <div className="rounded-xl bg-[#F6F7FC] p-4 space-y-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A6C8E]">
                  Full Name
                </span>
                <p className="text-sm font-bold text-[#181833] mt-0.5">{lead.name || '—'}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A6C8E]">
                  Phone
                </span>
                <p className="font-mono text-xs font-semibold text-[#181833] mt-0.5">
                  {lead.phone || '—'}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A6C8E]">
                  Email
                </span>
                <p className="text-xs font-medium text-[#363858] break-all mt-0.5">
                  {lead.email || '—'}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A6C8E]">
                  Batch Interest
                </span>
                <p className="text-xs font-bold text-[#5246AD] mt-0.5">{lead.interest || '—'}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4A4C6E] mb-1">
                  Pipeline Status
                </label>
                <select
                  value={leadStatus}
                  onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                  className="w-full rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs font-semibold text-[#181833] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                >
                  <option value="new">New Inquiry</option>
                  <option value="contacted">Contacted</option>
                  <option value="enrolled">Enrolled</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4A4C6E] mb-1">
                  Counselor Notes
                </label>
                <textarea
                  rows={4}
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  className="w-full rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                  placeholder="Preferred batch, follow-up call summary..."
                />
              </div>

              <button
                onClick={handleSaveLead}
                disabled={savingLead}
                className="w-full rounded-xl hero-indigo py-2.5 text-xs font-semibold text-white hover:brightness-110 transition active:scale-[0.98]"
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
