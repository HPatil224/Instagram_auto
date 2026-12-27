import { useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken, setUnauthorizedHandler } from './api/client';
import { AnalyticsView } from './components/AnalyticsView';
import { ChatsView } from './components/ChatsView';
import { CommentsView } from './components/CommentsView';
import { LeadsView } from './components/LeadsView';
import { LoginView } from './components/LoginView';
import { LogsView } from './components/LogsView';
import { PublishView } from './components/PublishView';
import { RulesView } from './components/RulesView';

type Tab = 'chats' | 'leads' | 'comments' | 'analytics' | 'publish' | 'rules' | 'logs';

const NAV_ITEMS: Array<{ id: Tab; label: string; badge?: string }> = [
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
      <div className="min-h-screen bg-[#F6F5F0] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#57564F]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#E8502C] animate-ping" />
          <span className="font-medium">Opening Apex Studio...</span>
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
    <div className="min-h-screen bg-[#F6F5F0] text-[#141413] flex flex-col">
      <header className="sticky top-0 z-30 h-16 border-b border-[#E6E4DC] bg-[#FAF9F5]/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141413] text-white font-display text-xl italic shadow-sm">
            A
          </div>
          <div className="hidden sm:block">
            <span className="font-bold text-sm text-[#141413] block leading-none tracking-tight">
              Apex JEE Academy
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#7A786F] mt-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              @apex_jee_academy
            </span>
          </div>
        </div>

        {/* Center Floating Segmented Navigation */}
        <nav className="flex items-center gap-1 rounded-full border border-[#E6E4DC] bg-[#EFEDE6] p-1 shadow-inner">
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.97] ${
                  active
                    ? 'bg-white text-[#141413] shadow-sm'
                    : 'text-[#6B6960] hover:text-[#141413]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden md:inline font-mono text-[11px] text-[#7A786F]">
            {username}
          </span>
          <button
            onClick={handleLogout}
            className="rounded-full border border-[#E2E0D8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#57564F] shadow-sm transition-all duration-200 hover:border-[#141413] hover:text-[#141413] active:scale-[0.97]"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main key={tab} className="flex-1 min-h-0 animate-fade-up">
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
