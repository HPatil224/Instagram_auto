import { useEffect, useState } from 'react';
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

type Tab = 'chats' | 'leads' | 'comments' | 'analytics' | 'publish' | 'rules' | 'logs';

const NAV_ITEMS: Array<{ id: Tab; label: string }> = [
  { id: 'chats', label: 'Inbox' },
  { id: 'leads', label: 'Leads' },
  { id: 'comments', label: 'Comments' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'publish', label: 'Studio' },
  { id: 'rules', label: 'Playbook' },
  { id: 'logs', label: 'Logs' },
];

export default function App() {
  const [username, setUsername] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<Tab>('chats');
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
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#A1A1AA]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F0643E] animate-ping" />
          <span className="font-medium">Booting Apex Studio...</span>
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
    <div className="relative min-h-screen w-full bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <InteractiveBackground />

      <header className="sticky top-0 z-30 h-16 border-b border-white/10 bg-[#09090B]/80 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F0643E] to-[#F59E0B] text-white font-display text-xl italic shadow-md shadow-[#F0643E]/20">
            A
          </div>
          <div className="hidden sm:block">
            <span className="font-bold text-sm text-[#FAFAFA] block leading-none tracking-tight">
              Apex JEE Academy
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#71717A] mt-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F0643E] animate-pulse" />
              @apex_jee_academy
            </span>
          </div>
        </div>

        {/* Center Navigation Pill */}
        <nav className="flex items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-[#121216] p-1">
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`shrink-0 rounded-full px-3.5 sm:px-4 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.97] ${
                  active
                    ? 'bg-gradient-to-r from-[#F0643E] to-[#F59E0B] text-white shadow-sm'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden md:inline font-mono text-[11px] text-[#71717A]">
            {username}
          </span>
          <button
            onClick={handleLogout}
            className="rounded-full border border-white/10 bg-[#16161B] px-3.5 py-1.5 text-xs font-semibold text-[#D4D4D8] transition-all duration-200 hover:border-white/25 hover:text-white active:scale-[0.97]"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main key={tab} className="relative z-10 flex-1 w-full min-h-0 animate-fade-up">
        {tab === 'chats' && (
          <ChatsView selectedChatId={selectedChatId} onSelectChat={setSelectedChatId} />
        )}
        {tab === 'leads' && <LeadsView onOpenChat={openChatFromLead} />}
        {tab === 'comments' && <CommentsView />}
        {tab === 'analytics' && <AnalyticsView />}
        {tab === 'publish' && <PublishView />}
        {tab === 'rules' && <RulesView />}
        {tab === 'logs' && <LogsView />}
      </main>
    </div>
  );
}
