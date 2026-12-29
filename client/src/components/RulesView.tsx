import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type {
  IceBreakerItem,
  KeywordRuleItem,
  KnowledgeEntryItem,
  PersistentMenuItem,
} from '../types';

type FlowStage = 'triggers' | 'spam' | 'menu' | 'knowledge';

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
  const [stage, setStage] = useState<FlowStage>('triggers');
  const [rules, setRules] = useState<KeywordRuleItem[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [simComment, setSimComment] = useState('DETAILS');

  const [entries, setEntries] = useState<KnowledgeEntryItem[]>([]);
  const [expandedKbId, setExpandedKbId] = useState<string | null>(null);
  const [kbFilter, setKbFilter] = useState<string>('all');
  const [showNewKb, setShowNewKb] = useState(false);
  const [kbCategory, setKbCategory] = useState('batches');
  const [kbTitle, setKbTitle] = useState('');
  const [kbContent, setKbContent] = useState('');

  const [iceBreakers, setIceBreakers] = useState<IceBreakerItem[]>(DEFAULT_ICE_BREAKERS);
  const [menuItems, setMenuItems] = useState<PersistentMenuItem[]>(DEFAULT_MENU);
  const [previewTapped, setPreviewTapped] = useState<string | null>(null);

  const [spamEnabled, setSpamEnabled] = useState(true);
  const [spamTerms, setSpamTerms] = useState<string[]>([]);
  const [newSpamTerm, setNewSpamTerm] = useState('');
  const [spamTestInput, setSpamTestInput] = useState('Check out free crypto followers!');

  const [followGateEnabled, setFollowGateEnabled] = useState(true);
  const [followGateMessage, setFollowGateMessage] = useState(
    "Hey! 👋 Thanks for reaching out to @apex_jee_academy. Please follow our Instagram page first to unlock batch fees, timings & AI counseling — then tap \"I've Followed ✓\" or message us again here!"
  );
  const [simIsFollower, setSimIsFollower] = useState(false);

  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadAll() {
    const [rRes, kRes, spamRes, fgRes] = await Promise.all([
      api.getRules(),
      api.getKnowledge(),
      api.getSpamShield(),
      api.getFollowGate(),
    ]);
    setRules(rRes.rules);
    if (rRes.rules.length > 0 && !selectedRuleId) {
      setSelectedRuleId(rRes.rules[0]._id);
    }
    setEntries(kRes.entries);
    if (kRes.entries.length > 0 && !expandedKbId) {
      setExpandedKbId(kRes.entries[0]._id);
    }
    setSpamEnabled(spamRes.config.enabled);
    setSpamTerms(spamRes.config.blockedTerms);
    setFollowGateEnabled(fgRes.config.enabled);
    setFollowGateMessage(fgRes.config.message);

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
    setExpandedKbId(res.entry._id);
    setKbTitle('');
    setKbContent('');
    setShowNewKb(false);
    setBanner({ type: 'ok', text: `Added knowledge fact "${res.entry.title}".` });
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

  async function handleSaveFollowGate(nextEnabled = followGateEnabled, nextMsg = followGateMessage) {
    setBanner(null);
    try {
      const res = await api.saveFollowGate({ enabled: nextEnabled, message: nextMsg });
      setFollowGateEnabled(res.config.enabled);
      setFollowGateMessage(res.config.message);
      setBanner({ type: 'ok', text: 'Follow Gate settings saved.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Save failed' });
    }
  }

  async function handleSaveSpam(nextTerms = spamTerms, nextEnabled = spamEnabled) {
    setBanner(null);
    try {
      const res = await api.saveSpamShield({ enabled: nextEnabled, blockedTerms: nextTerms });
      setSpamTerms(res.config.blockedTerms);
      setSpamEnabled(res.config.enabled);
      setBanner({ type: 'ok', text: 'Spam Comment Shield saved.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Save failed' });
    }
  }

  function addSpamTerm() {
    const clean = newSpamTerm.trim().toLowerCase();
    if (!clean || spamTerms.includes(clean)) return;
    const next = [...spamTerms, clean];
    setSpamTerms(next);
    setNewSpamTerm('');
    void handleSaveSpam(next, spamEnabled);
  }

  function removeSpamTerm(term: string) {
    const next = spamTerms.filter((t) => t !== term);
    setSpamTerms(next);
    void handleSaveSpam(next, spamEnabled);
  }

  // Live Comment Simulator Match
  const matchedSimRule = useMemo(() => {
    const lower = simComment.trim().toLowerCase();
    if (!lower) return null;
    return (
      rules.find((r) => {
        if (!r.isActive) return false;
        return r.keywords.some((kw) => {
          const k = kw.toLowerCase();
          return r.matchType === 'exact' ? lower === k : lower.includes(k);
        });
      }) ?? null
    );
  }, [rules, simComment]);

  const spamTestHit = useMemo(() => {
    if (!spamEnabled) return null;
    const lower = spamTestInput.toLowerCase();
    return spamTerms.find((t) => lower.includes(t.toLowerCase())) ?? null;
  }, [spamEnabled, spamTerms, spamTestInput]);

  const kbCategories = useMemo(
    () => ['all', ...Array.from(new Set(entries.map((e) => e.category)))],
    [entries]
  );

  const visibleEntries = useMemo(
    () => (kbFilter === 'all' ? entries : entries.filter((e) => e.category === kbFilter)),
    [entries, kbFilter]
  );

  const selectedRule = rules.find((r) => r._id === selectedRuleId) ?? rules[0] ?? null;

  const flowNodes: Array<{
    id: FlowStage;
    step: string;
    title: string;
    sub: string;
    badge: string;
  }> = [
    {
      id: 'triggers',
      step: '01',
      title: 'Comment Triggers',
      sub: 'Keyword match -> Public + Private DM',
      badge: `${rules.filter((r) => r.isActive).length} active`,
    },
    {
      id: 'spam',
      step: '02',
      title: 'Spam Shield',
      sub: 'Auto-hide unwanted promo comments',
      badge: spamEnabled ? `${spamTerms.length} terms` : 'Off',
    },
    {
      id: 'menu',
      step: '03',
      title: 'Follow Gate & DM Menu',
      sub: 'Follow check, Ice Breakers & Menu',
      badge: followGateEnabled ? 'Follow Gate ON' : `${iceBreakers.length} starters`,
    },
    {
      id: 'knowledge',
      step: '04',
      title: 'AI Knowledge Base',
      sub: 'Grounded institute facts & fees',
      badge: `${entries.filter((e) => e.isActive).length} facts`,
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Interactive <span className="ig-text-gradient">Automation Flow Builder</span>
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Click any stage in the pipeline below to configure, preview, and test how comments &amp; DMs flow.
          </p>
        </div>
      </div>

      {/* Interactive 4-Step Pipeline Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {flowNodes.map((node, idx) => {
          const active = stage === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setStage(node.id)}
              className={`relative text-left rounded-2xl p-4 transition-all ${
                active
                  ? 'ig-gradient text-white'
                  : 'studio-card studio-card-hover text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`font-mono text-[11px] font-bold ${
                    active ? 'text-white/80' : 'text-[#833AB4]'
                  }`}
                >
                  STEP {node.step}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-pink-50 text-[#E1306C]'
                  }`}
                >
                  {node.badge}
                </span>
              </div>
              <p className="mt-2 text-sm font-extrabold">{node.title}</p>
              <p className={`mt-0.5 text-xs ${active ? 'text-white/85' : 'text-slate-500'}`}>
                {node.sub}
              </p>
              {idx < flowNodes.length - 1 && (
                <span className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-6 w-6 rounded-full bg-white text-[#E1306C] shadow-md items-center justify-center text-xs font-extrabold">
                  &rarr;
                </span>
              )}
            </button>
          );
        })}
      </div>

      {banner && (
        <div
          className={`animate-fade-in rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm ${
            banner.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* STAGE 1: Interactive Comment Triggers + Live Simulator */}
      {stage === 'triggers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-up">
          <section className="lg:col-span-5 studio-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Keyword Rules ({rules.length})
              </h2>
              <span className="text-[11px] font-semibold text-[#833AB4]">Click a rule to inspect</span>
            </div>

            <div className="space-y-2.5">
              {rules.map((rule) => {
                const selected = selectedRule?._id === rule._id;
                return (
                  <div
                    key={rule._id}
                    onClick={() => setSelectedRuleId(rule._id)}
                    className={`cursor-pointer rounded-xl p-4 transition border ${
                      selected
                        ? 'bg-pink-50/60 border-[#E1306C]/40'
                        : 'bg-slate-50/70 border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{rule.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleRule(rule);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          rule.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            rule.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {rule.isActive ? 'Active' : 'Paused'}
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rule.keywords.map((kw) => (
                        <span
                          key={kw}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRuleId(rule._id);
                            setSimComment(kw);
                          }}
                          className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#833AB4] hover:border-[#E1306C]"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Live Flow Execution Simulator */}
          <section className="lg:col-span-7 studio-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Interactive Comment &rarr; DM Simulator
                </h2>
                <p className="text-xs text-slate-500">
                  Type any test comment (or click a #keyword on the left) to preview the live reply path.
                </p>
              </div>
              <input
                type="text"
                value={simComment}
                onChange={(e) => setSimComment(e.target.value)}
                placeholder="Type a comment..."
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-900 focus:border-[#E1306C] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-3">
              {/* Step A */}
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    1 · Incoming Comment
                  </span>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">“{simComment || '...'}”</p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    matchedSimRule
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {matchedSimRule ? `Matched: ${matchedSimRule.name}` : 'No Rule Match'}
                </span>
              </div>

              <div className="flex justify-center text-slate-300 font-bold text-sm">&darr;</div>

              {/* Step B */}
              <div className="rounded-xl bg-purple-50/70 border border-purple-100 p-4">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#833AB4]">
                  2 · Public Comment Reply (Randomized Template)
                </span>
                <p className="text-xs font-medium text-slate-800 mt-1">
                  {matchedSimRule
                    ? matchedSimRule.publicReplyTemplates[0] ?? 'Sent details to your DM!'
                    : selectedRule?.publicReplyTemplates[0] ?? 'Select or match a rule above.'}
                </p>
              </div>

              <div className="flex justify-center text-slate-300 font-bold text-sm">&darr;</div>

              {/* Step C */}
              <div className="rounded-xl ig-gradient p-4 text-white">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/80">
                  3 · Automated Private Reply DM (1 per comment within 7d)
                </span>
                <p className="text-xs font-medium mt-1 whitespace-pre-line leading-relaxed">
                  {matchedSimRule
                    ? matchedSimRule.privateReplyText
                    : selectedRule?.privateReplyText ?? 'Private DM template preview appears here.'}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* STAGE 2: Interactive Spam Shield Flow */}
      {stage === 'spam' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-fade-up">
          <section className="lg:col-span-7 studio-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">Spam Comment Shield</h2>
                <p className="text-xs text-slate-500">
                  Matched comments are hidden immediately on Instagram before triggers run.
                </p>
              </div>
              <button
                onClick={() => void handleSaveSpam(spamTerms, !spamEnabled)}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  spamEnabled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {spamEnabled ? 'Shield Enabled' : 'Shield Disabled'}
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSpamTerm}
                onChange={(e) => setNewSpamTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSpamTerm();
                  }
                }}
                placeholder="Add blocked spam keyword (e.g. crypto, loan)..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#E1306C] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={addSpamTerm}
                className="rounded-xl ig-gradient px-4 py-2 text-xs font-bold text-white"
              >
                + Block Term
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {spamTerms.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-700"
                >
                  {term}
                  <button
                    type="button"
                    onClick={() => removeSpamTerm(term)}
                    className="hover:text-rose-950 font-extrabold"
                    title="Remove term"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 studio-card rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">Live Filter Check</h3>
            <input
              type="text"
              value={spamTestInput}
              onChange={(e) => setSpamTestInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#E1306C] focus:bg-white focus:outline-none"
            />
            <div
              className={`rounded-xl p-4 text-xs font-semibold ${
                spamTestHit
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {spamTestHit
                ? `BLOCKED & AUTO-HIDDEN on Instagram (matched "${spamTestHit}"). No DM or public reply will be sent.`
                : 'CLEAN COMMENT — Passes Spam Shield and proceeds to Keyword Triggers.'}
            </div>
          </section>
        </div>
      )}

      {/* STAGE 3: Follow Gate, DM Starters & Menu + Live IG Phone Mockup */}
      {stage === 'menu' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-up">
          <div className="lg:col-span-7 space-y-5">
            {/* Follow Gate Editor */}
            <section className="studio-card rounded-2xl p-5 space-y-3 border-l-4 border-[#E1306C]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Follow Gate (Ask to Follow First)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Uses Meta&apos;s <code className="font-mono text-[#833AB4]">is_user_follow_business</code> check on DMs before unlocking AI replies.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !followGateEnabled;
                    setFollowGateEnabled(next);
                    void handleSaveFollowGate(next, followGateMessage);
                  }}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                    followGateEnabled
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {followGateEnabled ? 'Follow Gate Enabled' : 'Follow Gate Off'}
                </button>
              </div>
              <textarea
                rows={3}
                value={followGateMessage}
                onChange={(e) => setFollowGateMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#E1306C] focus:bg-white focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleSaveFollowGate()}
                  className="rounded-xl ig-gradient px-4 py-2 text-xs font-bold text-white hover:brightness-110 transition"
                >
                  Save Follow Gate Message
                </button>
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <section className="studio-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">DM Ice Breakers</h2>
                  <span className="text-[11px] font-bold text-[#833AB4]">Max 4</span>
                </div>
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#E1306C] focus:bg-white focus:outline-none"
                    />
                  ))}
                </div>
                <button
                  onClick={() => void handleSyncIceBreakers()}
                  className="w-full rounded-xl bg-purple-50 text-[#833AB4] hover:bg-[#833AB4] hover:text-white py-2.5 text-xs font-bold transition"
                >
                  Sync Ice Breakers to IG
                </button>
              </section>

              <section className="studio-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">Persistent Menu</h2>
                  <span className="text-[11px] font-bold text-[#E1306C]">In-thread</span>
                </div>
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#E1306C] focus:bg-white focus:outline-none"
                    />
                  ))}
                </div>
                <button
                  onClick={() => void handleSyncMenu()}
                  className="w-full rounded-xl ig-gradient hover:brightness-110 py-2.5 text-xs font-bold text-white transition"
                >
                  Sync Menu to IG
                </button>
              </section>
            </div>
          </div>

          {/* Live Interactive IG DM Preview */}
          <aside className="lg:col-span-5 studio-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800">
                Interactive Instagram DM Preview
              </span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setSimIsFollower(false)}
                  className={`rounded-md px-2 py-1 transition ${
                    !simIsFollower ? 'bg-white text-[#E1306C] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Not Following
                </button>
                <button
                  type="button"
                  onClick={() => setSimIsFollower(true)}
                  className={`rounded-md px-2 py-1 transition ${
                    simIsFollower ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Following ✓
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
              <div className="bg-white px-4 py-3 border-b border-slate-100 flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full ig-gradient-diag p-[2px]">
                  <div className="h-full w-full rounded-full bg-white flex items-center justify-center text-xs font-extrabold text-[#833AB4]">
                    A
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">apex_jee_academy</p>
                  <p className="text-[10px] text-emerald-600 font-semibold">Automated AI Counselor</p>
                </div>
              </div>

              <div className="p-4 space-y-3 min-h-[240px] flex flex-col justify-between">
                <div className="space-y-2">
                  {previewTapped ? (
                    <>
                      <div className="ml-auto max-w-[82%] rounded-2xl ig-gradient px-3.5 py-2 text-xs font-medium text-white">
                        {previewTapped}
                      </div>
                      {followGateEnabled && !simIsFollower ? (
                        <div className="space-y-2">
                          <div className="max-w-[88%] rounded-2xl bg-white border border-pink-200 px-3.5 py-2 text-xs text-slate-800">
                            {followGateMessage}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSimIsFollower(true)}
                            className="rounded-full bg-pink-50 border border-[#E1306C]/30 px-3 py-1 text-[11px] font-bold text-[#E1306C] hover:bg-[#E1306C] hover:text-white transition"
                          >
                            I&apos;ve Followed ✓
                          </button>
                        </div>
                      ) : (
                        <div className="max-w-[85%] rounded-2xl bg-white border border-slate-200 px-3.5 py-2 text-xs text-slate-800">
                          Thanks! Verified follower — Apex AI shares instant batch fees, timings &amp;
                          answers directly from our Knowledge Base!
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Tap an Ice Breaker starter:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {iceBreakers.map((ib, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPreviewTapped(ib.question)}
                            className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-left text-[11px] font-semibold text-slate-800 hover:border-[#E1306C] hover:text-[#E1306C] transition"
                          >
                            {ib.question}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200/70">
                  <div className="flex flex-wrap gap-1.5">
                    {menuItems.map((m, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPreviewTapped(m.title)}
                        className="rounded-full bg-purple-50 px-2.5 py-1 text-[10px] font-bold text-[#833AB4] hover:bg-[#833AB4] hover:text-white transition"
                      >
                        {m.title}
                      </button>
                    ))}
                    {previewTapped && (
                      <button
                        type="button"
                        onClick={() => setPreviewTapped(null)}
                        className="ml-auto text-[10px] font-bold text-slate-500 hover:text-slate-800"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* STAGE 4: Collapsible Knowledge Base Accordion */}
      {stage === 'knowledge' && (
        <div className="space-y-4 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {kbCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setKbFilter(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                    kbFilter === cat
                      ? 'ig-gradient text-white'
                      : 'bg-white text-slate-600 studio-card hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowNewKb((v) => !v)}
              className="rounded-xl ig-gradient px-4 py-2 text-xs font-bold text-white hover:brightness-110 transition"
            >
              {showNewKb ? 'Cancel' : '+ Add Knowledge Fact'}
            </button>
          </div>

          {showNewKb && (
            <form
              onSubmit={handleAddKb}
              className="animate-fade-in studio-card rounded-2xl p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={kbCategory}
                  onChange={(e) => setKbCategory(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#E1306C] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Title (e.g. Crash Course)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#E1306C] focus:outline-none"
                  required
                />
              </div>
              <textarea
                rows={3}
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                placeholder="Exact timings, fees, duration..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#E1306C] focus:outline-none"
                required
              />
              <button
                type="submit"
                className="rounded-xl ig-gradient px-4 py-2 text-xs font-bold text-white"
              >
                Save Knowledge Entry
              </button>
            </form>
          )}

          <div className="studio-card rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {visibleEntries.map((entry) => {
              const isOpen = expandedKbId === entry._id;
              return (
                <div key={entry._id} className="p-4 sm:px-5 hover:bg-slate-50/70 transition">
                  <div
                    onClick={() => setExpandedKbId(isOpen ? null : entry._id)}
                    className="cursor-pointer flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="rounded-lg bg-pink-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#E1306C]">
                        {entry.category}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 truncate">{entry.title}</h3>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleKb(entry);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          entry.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            entry.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {entry.isActive ? 'Active' : 'Disabled'}
                      </button>
                      <span className="text-xs font-bold text-[#833AB4]">
                        {isOpen ? 'Hide' : 'View'}
                      </span>
                    </div>
                  </div>

                  {isOpen && (
                    <p className="mt-3 rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 text-xs text-slate-700 leading-relaxed animate-fade-in">
                      {entry.content}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
