import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Check, Download, Loader2, Search } from "lucide-react";

type ModrinthHit = {
  slug: string;
  title: string;
  author: string;
  description: string;
  icon_url: string | null;
  downloads: number;
};

const CATEGORIES = [
  { id: "all", label: "All Mods" },
  { id: "optimization", label: "Optimization" },
  { id: "utility", label: "Utility" },
  { id: "adventure", label: "Adventure" },
];

function formatDownloads(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export function ModrinthBrowser({ version, loader = "fabric" }: { version: string; loader?: string }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [hits, setHits] = useState<ModrinthHit[]>([]);
  const [installed, setInstalled] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    invoke<string[]>("list_installed_mods", { version })
      .then((list) => setInstalled(new Set(list)))
      .catch(() => {});
  }, [version]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const timer = setTimeout(() => {
      invoke<ModrinthHit[]>("search_modrinth", { query, mcVersion: version, category, loader })
        .then((res) => { if (!cancelled) setHits(res); })
        .catch((err) => { if (!cancelled) setError(String(err)); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, version, category, loader]);

  async function toggleInstall(slug: string) {
    if (busy[slug]) return;
    setBusy((b) => ({ ...b, [slug]: true }));
    try {
      if (installed.has(slug)) {
        await invoke("remove_modrinth_mod", { slug, version });
        setInstalled((prev) => { const n = new Set(prev); n.delete(slug); return n; });
      } else {
        await invoke("install_modrinth_mod", { slug, version });
        setInstalled((prev) => new Set(prev).add(slug));
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy((b) => ({ ...b, [slug]: false }));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search Modrinth (${loader.toUpperCase()} ${version})...`}
            className="w-full bg-[#0E0F12] border border-white/[0.08] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[var(--t-main)]"
          />
        </div>
        <div className="flex items-center gap-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                category === c.id
                  ? "bg-white text-zinc-950 border-white"
                  : "bg-[#0E0F12] border-white/[0.08] text-slate-400 hover:text-white"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">{error}</div>}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--t-main)]" /> Searching Modrinth...
        </div>
      ) : (
        <div className="space-y-2">
          {hits.map((m) => {
            const isInstalled = installed.has(m.slug);
            const isBusy = busy[m.slug];
            return (
              <div
                key={m.slug}
                className="p-3 rounded-xl bg-[#181A20] border border-white/[0.08] hover:border-white/20 flex items-center justify-between gap-3 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {m.icon_url ? (
                    <img src={m.icon_url} alt="" className="w-10 h-10 rounded-lg bg-black/40 object-cover shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-white/[0.06] flex items-center justify-center text-xs font-black text-slate-400 shrink-0">
                      {m.title.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-bold text-sm text-white truncate">{m.title}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">by {m.author}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{m.description}</p>
                    <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-500 font-semibold">
                      <span className="flex items-center gap-1"><Download className="w-3 h-3" /> {formatDownloads(m.downloads)}</span>
                      <span className="px-1.5 py-0.2 rounded bg-white/[0.05] text-slate-400 uppercase">{loader} {version}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => toggleInstall(m.slug)}
                  disabled={isBusy}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1.5 transition active:scale-95 ${
                    isInstalled
                      ? "bg-white/[0.08] hover:bg-rose-500/20 text-slate-200 hover:text-rose-300 border border-white/10"
                      : "bg-[var(--t-main)] hover:brightness-110 text-white shadow-[0_0_16px_rgba(var(--t-rgb),0.4)]"
                  }`}
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isInstalled ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> INSTALLED
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" /> INSTALL
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
