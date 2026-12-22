import { useState } from "react";
import { ModrinthBrowser } from "./ModrinthBrowser";
import { invoke } from "@tauri-apps/api/core";
import { Play, Plus, X, FolderOpen, Search, Check, Flame, Cpu, Globe, Sparkles, Gamepad2, Server, Swords, Compass, MemoryStick, FileText, Terminal } from "lucide-react";
import { Account, COMPANION_MODS, SERVERS, Tab, VERSIONS } from "../data/launcherData";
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
  status: string; onLaunch: (v: string) => void;
  ramMax: number; loginUrl: string; running: boolean; launching?: boolean;
  progress: { stage: string; percent: number } | null;
};

export function CenterWorkspace(p: Props) {
  const [modsView, setModsView] = useState<"CURATED" | "BROWSE">("BROWSE");
  const list = VERSIONS.filter((v) => v.label.toLowerCase().includes(p.searchQuery.toLowerCase()) || v.sub.toLowerCase().includes(p.searchQuery.toLowerCase()));
  return (
    <main className="flex-1 flex flex-col min-w-0 bg-gradient-to-b from-[#16181D] to-[#111216]">
      <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={p.searchQuery} onChange={(e) => p.setSearchQuery(e.target.value)} placeholder="Search versions..." className="w-full bg-[#0E0F12] border border-white/[0.08] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[var(--t-main)]" />
        </div>
        <div className="flex items-center gap-1.5">
          {SERVERS.map((s) => (
            <button key={s.name} onClick={() => p.setServerIp(s.ip)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${p.serverIp === s.ip ? "bg-gradient-to-b from-white via-slate-200 to-slate-300 text-zinc-950 border-white" : "bg-[#0E0F12] border-white/[0.08] text-slate-400 hover:text-white"}`}>{s.name}</button>
          ))}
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
            <div className="h-full flex flex-col justify-between gap-4">
              {/* Full-Height Lunar Hero Banner */}
              <div className="relative flex-1 min-h-[230px] rounded-2xl overflow-hidden border border-white/15 bg-[#0E0F12] shadow-[0_20px_50px_rgba(0,0,0,0.7)] flex flex-col justify-between p-6">
                <img
                  src="/images/hero-banner.png"
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-65 animate-hero-pan pointer-events-none"
                />
                <div className="absolute inset-0 pointer-events-none transition-all duration-500" style={{ background: "radial-gradient(circle at 80% 35%, rgba(var(--t-rgb), 0.32), transparent 62%)" }} />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C0F]/95 via-[#0B0C0F]/55 to-transparent pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0F]/95 via-transparent to-[#0B0C0F]/25 pointer-events-none" />

                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-md border border-white/15 text-[10px] font-black tracking-wider text-white">
                      {activeVer.tag}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#18D860]/15 backdrop-blur-md border border-[#18D860]/35 text-[10px] font-bold text-[#4ADE80]">
                      ● {p.loader.toUpperCase()} PROFILE
                    </span>
                  </div>
                  {p.serverIp && (
                    <span className="px-3 py-1 rounded-md bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-mono text-slate-200">
                      Direct Join: {p.serverIp}
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-black tracking-[0.22em] text-slate-300/90 uppercase">
                      Nottery Client · {activeVer.label}
                    </div>
                    <h2 className="font-mono-num text-4xl font-black tracking-tight text-white mt-1">
                      Minecraft {activeVer.id}
                    </h2>
                    <p className="text-xs text-slate-300/85 mt-1 max-w-md leading-relaxed">
                      {activeVer.sub} — bundled with Sodium, Lithium &amp; glass ClickGUI.
                    </p>
                  </div>

                  {/* Animated Lunar Emerald Green Launch Button */}
                  <button
                    onClick={() => p.onLaunch(activeVer.id)}
                    disabled={p.launching}
                    className="group relative overflow-hidden px-8 py-4 rounded-xl bg-gradient-to-b from-[#2EEB75] via-[#18D860] to-[#11A347] text-zinc-950 font-black text-sm tracking-wider shadow-[0_8px_32px_rgba(24,216,96,0.55),inset_0_1px_0_rgba(255,255,255,0.6)] hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3 transition-all cursor-pointer"
                  >
                    <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/40 animate-shimmer" />
                    <Play className="w-4 h-4 fill-zinc-950 transition-transform group-hover:scale-110" />
                    <span>{p.launching ? "LAUNCHING..." : "LAUNCH GAME"}</span>
                    <span className="border-l border-zinc-950/25 pl-3 text-xs font-extrabold opacity-80">
                      {activeVer.id}
                    </span>
                  </button>
                </div>
              </div>

              {/* Loader Selector + Custom Version Input */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#14151A] border border-white/[0.08] rounded-xl px-3.5 py-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1">Loader:</span>
                  {LOADERS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => p.setLoader(l.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                        p.loader === l.id
                          ? "bg-[var(--t-main)] text-white shadow-[0_0_12px_rgba(var(--t-rgb),0.45)]"
                          : "bg-white/[0.04] text-slate-400 hover:text-white"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400">Any Version:</span>
                  <input
                    value={p.selectedVersion}
                    onChange={(e) => p.setSelectedVersion(e.target.value.trim())}
                    placeholder="e.g. 1.21.8"
                    className="w-24 bg-[#0E0F12] border border-white/10 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-white focus:outline-none focus:border-[var(--t-main)]"
                  />
                </div>
              </div>

              {/* Version Selector Cards */}
              <div className="grid grid-cols-3 gap-3">
                {list.map((v) => {
                  const active = p.selectedVersion === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => p.setSelectedVersion(v.id)}
                      onDoubleClick={() => p.onLaunch(v.id)}
                      className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                        active
                          ? "bg-[#1B1D24] border-[var(--t-main)]/75 shadow-[0_0_26px_-6px_rgba(var(--t-rgb),0.45)]"
                          : "bg-[#14151A] border-white/[0.08] hover:border-white/25 hover:bg-[#181A20]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Gamepad2 className={`w-4 h-4 shrink-0 ${active ? "text-[#4ADE80]" : "text-slate-400"}`} /><span className="font-mono-num text-base font-black text-white">{v.id}</span>
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white/[0.07] text-slate-300">{v.tag}</span>
                        </div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">{v.label}</div>
                      </div>
                      {active && (
                        <span className="w-5 h-5 rounded-full bg-[#18D860] flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 text-zinc-950" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quick-Join Servers & Client Features Strip */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { name: "Hypixel Network", ip: "mc.hypixel.net", desc: "BedWars, SkyWars & Duels · ViaFabricPlus Ready", icon: Server },
                  { name: "Minemen Club", ip: "na.minemen.club", desc: "Competitive 1.8 / Modern PvP Practice", icon: Swords },
                  { name: "Singleplayer / LAN", ip: "", desc: "Launch straight into your worlds with max FPS", icon: Compass },
                ].map((srv) => {
                  const SrvIcon = srv.icon;
                  const isSelected = p.serverIp === srv.ip;
                  return (
                    <button
                      key={srv.name}
                      type="button"
                      onClick={() => p.setServerIp(srv.ip)}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        isSelected
                          ? "bg-[#181A20] border-white/30"
                          : "bg-[#121318] border-white/[0.06] hover:border-white/20"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-extrabold text-white"><SrvIcon className={`w-3.5 h-3.5 ${isSelected ? "text-[#4ADE80]" : "text-slate-400"}`} />{srv.name}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${isSelected ? "bg-[#18D860]/20 text-[#4ADE80]" : "bg-white/[0.05] text-slate-400"}`}>
                          {isSelected ? "SELECTED" : "QUICK JOIN"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 truncate">{srv.desc}</p>
                    </button>
                  );
                })}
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
                <div key={m.id} onClick={() => p.setEnabledMods({ ...p.enabledMods, [m.id]: !on })} className={`p-3.5 rounded-xl border cursor-pointer transition bg-[#181A20] ${on ? "border-white/25 bg-[#1B1D24]" : "border-white/[0.08] opacity-75 hover:opacity-100"}`}>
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
                <div key={ign} className="p-2.5 rounded-xl bg-[#181A20] border border-white/[0.08] flex items-center justify-between">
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

        {p.tab === "SETTINGS" && (
          <div className="space-y-3">
            <div className="bg-[#181A20] border border-white/[0.08] rounded-xl p-4">
              <div className="flex justify-between text-xs mb-2"><span className="text-slate-300 font-bold flex items-center gap-1.5"><MemoryStick className="w-4 h-4 text-[var(--t-main)]" /> ALLOCATED MEMORY (RAM)</span><span className="text-white font-black">{p.ramGb} GB</span></div>
              <input type="range" min={1} max={p.ramMax} value={p.ramGb} onChange={(e) => p.setRamGb(Number(e.target.value))} className="w-full accent-[var(--t-main)]" />
            </div>
            <button onClick={() => invoke("open_instance_folder", { version: p.selectedVersion })} className="w-full py-2.5 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
              <FolderOpen className="w-4 h-4 text-[var(--t-main)]" /> Open Instance Folder ({p.selectedVersion})
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => invoke("open_logs_folder", { version: p.selectedVersion })} className="py-2.5 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
                <FileText className="w-4 h-4 text-[var(--t-main)]" /> Game logs
              </button>
              <button onClick={() => invoke("open_launcher_data")} className="py-2.5 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
                <Terminal className="w-4 h-4 text-[var(--t-main)]" /> Launcher log
              </button>
            </div>
          </div>
        )}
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
