import { useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken, setUnauthorizedHandler } from './api/client';
import { ChatsView } from './components/ChatsView';
import { LeadsView } from './components/LeadsView';
import { LoginView } from './components/LoginView';
import { PublishView } from './components/PublishView';
import { RulesView } from './components/RulesView';

type Tab = 'chats' | 'leads' | 'publish' | 'rules';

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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-sm text-slate-400">
        Loading Apex JEE Console...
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="h-16 border-b border-slate-800 bg-slate-900/90 px-5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
              A
            </div>
            <div>
              <span className="font-bold text-sm text-white block leading-none">
                Apex JEE Academy
              </span>
              <span className="text-[11px] text-slate-400">@apex_jee_academy</span>
            </div>
          </div>

          <nav className="flex items-center gap-1">
            {(
              [
                { id: 'chats', label: 'Chats' },
                { id: 'leads', label: 'Leads' },
                { id: 'publish', label: 'Publish & Schedule' },
                { id: 'rules', label: 'Rules & KB' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-xs text-slate-400">
            Signed in as <strong className="text-slate-200">{username}</strong>
          </span>
          <button
            onClick={handleLogout}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0">
        {tab === 'chats' && (
          <ChatsView selectedChatId={selectedChatId} onSelectChat={setSelectedChatId} />
        )}
        {tab === 'leads' && <LeadsView onOpenChat={openChatFromLead} />}
        {tab === 'publish' && <PublishView />}
        {tab === 'rules' && <RulesView />}
      </main>
    </div>
  );
}
