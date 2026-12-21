import { invoke } from "@tauri-apps/api/core";
import { Play, Plus, X, FolderOpen, Search, Check } from "lucide-react";
import { Account, COMPANION_MODS, SERVERS, Tab, VERSIONS } from "../data/launcherData";

type Props = {
  tab: Tab; selectedVersion: string; setSelectedVersion: (v: string) => void;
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
  ramMax: number; loginUrl: string; running: boolean;
  progress: { stage: string; percent: number } | null;
};

export function CenterWorkspace(p: Props) {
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
        {p.tab === "PLAY" && (
          <div className="grid grid-cols-3 gap-4">
            {list.map((v) => {
              const active = p.selectedVersion === v.id;
              return (
                <div key={v.id} onClick={() => p.setSelectedVersion(v.id)} onDoubleClick={() => p.onLaunch(v.id)} className={`group relative rounded-xl overflow-hidden border cursor-pointer transition-all hover:-translate-y-0.5 bg-[#181A20] shadow-[0_10px_25px_rgba(0,0,0,0.5)] ${active ? "border-white/35 shadow-[0_12px_30px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.2)]" : "border-white/[0.08] hover:border-white/25"}`}>
                  <div className={`h-28 bg-gradient-to-br ${v.gradient} relative p-3 flex flex-col justify-between border-b border-white/[0.07]`}>
                    <div className="flex justify-between items-start">
                      <span className="text-[9px] font-black px-2 py-0.5 rounded bg-black/60 text-white border border-white/10">{v.tag}</span>
                      {active && <span className="w-5 h-5 rounded-full bg-[var(--t-main)] flex items-center justify-center"><Check className="w-3 h-3 text-white" strokeWidth={3} /></span>}
                    </div>
                    <div>
                      <div className="text-[10px] font-extrabold tracking-widest text-white/70">MINECRAFT</div>
                      <div className="font-mono-num text-2xl font-extrabold tracking-tight bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">{v.id}</div>
                    </div>
                  </div>
                  <div className="p-3 bg-[#14151A]">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                      <Play className={`w-3 h-3 shrink-0 ${active ? "text-[var(--t-main)] fill-[var(--t-main)]" : "text-slate-400"}`} />
                      <span className="truncate">{v.label}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">{v.sub}</div>
                  </div>

                  <div className="absolute inset-0 bg-[#0E0F12]/85 backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all duration-200 flex flex-col items-center justify-center p-4">
                    <button
                      onClick={(e) => { e.stopPropagation(); p.onLaunch(v.id); }}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[var(--t-light)] via-[var(--t-main)] to-[var(--t-dark)] hover:brightness-110 active:scale-95 text-xs font-black tracking-widest text-white shadow-[0_4px_22px_rgba(var(--t-rgb),0.5),inset_0_1px_0_rgba(255,255,255,0.35)] flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" /> LAUNCH {v.id}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {p.tab === "MODS" && (
          <div className="grid grid-cols-2 gap-3">
            {COMPANION_MODS.map((m) => {
              const on = p.enabledMods[m.id];
              return (
                <div key={m.id} onClick={() => p.setEnabledMods({ ...p.enabledMods, [m.id]: !on })} className={`p-3.5 rounded-xl border cursor-pointer bg-[#181A20] ${on ? "border-white/25 bg-[#1B1D24]" : "border-white/[0.08]"}`}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[9px] font-black px-2 py-0.5 rounded bg-white/10 text-slate-300">{m.tag}</span>
                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded ${on ? "bg-gradient-to-b from-white via-slate-200 to-slate-300 text-zinc-950" : "bg-white/5 text-slate-500"}`}>{on ? "ENABLED" : "OFF"}</span>
                  </div>
                  <div className="font-bold text-sm text-white">{m.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                </div>
              );
            })}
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
              <div className="flex justify-between text-xs mb-2"><span className="text-slate-300 font-bold">ALLOCATED MEMORY (RAM)</span><span className="text-white font-black">{p.ramGb} GB</span></div>
              <input type="range" min={1} max={p.ramMax} value={p.ramGb} onChange={(e) => p.setRamGb(Number(e.target.value))} className="w-full accent-[var(--t-main)]" />
            </div>
            <button onClick={() => invoke("open_instance_folder", { version: p.selectedVersion })} className="w-full py-2.5 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
              <FolderOpen className="w-4 h-4 text-[var(--t-main)]" /> Open Instance Folder ({p.selectedVersion})
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => invoke("open_logs_folder", { version: p.selectedVersion })} className="py-2.5 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
                <FolderOpen className="w-4 h-4 text-[var(--t-main)]" /> Game logs
              </button>
              <button onClick={() => invoke("open_launcher_data")} className="py-2.5 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center justify-center gap-2">
                <FolderOpen className="w-4 h-4 text-[var(--t-main)]" /> Launcher log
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
