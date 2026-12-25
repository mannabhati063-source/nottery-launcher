import { HeroCanvas } from "./HeroCanvas";
import { useEffect, useRef, useState } from "react";
import { ModrinthBrowser } from "./ModrinthBrowser";
import { invoke } from "@tauri-apps/api/core";
import { Play, Plus, X, FolderOpen, Flame, Cpu, Globe, Sparkles, MemoryStick, FileText, Terminal, ChevronDown } from "lucide-react";
import { Account, COMPANION_MODS, Tab, VERSIONS } from "../data/launcherData";
import { LOADERS, LoaderType } from "../data/launcherData";

type Props = {
  tab: Tab; selectedVersion: string; setSelectedVersion: (v: string) => void; loader: LoaderType; setLoader: (l: LoaderType) => void;
  searchQuery: string; setSearchQuery: (q: string) => void;
  serverIp: string; setServerIp: (ip: string) => void;
  ramGb: number; setRamGb: (r: number) => void;
  account: Account | null; awaitingCode: boolean;
  authCodeInput: string; setAuthCodeInput: (c: string) => void;
  signingIn: boolean; onFinishLogin: () => void;
  enabledMods: Record<string, boolean>; setEnabledMods: (m: Record<string, boolean>) => void;
  cosmetics: { halo: boolean; cape: boolean; wings: boolean };
  onToggleCosmetic: (k: "halo" | "cape" | "wings") => void;
  friends: string[]; friendInput: string; setFriendInput: (f: string) => void;
  onAddFriend: () => void; onRemoveFriend: (f: string) => void;
  status: string; onLaunch: (v: string, overrideIp?: string) => void;
  ramMax: number; loginUrl: string; running: boolean; launching?: boolean;
  progress: { stage: string; percent: number } | null;
};

