import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { KeywordRuleItem, KnowledgeEntryItem } from '../types';

export function RulesView() {
  const [rules, setRules] = useState<KeywordRuleItem[]>([]);
  const [entries, setEntries] = useState<KnowledgeEntryItem[]>([]);
  const [showNewKb, setShowNewKb] = useState(false);
  const [kbCategory, setKbCategory] = useState('batches');
  const [kbTitle, setKbTitle] = useState('');
  const [kbContent, setKbContent] = useState('');

  async function loadAll() {
    const [rRes, kRes] = await Promise.all([api.getRules(), api.getKnowledge()]);
    setRules(rRes.rules);
    setEntries(kRes.entries);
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

  return (
    <div className="p-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Keyword Rules */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-white">Comment Keyword Rules</h2>
          <p className="text-xs text-slate-400">
            Matches comments on posts & Reels to send 1 public reply + 1 private DM.
          </p>
        </div>

        <div className="space-y-3">
          {rules.map((rule) => (
            <div key={rule._id} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">{rule.name}</h3>
                <button
                  onClick={() => void toggleRule(rule)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                    rule.isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {rule.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rule.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="rounded bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[11px] text-indigo-300"
                  >
                    {kw}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-300 whitespace-pre-line bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
                {rule.privateReplyText}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Knowledge Base */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Apex JEE Knowledge Base</h2>
            <p className="text-xs text-slate-400">
              AI replies are strictly grounded in active entries below.
            </p>
          </div>
          <button
            onClick={() => setShowNewKb((v) => !v)}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition"
          >
            {showNewKb ? 'Cancel' : '+ Add Entry'}
          </button>
        </div>

        {showNewKb && (
          <form
            onSubmit={handleAddKb}
            className="rounded-xl border border-indigo-500/40 bg-slate-900 p-4 space-y-3"
          >
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={kbCategory}
                onChange={(e) => setKbCategory(e.target.value)}
                placeholder="Category"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                required
              />
              <input
                type="text"
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
                placeholder="Title (e.g. Crash Course)"
                className="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                required
              />
            </div>
            <textarea
              rows={3}
              value={kbContent}
              onChange={(e) => setKbContent(e.target.value)}
              placeholder="Exact timings, fees, duration..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              required
            />
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Save Knowledge Entry
            </button>
          </form>
        )}

        <div className="space-y-3">
          {entries.map((entry) => (
            <div key={entry._id} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-indigo-400 font-semibold">
                    {entry.category}
                  </span>
                  <h3 className="text-sm font-semibold text-white">{entry.title}</h3>
                </div>
                <button
                  onClick={() => void toggleKb(entry)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                    entry.isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {entry.isActive ? 'Active' : 'Disabled'}
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{entry.content}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
