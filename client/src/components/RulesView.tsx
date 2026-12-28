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
    <div className="w-full px-5 sm:px-8 py-4 pb-8 space-y-6">
      {banner && (
        <div
          className={`animate-fade-in rounded-xl px-4 py-2.5 text-xs font-semibold shadow-studio ${
            banner.type === 'ok'
              ? 'bg-[#EEF0FB] text-[#5246AD]'
              : 'bg-[#FFF1F4] text-[#E11D48]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Row 1: Ice Breakers, Persistent Menu & Spam Shield */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="studio-card rounded-[20px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#181833]">DM Ice Breakers (Mobile)</h2>
            <span className="text-[11px] font-bold text-[#5246AD]">Max 4</span>
          </div>
          <p className="text-xs text-[#5B5E7D]">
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
                className="w-full rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs font-medium text-[#181833] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
              />
            ))}
          </div>
          <button
            onClick={() => void handleSyncIceBreakers()}
            className="w-full rounded-xl bg-[#EEF0FB] hover:bg-[#5246AD] hover:text-white py-2.5 text-xs font-bold text-[#5246AD] transition"
          >
            Sync Ice Breakers to IG
          </button>
        </section>

        <section className="studio-card rounded-[20px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#181833]">DM Persistent Menu</h2>
            <span className="text-[11px] font-bold text-[#FF6384]">In-thread menu</span>
          </div>
          <p className="text-xs text-[#5B5E7D]">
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
                className="w-full rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs font-medium text-[#181833] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
              />
            ))}
          </div>
          <button
            onClick={() => void handleSyncMenu()}
            className="w-full rounded-xl hero-indigo hover:brightness-110 py-2.5 text-xs font-bold text-white transition"
          >
            Sync Menu to IG
          </button>
        </section>

        <section className="studio-card rounded-[20px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#181833]">Spam Comment Shield</h2>
            <button
              onClick={() => setSpamEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                spamEnabled ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#EEF1F8] text-[#646787]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  spamEnabled ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
                }`}
              />
              {spamEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <p className="text-xs text-[#5B5E7D]">
            Automatically hides comments matching blocked spam terms on Instagram.
          </p>
          <textarea
            rows={4}
            value={spamTermsText}
            onChange={(e) => setSpamTermsText(e.target.value)}
            placeholder="Comma-separated terms (e.g. crypto, forex, whatsapp me)"
            className="w-full rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs font-medium text-[#181833] placeholder-[#7A7D9C] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
          />
          <button
            onClick={() => void handleSaveSpam()}
            className="w-full rounded-xl hero-coral hover:brightness-110 py-2.5 text-xs font-bold text-white transition"
          >
            Save Spam Shield
          </button>
        </section>
      </div>

      {/* Row 2: Comment Triggers & Knowledge Base */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 space-y-3.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-[#181833]">Comment &rarr; DM Triggers</h2>
            <span className="text-xs font-semibold text-[#5246AD]">{rules.length} rules</span>
          </div>

          <div className="space-y-3.5">
            {rules.map((rule) => (
              <div
                key={rule._id}
                className="studio-card studio-card-hover rounded-[20px] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#181833]">{rule.name}</h3>
                  <button
                    onClick={() => void toggleRule(rule)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-bold transition ${
                      rule.isActive
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#EEF1F8] text-[#646787]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        rule.isActive ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
                      }`}
                    />
                    {rule.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {rule.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-lg bg-[#EEF0FB] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#5246AD]"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>

                <p className="text-xs text-[#363858] whitespace-pre-line bg-[#F6F7FC] rounded-xl p-3.5 leading-relaxed">
                  {rule.privateReplyText}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 space-y-3.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-bold text-[#181833]">Grounded Knowledge Base</h2>
            <button
              onClick={() => setShowNewKb((v) => !v)}
              className="rounded-xl hero-indigo hover:brightness-110 px-4 py-1.5 text-xs font-semibold text-white transition"
            >
              {showNewKb ? 'Cancel' : '+ Add Fact'}
            </button>
          </div>

          {showNewKb && (
            <form
              onSubmit={handleAddKb}
              className="animate-fade-in studio-card rounded-[20px] p-5 space-y-3"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={kbCategory}
                  onChange={(e) => setKbCategory(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs font-medium text-[#181833] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                  required
                />
                <input
                  type="text"
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Title (e.g. Crash Course)"
                  className="col-span-2 rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs font-medium text-[#181833] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                  required
                />
              </div>
              <textarea
                rows={3}
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                placeholder="Exact timings, fees, duration..."
                className="w-full rounded-xl bg-[#F4F6FB] px-3 py-2 text-xs font-medium text-[#181833] focus:outline-none focus:ring-2 focus:ring-[#5246AD]/30"
                required
              />
              <button
                type="submit"
                className="rounded-xl hero-indigo px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
              >
                Save Knowledge Entry
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {entries.map((entry) => (
              <div
                key={entry._id}
                className="studio-card studio-card-hover rounded-[20px] p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF6384]">
                      {entry.category}
                    </span>
                    <h3 className="text-sm font-bold text-[#181833]">{entry.title}</h3>
                  </div>
                  <button
                    onClick={() => void toggleKb(entry)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      entry.isActive
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#EEF1F8] text-[#646787]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        entry.isActive ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
                      }`}
                    />
                    {entry.isActive ? 'Active' : 'Disabled'}
                  </button>
                </div>
                <p className="text-xs text-[#4A4C6E] leading-relaxed">{entry.content}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
