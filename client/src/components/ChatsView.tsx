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
          ? 'Bot paused for this chat. Automated replies are disabled.'
          : 'Bot resumed for this chat.',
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
        setBanner({ type: 'ok', text: 'Manual reply sent & bot automatically paused.' });
      } else {
        setBanner({
          type: 'err',
          text: `Saved reply & paused bot, but Meta delivery failed: ${res.deliveryError ?? 'Unknown error'}`,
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
      setBanner({ type: 'ok', text: 'Lead details saved.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save lead' });
    } finally {
      setSavingLead(false);
    }
  }

  return (
    <div className="grid h-[calc(100vh-4rem)] grid-cols-1 lg:grid-cols-12 overflow-hidden">
      {/* Left: Conversation List */}
      <aside className="lg:col-span-3 border-r border-slate-800 bg-slate-900/60 flex flex-col min-h-0">
        <div className="p-4 border-b border-slate-800 space-y-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search @username, name, message..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <div className="flex gap-1.5">
            {(['all', 'active', 'paused'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterMode(mode)}
                className={`flex-1 rounded-md px-2 py-1 text-xs font-medium capitalize transition ${
                  filterMode === mode
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
          {filteredChats.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No conversations found.</div>
          ) : (
            filteredChats.map((c) => {
              const selected = c._id === selectedChatId;
              return (
                <button
                  key={c._id}
                  onClick={() => onSelectChat(c._id)}
                  className={`w-full text-left p-4 transition ${
                    selected ? 'bg-indigo-600/15 border-l-2 border-l-indigo-500' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-white truncate">
                      {c.username ? `@${c.username}` : c.lead?.name ?? c.igScopedUserId}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        c.botPaused
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {c.botPaused ? 'Paused' : 'Bot'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                    {c.lastMessagePreview || 'No messages yet'}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                    <span>{formatTime(c.updatedAt)}</span>
                    {c.within24hWindow && <span className="text-sky-400">24h open</span>}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Center: Thread & Manual Reply */}
      <section className="lg:col-span-6 flex flex-col bg-slate-950 min-h-0">
        {!activeChat ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
            Select a conversation to view messages and take over manually.
          </div>
        ) : (
          <>
            <header className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white">
                    {activeChat.username ? `@${activeChat.username}` : activeChat.igScopedUserId}
                  </h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      activeChat.within24hWindow
                        ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {activeChat.within24hWindow ? '24h Window Open' : '24h Window Closed'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  IGSID: {activeChat.igScopedUserId}
                  {activeChat.botPaused && activeChat.pauseReason
                    ? ` · Paused (${activeChat.pauseReason.replace('_', ' ')})`
                    : ''}
                </p>
              </div>

              <button
                onClick={handleTogglePause}
                disabled={togglingPause}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition border ${
                  activeChat.botPaused
                    ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30'
                    : 'bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/30'
                }`}
              >
                {togglingPause
                  ? 'Updating...'
                  : activeChat.botPaused
                    ? 'Resume Bot'
                    : 'Pause Bot (Human Takeover)'}
              </button>
            </header>

            {banner && (
              <div
                className={`mx-5 mt-3 rounded-lg px-3.5 py-2 text-xs border ${
                  banner.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {banner.text}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {messages.map((m) => {
                const isInbound = m.direction === 'inbound';
                const isHuman = m.senderType === 'human';
                return (
                  <div
                    key={m._id}
                    className={`flex flex-col ${isInbound ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap shadow ${
                        isInbound
                          ? 'bg-slate-800 text-slate-100 rounded-bl-sm'
                          : isHuman
                            ? 'bg-emerald-700/80 text-white rounded-br-sm'
                            : 'bg-indigo-600 text-white rounded-br-sm'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1 text-[10px] uppercase tracking-wider opacity-80 font-semibold">
                        <span>
                          {isInbound ? 'Student' : isHuman ? 'Human Agent' : 'AI Bot'}
                        </span>
                        {m.replyToCommentId && <span>· Private Reply</span>}
                        {m.status === 'failed' && (
                          <span className="text-rose-200 bg-rose-900/60 px-1.5 py-0.2 rounded">
                            Failed
                          </span>
                        )}
                      </div>
                      {m.text}
                    </div>
                    <span className="mt-1 text-[10px] text-slate-500">{formatTime(m.createdAt)}</span>
                  </div>
                );
              })}
              <div ref={threadEndRef} />
            </div>

            <form
              onSubmit={handleSendReply}
              className="p-4 border-t border-slate-800 bg-slate-900/40 space-y-2"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a manual reply via Instagram DM..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
                >
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Sending a manual reply automatically pauses the bot for this chat.
              </p>
            </form>
          </>
        )}
      </section>

      {/* Right: Linked Lead Details */}
      <aside className="lg:col-span-3 border-l border-slate-800 bg-slate-900/40 p-5 overflow-y-auto">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
          Captured Lead
        </h3>
        {!activeChat ? (
          <p className="text-xs text-slate-500">No chat selected.</p>
        ) : !lead ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-4 text-xs text-slate-400">
            No lead details captured yet in this conversation. When the user shares their name, phone,
            email, or batch interest, it appears here automatically.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5 text-xs">
              <div>
                <span className="text-slate-500">Name</span>
                <p className="text-sm font-semibold text-white">{lead.name || '—'}</p>
              </div>
              <div>
                <span className="text-slate-500">Phone</span>
                <p className="text-slate-200">{lead.phone || '—'}</p>
              </div>
              <div>
                <span className="text-slate-500">Email</span>
                <p className="text-slate-200 break-all">{lead.email || '—'}</p>
              </div>
              <div>
                <span className="text-slate-500">Interest</span>
                <p className="text-indigo-300 font-medium">{lead.interest || '—'}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Lead Status</label>
                <select
                  value={leadStatus}
                  onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="enrolled">Enrolled</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Counselor Notes</label>
                <textarea
                  rows={4}
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  placeholder="Follow-up notes, preferred batch..."
                />
              </div>

              <button
                onClick={handleSaveLead}
                disabled={savingLead}
                className="w-full rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 text-xs font-semibold text-white transition"
              >
                {savingLead ? 'Saving...' : 'Save Lead Notes'}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
