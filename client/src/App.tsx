import { useEffect, useState, type ReactNode } from 'react';
import { api, getStoredToken, setStoredToken, setUnauthorizedHandler } from './api/client';
import { AnalyticsView } from './components/AnalyticsView';
import { ChatsView } from './components/ChatsView';
import { CommentsView } from './components/CommentsView';
import { InteractiveBackground } from './components/InteractiveBackground';
import { LeadsView } from './components/LeadsView';
import { LoginView } from './components/LoginView';
import { LogsView } from './components/LogsView';
import { PublishView } from './components/PublishView';
import { RulesView } from './components/RulesView';

type Tab = 'analytics' | 'chats' | 'leads' | 'comments' | 'publish' | 'rules' | 'logs';

interface NavItem {
  id: Tab;
  label: string;
  icon: (active: boolean) => ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'analytics',
    label: 'Analytics',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.5 8.5 8l4 4L21 4.5M21 4.5h-5m5 0v5M4 20h16" />
      </svg>
    ),
  },
  {
    id: 'chats',
    label: 'Inbox',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h6m-7 8 3.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1v3Z" />
      </svg>
    ),
  },
  {
    id: 'leads',
    label: 'Leads',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4 7a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z" />
      </svg>
    ),
  },
  {
    id: 'comments',
    label: 'Comments',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z" />
      </svg>
    ),
  },
  {
    id: 'rules',
    label: 'Flow Builder',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 2 4 14h7l-1 8 10-12h-7l0-8Z" />
      </svg>
    ),
  },
  {
    id: 'publish',
    label: 'Studio',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m8 15 3-3 3 3 4-5 3 3" />
      </svg>
    ),
  },
  {
    id: 'logs',
    label: 'Logs',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19V5m0 14h16M8 15v-4m4 4V7m4 8v-2" />
      </svg>
    ),
  },
];

export default function App() {
  const [username, setUsername] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<Tab>('analytics');
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedHandler(() => setUsername(null));
    const token = getStoredToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((res) => setUsername(res.username))
      .catch(() => {
        setStoredToken(null);
        setUsername(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F6F7FB] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#833AB4]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#E1306C] animate-ping" />
          <span>Loading Apex Instagram Studio...</span>
        </div>
      </div>
    );
  }

  if (!username) {
    return <LoginView onSuccess={(user) => setUsername(user)} />;
  }

  function handleLogout() {
    setStoredToken(null);
    setUsername(null);
  }

  function openChatFromLead(conversationId: string) {
    setSelectedChatId(conversationId);
    setTab('chats');
  }

  return (
    <div className="relative min-h-screen w-full bg-[#F6F7FB] text-[#111827] flex flex-col">
      <InteractiveBackground />

      {/* Always-Visible Instagram Brand Header & Nav */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          {/* Instagram Logo Badge + Account */}
          <button
            onClick={() => setTab('analytics')}
            className="flex items-center gap-3 shrink-0 text-left group"
          >
            <div className="h-9 w-9 rounded-xl ig-gradient-diag flex items-center justify-center text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-extrabold tracking-tight text-slate-900 leading-none">
                <span className="ig-text-gradient">INSTAGRAM</span>{' '}
                <span className="text-slate-800">STUDIO</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                @apex_jee_academy
              </div>
            </div>
          </button>

          {/* Center Navigation Bar */}
          <nav className="flex items-center gap-1 overflow-x-auto py-1 px-1 rounded-xl bg-slate-100/90">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'ig-gradient text-white'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {item.icon(active)}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* User + Sign Out */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2 rounded-lg bg-slate-100 px-2.5 py-1.5">
              <div className="h-6 w-6 rounded-md ig-gradient-diag text-white flex items-center justify-center text-[11px] font-bold uppercase">
                {username.slice(0, 1)}
              </div>
              <span className="text-xs font-semibold text-slate-700">{username}</span>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#E1306C]/40 hover:text-[#E1306C] transition"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main key={tab} className="relative z-10 flex-1 w-full min-h-0 animate-fade-up">
        {tab === 'analytics' && <AnalyticsView />}
        {tab === 'chats' && (
          <ChatsView selectedChatId={selectedChatId} onSelectChat={setSelectedChatId} />
        )}
        {tab === 'leads' && <LeadsView onOpenChat={openChatFromLead} />}
        {tab === 'comments' && <CommentsView />}
        {tab === 'rules' && <RulesView />}
        {tab === 'publish' && <PublishView />}
        {tab === 'logs' && <LogsView />}
      </main>
    </div>
  );
}