export function CenterWorkspace(p: Props) {
  const [modsView, setModsView] = useState<"CURATED" | "BROWSE">("BROWSE");
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);
  const list = VERSIONS.filter((v) => v.label.toLowerCase().includes(p.searchQuery.toLowerCase()) || v.sub.toLowerCase().includes(p.searchQuery.toLowerCase()));
  return (
    <main className="flex-1 flex flex-col min-w-0 bg-transparent">
      <div className="px-5 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-300">
          <span>Nottery Client</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400 font-semibold">{p.loader.toUpperCase()} {p.selectedVersion}</span>
        </div>
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#4ADE80]">
          <span className="w-2 h-2 rounded-full bg-[#4ADE80] shadow-[0_0_8px_#4ADE80]" />
          <span>Ready to Play</span>
        </div>
      </div>

      {p.awaitingCode && !p.account && p.loginUrl && (
        <div className="mx-5 mt-2 flex items-center gap-2 text-[10px] text-slate-400">
          <span className="truncate flex-1 select-text cursor-text">{p.loginUrl}</span>
          <button onClick={() => navigator.clipboard.writeText(p.loginUrl)} className="shrink-0 px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white font-bold">COPY LINK</button>
        </div>
      )}
      {p.awaitingCode && !p.account && (
        <div className="mx-5 mt-2 p-3 rounded-xl bg-[#0E0F12] border border-[var(--t-main)]/50 flex items-center gap-2">
          <input value={p.authCodeInput} onChange={(e) => p.setAuthCodeInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && p.onFinishLogin()} placeholder="Paste Microsoft redirect URL..." className="flex-1 bg-black/50 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none" />
          <button onClick={p.onFinishLogin} disabled={p.signingIn} className="px-4 py-1.5 rounded-lg bg-[var(--t-main)] text-xs font-black text-white">{p.signingIn ? "VERIFYING..." : "CONFIRM"}</button>
        </div>
      )}

      <div className="flex-1 p-5 overflow-y-auto">
        {p.tab === "PLAY" && (() => {
          const activeVer = list.find((v) => v.id === p.selectedVersion) ?? { id: p.selectedVersion, label: `Minecraft ${p.selectedVersion}`, sub: "Custom Version", tag: "CUSTOM", gradient: VERSIONS[0].gradient, desc: "" };
          return (
            <div key={p.tab} className="h-full flex flex-col justify-between gap-3.5 animate-tab-in">
              {/* Lunar-Style Centered Hero Stage */}
              <div className="relative flex-1 min-h-[215px] rounded-2xl overflow-hidden border border-white/15 bg-[#0E0F12] shadow-[0_20px_50px_rgba(0,0,0,0.75)] flex flex-col items-center justify-center text-center p-5">
                <HeroCanvas />
                
                {/* Top Status Badges */}
                <div className="absolute top-3.5 left-4 right-4 z-10 flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-black tracking-wider text-white">
                    {activeVer.tag} · {p.loader.toUpperCase()}
                  </span>
                  {p.serverIp && (
                    <span className="px-2.5 py-1 rounded-md bg-[#18D860]/15 backdrop-blur-md border border-[#18D860]/35 text-[10px] font-mono font-bold text-[#4ADE80]">
                      Quick Join: {p.serverIp}
                    </span>
                  )}
                </div>

                {/* Centered Brand + Lunar Launch Pill + Attached Version/Loader Selector */}
                <div className="relative z-10 flex flex-col items-center max-w-lg">
                  <div className="flex items-center gap-2 mb-1.5 animate-float">
                    <img src="/icon.png" alt="" style={{ imageRendering: "pixelated" }} className="w-6 h-6" />
                    <span className="text-xs font-black tracking-[0.28em] text-white/90 uppercase">Nottery Client</span>
                  </div>

                  {/* Unified Lunar Launch Button + Side Chevron Popover */}
                  <div ref={pickerRef} className="relative mt-2 flex items-stretch">
                    <div className="flex items-stretch rounded-2xl animate-launch-glow overflow-hidden border border-white/25">
                      <button
                        onClick={() => p.onLaunch(activeVer.id)}
                        disabled={p.launching}
                        className="group relative overflow-hidden px-9 py-4 bg-gradient-to-b from-[#2EEB75] via-[#18D860] to-[#11A347] text-zinc-950 font-black text-base tracking-wider hover:brightness-110 active:scale-[0.99] disabled:opacity-50 flex items-center gap-3 transition-all cursor-pointer"
                      >
                        <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/40 animate-shimmer" />
                        <Play className="w-5 h-5 fill-zinc-950 transition-transform group-hover:scale-110" />
                        <div className="text-left leading-tight">
                          <div>{p.launching ? "LAUNCHING..." : `LAUNCH ${activeVer.id}`}</div>
                          <div className="text-[10px] font-extrabold opacity-75 uppercase">{p.loader} EDITION</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPickerOpen((o) => !o)}
                        title="Select Version, Loader & Quick Bundle"
                        className="px-3.5 bg-[#11A347] hover:bg-[#0E8F3D] border-l border-zinc-950/20 text-zinc-950 flex items-center justify-center transition cursor-pointer"
                      >
                        <ChevronDown className={`w-5 h-5 transition-transform ${pickerOpen ? "rotate-180" : ""}`} strokeWidth={2.75} />
                      </button>
                    </div>

                    {/* 3-Column Lunar Popover: Version + Loader + Quick Bundle */}
                    {pickerOpen && (
                      <div className="animate-pop-in absolute left-full ml-3 top-1/2 -translate-y-1/2 z-50 w-[410px] rounded-2xl bg-[#12141B]/95 backdrop-blur-xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-3.5 text-left">
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="flex flex-col gap-1 border-r border-white/10 pr-2">
                            <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 px-1.5 mb-0.5">Version</div>
                            {VERSIONS.map((v) => {
                              const active = p.selectedVersion === v.id;
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => p.setSelectedVersion(v.id)}
                                  className={`px-2 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center justify-between transition ${
                                    active ? "bg-[#18D860] text-zinc-950 font-black" : "text-slate-300 hover:bg-white/[0.07]"
                                  }`}
                                >
                                  <span>{v.id}</span>
                                  {active && <span className="w-1.5 h-1.5 rounded-full bg-zinc-950" />}
                                </button>
                              );
                            })}
                            <input
                              value={p.selectedVersion}
                              onChange={(e) => p.setSelectedVersion(e.target.value.trim())}
                              placeholder="Custom..."
                              className="mt-1 w-full bg-black/50 border border-white/10 rounded-lg px-2 py-1 text-[11px] font-mono text-white focus:outline-none focus:border-[#18D860]"
                            />
                          </div>

                          <div className="flex flex-col gap-1 border-r border-white/10 pr-2">
                            <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 px-1.5 mb-0.5">Loader</div>
                            {LOADERS.map((l) => {
                              const active = p.loader === l.id;
                              return (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => p.setLoader(l.id)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-between transition ${
                                    active ? "bg-[var(--t-main)] text-white" : "text-slate-300 hover:bg-white/[0.07]"
                                  }`}
                                >
                                  <span>{l.label}</span>
                                  {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-col gap-1">
                            <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 px-1.5 mb-0.5">Quick Bundle</div>
                            {COMPANION_MODS.map((m) => {
                              const on = p.enabledMods[m.id];
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => p.setEnabledMods({ ...p.enabledMods, [m.id]: !on })}
                                  className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between transition ${
                                    on ? "bg-white/[0.1] text-white" : "text-slate-400 hover:bg-white/[0.05]"
                                  }`}
                                >
                                  <span className="truncate">{m.name}</span>
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${on ? "bg-[#4ADE80] shadow-[0_0_6px_#4ADE80]" : "bg-slate-600"}`} />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

                            {/* Lunar-Style Latest News & Feature Cards */}
              <div className="shrink-0">
                <div className="flex items-center justify-between mb-2 px-0.5">
                  <span className="text-xs font-extrabold text-slate-200">Latest Updates</span>
                  <span className="text-[11px] font-semibold text-slate-400">Nottery Client · Multi-Version</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => p.setSelectedVersion("1.21.11")}
                    className="group relative h-28 rounded-2xl overflow-hidden border border-white/10 hover:border-white/25 bg-gradient-to-br from-rose-600/30 via-[#151720] to-[#0E0F14] p-4 flex flex-col justify-between cursor-pointer transition-all"
                  >
                    <svg viewBox="0 0 320 112" shapeRendering="crispEdges" className="absolute right-0 top-0 h-full w-52 pointer-events-none">
                      {/* Obsidian Nether Portal Frame */}
                      <rect x="216" y="14" width="56" height="8" fill="#1E1B4B" />
                      <rect x="216" y="90" width="56" height="8" fill="#1E1B4B" />
                      <rect x="216" y="22" width="8" height="68" fill="#1E1B4B" />
                      <rect x="264" y="22" width="8" height="68" fill="#1E1B4B" />
                      {/* Glowing Purple Portal Vortex */}
                      <rect x="224" y="22" width="40" height="68" fill="#A855F7" fillOpacity="0.45" />
                      <rect x="230" y="30" width="14" height="22" fill="#D8B4FE" fillOpacity="0.45" />
                      <rect x="244" y="52" width="14" height="28" fill="#9333EA" fillOpacity="0.55" />
                      {/* Floating Portal Particles */}
                      <rect x="198" y="36" width="5" height="5" fill="#C084FC" fillOpacity="0.8" />
                      <rect x="282" y="48" width="5" height="5" fill="#E879F9" fillOpacity="0.8" />
                      <rect x="204" y="68" width="4" height="4" fill="#A855F7" fillOpacity="0.75" />
                    </svg>
                    <span className="self-start px-2 py-0.5 rounded bg-black/50 border border-white/10 text-[9px] font-black tracking-wider text-[#4ADE80]">
                      NEW RELEASE
                    </span>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-300">UNIVERSAL SUPPORT</div>
                      <div className="font-mono-num text-xl font-black text-white group-hover:translate-x-0.5 transition-transform">
                        1.8.9 — 1.21.11 LIVE
                      </div>
                    </div>
                  </div>

                  <div
                    onClick={() => p.onLaunch(p.selectedVersion)}
                    className="group relative h-28 rounded-2xl overflow-hidden border border-white/10 hover:border-white/25 bg-gradient-to-br from-sky-500/25 via-[#151720] to-[#0E0F14] p-4 flex flex-col justify-between cursor-pointer transition-all"
                  >
                    <svg viewBox="0 0 320 112" shapeRendering="crispEdges" className="absolute right-0 top-0 h-full w-52 pointer-events-none">
                      {/* Pixel Golden Apple */}
                      <rect x="242" y="20" width="6" height="10" fill="#78350F" />
                      <rect x="248" y="18" width="8" height="6" fill="#4ADE80" />
                      <rect x="228" y="30" width="34" height="8" fill="#FBBF24" fillOpacity="0.85" />
                      <rect x="222" y="38" width="46" height="28" fill="#F59E0B" fillOpacity="0.85" />
                      <rect x="228" y="66" width="34" height="10" fill="#D97706" fillOpacity="0.85" />
                      <rect x="230" y="38" width="8" height="10" fill="#FEF9C3" fillOpacity="0.9" />
                      {/* Green XP Orbs */}
                      <rect x="196" y="44" width="6" height="6" fill="#4ADE80" fillOpacity="0.85" />
                      <rect x="280" y="32" width="6" height="6" fill="#A3E635" fillOpacity="0.85" />
                      <rect x="206" y="72" width="5" height="5" fill="#4ADE80" fillOpacity="0.7" />
                    </svg>
                    <span className="self-start px-2 py-0.5 rounded bg-black/50 border border-white/10 text-[9px] font-black tracking-wider text-sky-300">
                      PERFORMANCE + COSMETICS
                    </span>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-300">SODIUM · LITHIUM · 3D WINGS</div>
                      <div className="font-mono-num text-xl font-black text-white group-hover:translate-x-0.5 transition-transform">
                        300+ FPS ENGINE
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

{p.tab === "MODS" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-white/[0.07] pb-2.5">
              <button onClick={() => setModsView("BROWSE")} className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${modsView === "BROWSE" ? "bg-[var(--t-main)] text-white" : "bg-white/[0.05] text-slate-400 hover:text-white"}`}>Browse Modrinth</button>
              <button onClick={() => setModsView("CURATED")} className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${modsView === "CURATED" ? "bg-[var(--t-main)] text-white" : "bg-white/[0.05] text-slate-400 hover:text-white"}`}>Core Bundle</button>
            </div>
            {modsView === "BROWSE" ? (
              <ModrinthBrowser version={p.selectedVersion} loader={p.loader} />
            ) : (
          <div className="grid grid-cols-2 gap-3">
            {COMPANION_MODS.map((m) => {
              const on = p.enabledMods[m.id];
              const ModIcon = m.id === "sodium" ? Flame : m.id === "lithium" ? Cpu : m.id === "viafabric" ? Globe : Sparkles;
              const badgeColor = m.id === "sodium" ? "text-emerald-400 bg-emerald-500/15" : m.id === "lithium" ? "text-amber-400 bg-amber-500/15" : m.id === "viafabric" ? "text-sky-400 bg-sky-500/15" : "text-purple-400 bg-purple-500/15";
              return (
                <div key={m.id} onClick={() => p.setEnabledMods({ ...p.enabledMods, [m.id]: !on })} className={`p-3.5 rounded-xl border cursor-pointer transition glass-card ${on ? "border-white/25 bg-[#1B1D24]" : "border-white/[0.08] opacity-75 hover:opacity-100"}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${badgeColor}`}>
                        <ModIcon className="w-4 h-4" />
                      </span>
                      <span className="text-[9px] font-black px-2 py-0.5 rounded bg-white/10 text-slate-300">{m.tag}</span>
                    </div>
                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded ${on ? "bg-[#18D860] text-zinc-950" : "bg-white/5 text-slate-500"}`}>{on ? "ENABLED" : "OFF"}</span>
                  </div>
                  <div className="font-bold text-sm text-white">{m.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                </div>
              );
            })}
          </div>


            )}
          </div>
        )}

        {p.tab === "FRIENDS" && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input value={p.friendInput} onChange={(e) => p.setFriendInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && p.onAddFriend()} placeholder="Add friend IGN..." className="flex-1 bg-[#0E0F12] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--t-main)]" />
              <button onClick={p.onAddFriend} className="px-4 py-2 rounded-lg bg-[var(--t-main)] text-xs font-black text-white flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> ADD</button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {p.friends.map((ign) => (
                <div key={ign} className="p-2.5 rounded-xl glass-card border border-white/[0.08] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src={`https://mc-heads.net/avatar/${ign}/24`} alt={ign} className="w-6 h-6 rounded" />
                    <span className="text-xs font-bold text-white">{ign}</span>
                  </div>
                  <button onClick={() => p.onRemoveFriend(ign)} className="text-slate-500 hover:text-[var(--t-main)]"><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {p.tab === "SETTINGS" && (() => {
          const isAndroid = typeof navigator !== "undefined" && navigator.userAgent.includes("Android");
          const mobCfg = (() => {
            try { return JSON.parse(localStorage.getItem("nottery_mobile_cfg") || "{}"); } catch { return {}; }
          })();
          const saveMob = (patch: Record<string, unknown>) => {
            const next = { renderer: "auto", resScale: 100, touchScale: 100, touchOpacity: 75, javaVer: "auto", ...mobCfg, ...patch };
            localStorage.setItem("nottery_mobile_cfg", JSON.stringify(next));
          };
          return (
            <div className="space-y-3">
              <div className="glass-card border border-white/[0.08] rounded-xl p-3.5">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-bold flex items-center gap-1.5"><MemoryStick className="w-4 h-4 text-[var(--t-main)]" /> ALLOCATED MEMORY (RAM)</span>
                  <span className="text-white font-black">{p.ramGb} GB {isAndroid ? "(Safe Mobile Cap)" : ""}</span>
                </div>
                <input type="range" min={1} max={isAndroid ? Math.min(p.ramMax, 4) : p.ramMax} value={p.ramGb} onChange={(e) => p.setRamGb(Number(e.target.value))} className="w-full accent-[var(--t-main)]" />
              </div>

              {isAndroid ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="glass-card border border-white/[0.08] rounded-xl p-3">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">Graphics Renderer</div>
                      <select
                        defaultValue={mobCfg.renderer || "auto"}
                        onChange={(e) => saveMob({ renderer: e.target.value })}
                        className="w-full bg-[#0B0C10] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[var(--t-main)]"
                      >
                        <option value="auto">Auto (GL4ES 1.8 / MGlues 1.21)</option>
                        <option value="gl4es">GL4ES (Best for 1.8.9 PvP)</option>
                        <option value="mobileglues">Mobile Glues (Fast 1.21+)</option>
                        <option value="zink">Zink (Vulkan Translator)</option>
                        <option value="angle">ANGLE (Compatibility)</option>
                      </select>
                    </div>
                    <div className="glass-card border border-white/[0.08] rounded-xl p-3">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">Java Runtime (ARM64)</div>
                      <select
                        defaultValue={mobCfg.javaVer || "auto"}
                        onChange={(e) => saveMob({ javaVer: e.target.value })}
                        className="w-full bg-[#0B0C10] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[var(--t-main)]"
                      >
                        <option value="auto">Auto (JRE 8 / JRE 21)</option>
                        <option value="8">OpenJDK 8 (1.8.9)</option>
                        <option value="17">OpenJDK 17 (1.17–1.20.4)</option>
                        <option value="21">OpenJDK 21 (1.20.5–1.21.11)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="glass-card border border-white/[0.08] rounded-xl p-3">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-slate-300 font-bold">3D Resolution Scale</span>
                        <span className="text-white font-black">{mobCfg.resScale || 100}%</span>
                      </div>
                      <input type="range" min={50} max={100} step={5} defaultValue={mobCfg.resScale || 100} onChange={(e) => saveMob({ resScale: Number(e.target.value) })} className="w-full accent-[var(--t-main)]" />
                    </div>
                    <div className="glass-card border border-white/[0.08] rounded-xl p-3">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-slate-300 font-bold">Touch Button Scale</span>
                        <span className="text-white font-black">{mobCfg.touchScale || 100}%</span>
                      </div>
                      <input type="range" min={70} max={150} step={5} defaultValue={mobCfg.touchScale || 100} onChange={(e) => saveMob({ touchScale: Number(e.target.value) })} className="w-full accent-[var(--t-main)]" />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <button onClick={() => invoke("open_instance_folder", { version: p.selectedVersion })} className="w-full py-2.5 rounded-xl glass-card hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
                    <FolderOpen className="w-4 h-4 text-[var(--t-main)]" /> Open Instance Folder ({p.selectedVersion})
                  </button>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => invoke("open_logs_folder", { version: p.selectedVersion })} className="py-2.5 rounded-xl glass-card hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
                      <FileText className="w-4 h-4 text-[var(--t-main)]" /> Game logs
                    </button>
                    <button onClick={() => invoke("open_launcher_data")} className="py-2.5 rounded-xl glass-card hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
                      <Terminal className="w-4 h-4 text-[var(--t-main)]" /> Launcher log
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </div>

      <footer className="px-5 py-2 bg-[#0E0F12]/80 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-slate-400">
        <div className="flex-1 min-w-0 mr-4">
          {p.progress && (
            <div className="mb-1">
              <div className="flex justify-between text-[10px] text-slate-300 mb-0.5"><span className="truncate">{p.progress.stage}</span><span>{p.progress.percent}%</span></div>
              <div className="h-1 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-[var(--t-main)] transition-all duration-300" style={{ width: `${p.progress.percent}%` }} /></div>
            </div>
          )}
          <span className="block line-clamp-2 break-words select-text cursor-text" title={p.status}>{p.status}</span>
        </div>
        <span className="text-slate-500 font-semibold shrink-0">{p.friends.length} Saved Friends</span>
      </footer>
    </main>
  );
}
