import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type {
  IceBreakerItem,
  KeywordRuleItem,
  KnowledgeEntryItem,
  PersistentMenuItem,
} from '../types';

const DEFAULT_ICE_BREAKERS: IceBreakerItem[] = [
  { question: 'What are the JEE Target Batch fees?', payload: 'ICE_TARGET_FEES' },
  { question: 'What are the class timings?', payload: 'ICE_TIMINGS' },
  { question: 'How does the Scholarship Test work?', payload: 'ICE_SCHOLARSHIP' },
  { question: 'I want to talk to a counselor', payload: 'ICE_COUNSELOR' },
];

const DEFAULT_MENU: PersistentMenuItem[] = [
  { type: 'postback', title: 'Batch Fees & Timings', payload: 'MENU_FEES' },
  { type: 'postback', title: 'ASAT Scholarship Test', payload: 'MENU_SCHOLARSHIP' },
  { type: 'postback', title: 'Talk to a Counselor', payload: 'MENU_COUNSELOR' },
];

export function RulesView() {
  const [rules, setRules] = useState<KeywordRuleItem[]>([]);
  const [entries, setEntries] = useState<KnowledgeEntryItem[]>([]);
  const [showNewKb, setShowNewKb] = useState(false);
  const [kbCategory, setKbCategory] = useState('batches');
  const [kbTitle, setKbTitle] = useState('');
  const [kbContent, setKbContent] = useState('');

  const [iceBreakers, setIceBreakers] = useState<IceBreakerItem[]>(DEFAULT_ICE_BREAKERS);
  const [menuItems, setMenuItems] = useState<PersistentMenuItem[]>(DEFAULT_MENU);
  const [spamEnabled, setSpamEnabled] = useState(true);
  const [spamTermsText, setSpamTermsText] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadAll() {
    const [rRes, kRes, spamRes] = await Promise.all([
      api.getRules(),
      api.getKnowledge(),
      api.getSpamShield(),
    ]);
    setRules(rRes.rules);
    setEntries(kRes.entries);
    setSpamEnabled(spamRes.config.enabled);
    setSpamTermsText(spamRes.config.blockedTerms.join(', '));

    try {
      const mp = await api.getMessengerProfile();
      if (mp.iceBreakers.length > 0) setIceBreakers(mp.iceBreakers);
      if (mp.persistentMenu.length > 0) setMenuItems(mp.persistentMenu);
    } catch {
      // Keep editable defaults
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function toggleRule(rule: KeywordRuleItem) {
    const res = await api.toggleRule(rule._id, !rule.isActive);
    setRules((prev) => prev.map((r) => (r._id === rule._id ? res.rule : r)));
  }

  async function toggleKb(entry: KnowledgeEntryItem) {
    const res = await api.toggleKnowledge(entry._id, !entry.isActive);
    setEntries((prev) => prev.map((e) => (e._id === entry._id ? res.entry : e)));
  }

  async function handleAddKb(e: FormEvent) {
    e.preventDefault();
    if (!kbTitle.trim() || !kbContent.trim()) return;
    const res = await api.createKnowledge({
      category: kbCategory.trim() || 'general',
      title: kbTitle.trim(),
      content: kbContent.trim(),
      keywords: [],
    });
    setEntries((prev) => [res.entry, ...prev]);
    setKbTitle('');
    setKbContent('');
    setShowNewKb(false);
  }

  async function handleSyncIceBreakers() {
    setBanner(null);
    try {
      const valid = iceBreakers.filter((i) => i.question.trim() && i.payload.trim());
      await api.saveIceBreakers(valid);
      setBanner({ type: 'ok', text: 'DM Ice Breakers synced to Instagram!' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Sync failed' });
    }
  }

  async function handleSyncMenu() {
    setBanner(null);
    try {
      const valid = menuItems.filter((m) => m.title.trim());
      await api.savePersistentMenu(valid);
      setBanner({ type: 'ok', text: 'Persistent Menu synced to Instagram!' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Menu sync failed' });
    }
  }

  async function handleSaveSpam() {
    setBanner(null);
    try {
      const terms = spamTermsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.saveSpamShield({ enabled: spamEnabled, blockedTerms: terms });
      setSpamTermsText(res.config.blockedTerms.join(', '));
      setBanner({ type: 'ok', text: 'Spam Comment Shield settings saved.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Save failed' });
    }
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-7">
      <div>
        <h1 className="animate-text-reveal font-display text-4xl sm:text-5xl text-[#FAFAFA]">
          Automation <span className="italic text-shimmer">Playbook</span>
        </h1>
        <p className="text-xs text-[#71717A] mt-1">
          Keyword triggers, grounded Apex JEE knowledge, DM Ice Breakers, Persistent Menu, and Spam Shield.
        </p>
      </div>

      {banner && (
        <div
          className={`animate-fade-in rounded-xl border px-4 py-2.5 text-xs font-medium bg-[#141418] ${
            banner.type === 'ok'
              ? 'border-white/15 text-[#FAFAFA]'
              : 'border-[#F0643E]/40 text-[#F0643E]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Row 1: Ice Breakers, Persistent Menu & Spam Shield */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="studio-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#FAFAFA]">DM Ice Breakers (Mobile)</h2>
            <span className="font-mono text-[10px] text-[#71717A]">Max 4</span>
          </div>
          <p className="text-[11px] text-[#A1A1AA]">
            Starter questions shown when a student opens a fresh DM with @apex_jee_academy.
          </p>
          <div className="space-y-2">
            {iceBreakers.map((ib, idx) => (
              <input
                key={idx}
                type="text"
                value={ib.question}
                onChange={(e) => {
                  const val = e.target.value;
                  setIceBreakers((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, question: val } : item))
                  );
                }}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#F0643E] focus:outline-none"
              />
            ))}
          </div>
          <button
            onClick={() => void handleSyncIceBreakers()}
            className="w-full rounded-xl bg-[#18181D] border border-white/15 hover:border-[#F0643E] py-2 text-xs font-semibold text-[#FAFAFA] transition"
          >
            Sync Ice Breakers to IG
          </button>
        </section>

        <section className="studio-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#FAFAFA]">DM Persistent Menu</h2>
            <span className="font-mono text-[10px] text-[#71717A]">In-thread menu</span>
          </div>
          <p className="text-[11px] text-[#A1A1AA]">
            Quick action buttons pinned inside Instagram DM conversations.
          </p>
          <div className="space-y-2">
            {menuItems.map((item, idx) => (
              <input
                key={idx}
                type="text"
                value={item.title}
                onChange={(e) => {
                  const val = e.target.value;
                  setMenuItems((prev) =>
                    prev.map((m, i) => (i === idx ? { ...m, title: val } : m))
                  );
                }}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#F0643E] focus:outline-none"
              />
            ))}
          </div>
          <button
            onClick={() => void handleSyncMenu()}
            className="w-full rounded-xl bg-gradient-to-r from-[#F0643E] to-[#F59E0B] hover:brightness-110 py-2 text-xs font-semibold text-white transition"
          >
            Sync Menu to IG
          </button>
        </section>

        <section className="studio-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#FAFAFA]">AI Spam Comment Shield</h2>
            <button
              onClick={() => setSpamEnabled((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border border-white/15 bg-[#09090B] text-[#FAFAFA]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  spamEnabled ? 'bg-[#F0643E]' : 'bg-[#52525B]'
                }`}
              />
              {spamEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <p className="text-[11px] text-[#A1A1AA]">
            Automatically hides comments matching blocked spam terms on Instagram.
          </p>
          <textarea
            rows={4}
            value={spamTermsText}
            onChange={(e) => setSpamTermsText(e.target.value)}
            placeholder="Comma-separated terms (e.g. crypto, forex, whatsapp me)"
            className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-[#FAFAFA] focus:border-[#F0643E] focus:outline-none"
          />
          <button
            onClick={() => void handleSaveSpam()}
            className="w-full rounded-xl border border-white/15 bg-[#18181D] hover:border-[#F0643E] py-2 text-xs font-semibold text-[#FAFAFA] transition"
          >
            Save Spam Shield
          </button>
        </section>
      </div>

      {/* Row 2: Comment Triggers & Knowledge Base */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Comment → DM Triggers
            </h2>
            <span className="font-mono text-[11px] text-[#71717A]">{rules.length} rules</span>
          </div>

          <div className="space-y-3.5">
            {rules.map((rule) => (
              <div
                key={rule._id}
                className="studio-card studio-card-hover rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#FAFAFA]">{rule.name}</h3>
                  <button
                    onClick={() => void toggleRule(rule)}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold border border-white/15 bg-[#09090B] text-[#FAFAFA] transition hover:border-white/30"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        rule.isActive ? 'bg-[#F0643E]' : 'bg-[#52525B]'
                      }`}
                    />
                    {rule.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {rule.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full bg-[#09090B] border border-white/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#D4D4D8]"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>

                <p className="text-xs text-[#D4D4D8] whitespace-pre-line bg-[#09090B] rounded-xl p-3.5 border border-white/5 leading-relaxed">
                  {rule.privateReplyText}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Grounded Knowledge Base
            </h2>
            <button
              onClick={() => setShowNewKb((v) => !v)}
              className="rounded-full bg-gradient-to-r from-[#F0643E] to-[#F59E0B] hover:brightness-110 px-4 py-1.5 text-xs font-semibold text-white transition active:scale-[0.97]"
            >
              {showNewKb ? 'Cancel' : '+ Add Fact'}
            </button>
          </div>

          {showNewKb && (
            <form
              onSubmit={handleAddKb}
              className="animate-fade-in studio-card rounded-2xl p-5 space-y-3 border-[#F0643E]/40"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={kbCategory}
                  onChange={(e) => setKbCategory(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#F0643E]"
                  required
                />
                <input
                  type="text"
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Title (e.g. Crash Course)"
                  className="col-span-2 rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#F0643E]"
                  required
                />
              </div>
              <textarea
                rows={3}
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                placeholder="Exact timings, fees, duration..."
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#F0643E]"
                required
              />
              <button
                type="submit"
                className="rounded-xl bg-[#F0643E] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
              >
                Save Knowledge Entry
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {entries.map((entry) => (
              <div
                key={entry._id}
                className="studio-card studio-card-hover rounded-2xl p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#F0643E] font-semibold">
                      {entry.category}
                    </span>
                    <h3 className="text-sm font-bold text-[#FAFAFA]">{entry.title}</h3>
                  </div>
                  <button
                    onClick={() => void toggleKb(entry)}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold border border-white/15 bg-[#09090B] text-[#FAFAFA] transition hover:border-white/30"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        entry.isActive ? 'bg-[#F0643E]' : 'bg-[#52525B]'
                      }`}
                    />
                    {entry.isActive ? 'Active' : 'Disabled'}
                  </button>
                </div>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{entry.content}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
