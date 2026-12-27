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
      // Keep editable defaults if Meta profile is empty or unreachable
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
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-4xl text-[#141413]">Automation Playbook</h1>
        <p className="text-xs text-[#6B6960] mt-1">
          Keyword triggers, grounded Apex JEE knowledge, DM Ice Breakers, Persistent Menu, and Spam Shield.
        </p>
      </div>

      {banner && (
        <div
          className={`animate-fade-in rounded-xl border px-4 py-2.5 text-xs font-medium ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Row 1: Ice Breakers, Persistent Menu & Spam Shield */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ice Breakers */}
        <section className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141413]">DM Ice Breakers (Mobile)</h2>
            <span className="font-mono text-[10px] text-[#7A786F]">Max 4</span>
          </div>
          <p className="text-[11px] text-[#6B6960]">
            Shown when a new student opens a DM chat with @apex_jee_academy.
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
                className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            ))}
          </div>
          <button
            onClick={() => void handleSyncIceBreakers()}
            className="w-full rounded-xl bg-[#141413] hover:bg-[#2A2A27] py-2 text-xs font-semibold text-white transition"
          >
            Sync Ice Breakers to IG
          </button>
        </section>

        {/* Persistent Menu */}
        <section className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141413]">DM Persistent Menu</h2>
            <span className="font-mono text-[10px] text-[#7A786F]">In-thread menu</span>
          </div>
          <p className="text-[11px] text-[#6B6960]">
            Quick menu buttons pinned inside Instagram DM conversations.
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
                className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            ))}
          </div>
          <button
            onClick={() => void handleSyncMenu()}
            className="w-full rounded-xl bg-[#E8502C] hover:bg-[#D14320] py-2 text-xs font-semibold text-white transition"
          >
            Sync Menu to IG
          </button>
        </section>

        {/* Spam Comment Shield */}
        <section className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141413]">AI Spam Comment Shield</h2>
            <button
              onClick={() => setSpamEnabled((v) => !v)}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                spamEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-[#F6F5F0] text-[#7A786F] border-[#E2E0D8]'
              }`}
            >
              {spamEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <p className="text-[11px] text-[#6B6960]">
            Automatically hides comments matching blocked spam terms on Instagram.
          </p>
          <textarea
            rows={4}
            value={spamTermsText}
            onChange={(e) => setSpamTermsText(e.target.value)}
            placeholder="Comma-separated terms (e.g. crypto, forex, whatsapp me)"
            className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
          />
          <button
            onClick={() => void handleSaveSpam()}
            className="w-full rounded-xl border border-[#141413] bg-white hover:bg-[#141413] hover:text-white py-2 text-xs font-semibold text-[#141413] transition"
          >
            Save Spam Shield
          </button>
        </section>
      </div>

      {/* Row 2: Comment Triggers & Knowledge Base */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
        {/* Comment Keyword Rules */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7A786F]">
              Comment → DM Triggers
            </h2>
            <span className="font-mono text-[11px] text-[#7A786F]">{rules.length} rules</span>
          </div>

          <div className="space-y-3.5">
            {rules.map((rule) => (
              <div
                key={rule._id}
                className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-3 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#141413]">{rule.name}</h3>
                  <button
                    onClick={() => void toggleRule(rule)}
                    className={`rounded-full px-3 py-0.5 text-[11px] font-semibold border transition ${
                      rule.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-[#F6F5F0] text-[#7A786F] border-[#E2E0D8]'
                    }`}
                  >
                    {rule.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {rule.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full bg-[#FFF0EC] border border-[#FCD5B5] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#E8502C]"
                    >
                      {kw}
                    </span>
                  ))}
                </div>

                <p className="text-xs text-[#3F3E38] whitespace-pre-line bg-[#FAF9F5] rounded-xl p-3.5 border border-[#EEEDE7] leading-relaxed">
                  {rule.privateReplyText}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Knowledge Base */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7A786F]">
              Grounded Knowledge Base
            </h2>
            <button
              onClick={() => setShowNewKb((v) => !v)}
              className="rounded-full bg-[#141413] hover:bg-[#2A2A27] px-3.5 py-1.5 text-xs font-semibold text-white transition active:scale-[0.97]"
            >
              {showNewKb ? 'Cancel' : '+ Add Fact'}
            </button>
          </div>

          {showNewKb && (
            <form
              onSubmit={handleAddKb}
              className="animate-fade-in rounded-2xl border border-[#141413] bg-white p-5 shadow-studio space-y-3"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={kbCategory}
                  onChange={(e) => setKbCategory(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  required
                />
                <input
                  type="text"
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Title (e.g. Crash Course)"
                  className="col-span-2 rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  required
                />
              </div>
              <textarea
                rows={3}
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                placeholder="Exact timings, fees, duration..."
                className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                required
              />
              <button
                type="submit"
                className="rounded-xl bg-[#E8502C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D14320] transition"
              >
                Save Knowledge Entry
              </button>
            </form>
          )}

          <div className="space-y-3.5">
            {entries.map((entry) => (
              <div
                key={entry._id}
                className="rounded-2xl border border-[#E6E4DC] bg-white p-5 shadow-studio space-y-2 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#E8502C] font-semibold">
                      {entry.category}
                    </span>
                    <h3 className="text-sm font-bold text-[#141413]">{entry.title}</h3>
                  </div>
                  <button
                    onClick={() => void toggleKb(entry)}
                    className={`rounded-full px-3 py-0.5 text-[11px] font-semibold border transition ${
                      entry.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-[#F6F5F0] text-[#7A786F] border-[#E2E0D8]'
                    }`}
                  >
                    {entry.isActive ? 'Active' : 'Disabled'}
                  </button>
                </div>
                <p className="text-xs text-[#3F3E38] leading-relaxed">{entry.content}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
