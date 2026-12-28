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
  title: string;
  icon: (active: boolean) => ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'analytics',
    label: 'Overview',
    title: 'Dashboard',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
    ),
  },
  {
    id: 'chats',
    label: 'Inbox',
    title: 'DM Inbox & Human Takeover',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h6m-7 8 3.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1v3Z" />
      </svg>
    ),
  },
  {
    id: 'leads',
    label: 'Leads',
    title: 'Student Pipeline',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4 7a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z" />
      </svg>
    ),
  },
  {
    id: 'comments',
    label: 'Comments',
    title: 'Comments & Moderation',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z" />
      </svg>
    ),
  },
  {
    id: 'publish',
    label: 'Studio',
    title: 'Content Studio',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m8 15 3-3 3 3 4-5 3 3" />
      </svg>
    ),
  },
  {
    id: 'rules',
    label: 'Playbook',
    title: 'Automation Playbook',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 2 4 14h7l-1 8 10-12h-7l0-8Z" />
      </svg>
    ),
  },
  {
    id: 'logs',
    label: 'Logs',
    title: 'Observability & Logs',
    icon: (active) => (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.9}>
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
      <div className="min-h-screen bg-[#EEF1F8] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-[#5B50B4]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF6B8B] animate-ping" />
          <span>Loading Apex Studio...</span>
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

  const currentNav = NAV_ITEMS.find((n) => n.id === tab) ?? NAV_ITEMS[0];

  return (
    <div className="relative min-h-screen w-full bg-[#EEF1F8] text-[#181833] flex flex-col md:flex-row">
      <InteractiveBackground />

      {/* Desktop Left Vertical Indigo Rail */}
      <aside className="hidden md:flex sticky top-3 h-[calc(100vh-1.5rem)] w-[74px] shrink-0 m-3 mr-0 z-30 flex-col items-center justify-between rounded-[24px] hero-indigo py-5 text-white">
        <div className="flex flex-col items-center gap-6">
          {/* Brand Emblem */}
          <button
            onClick={() => setTab('analytics')}
            title="Apex JEE Academy"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-lg font-extrabold tracking-tight text-white hover:bg-white/25 transition"
          >
            A
          </button>

          <nav className="flex flex-col items-center gap-2.5">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  title={item.label}
                  className={`group relative flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-200 ${
                    active
                      ? 'bg-white text-[#5246AD] shadow-md'
                      : 'text-white/75 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  {item.icon(active)}
                  <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-lg bg-[#181833] px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          title="Sign Out"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-white/75 hover:bg-white/15 hover:text-white transition"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
          </svg>
        </button>
      </aside>

      {/* Mobile Top Nav */}
      <header className="md:hidden sticky top-0 z-30 hero-indigo px-4 py-3 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 font-bold text-sm">
            A
          </div>
          <span className="font-bold text-sm">Apex Studio</span>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold shrink-0 transition ${
                tab === item.id ? 'bg-white text-[#5246AD]' : 'text-white/80 hover:bg-white/15'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Light Workspace */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        <header className="px-5 sm:px-8 pt-5 pb-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6A6C8E]">
              Primary
            </span>
            <h1 className="animate-text-reveal text-2xl sm:text-3xl font-bold tracking-tight text-[#181833]">
              {currentNav.title}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#363858] shadow-studio">
              <span className="h-2 w-2 rounded-full bg-[#FF6B8B]" />
              <span>@apex_jee_academy</span>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-1.5 shadow-studio">
              <div className="h-7 w-7 rounded-lg bg-[#5246AD] text-white flex items-center justify-center text-xs font-bold uppercase">
                {username.slice(0, 1)}
              </div>
              <span className="text-xs font-semibold text-[#181833]">{username}</span>
              <button
                onClick={handleLogout}
                className="md:hidden text-xs font-semibold text-[#FF6384] ml-1"
              >
                Exit
              </button>
            </div>
          </div>
        </header>

        <main key={tab} className="flex-1 w-full min-h-0 animate-fade-up">
          {tab === 'analytics' && <AnalyticsView />}
          {tab === 'chats' && (
            <ChatsView selectedChatId={selectedChatId} onSelectChat={setSelectedChatId} />
          )}
          {tab === 'leads' && <LeadsView onOpenChat={openChatFromLead} />}
          {tab === 'comments' && <CommentsView />}
          {tab === 'publish' && <PublishView />}
          {tab === 'rules' && <RulesView />}
          {tab === 'logs' && <LogsView />}
        </main>
      </div>
    </div>
  );
}
