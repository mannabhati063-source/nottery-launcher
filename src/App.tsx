import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Play, Layers, Settings, Users, X, Minus, LogOut, Cpu } from "lucide-react";
import { Account, LoaderType, THEMES, Tab, VERSIONS } from "./data/launcherData";
import { CenterWorkspace } from "./components/CenterWorkspace";
import { RightInspector } from "./components/RightInspector";

type Progress = { stage: string; percent: number };
type Cosmetics = { halo: boolean; cape: boolean; wings: boolean };
type SavedSettings = {
  selectedVersion: string; ramGb: number; themeIndex: number;
  enabledMods: Record<string, boolean>; cosmetics: Cosmetics; serverIp: string;
};

const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;

export default function App() {
  const [tab, setTab] = useState<Tab>("PLAY");
  const [selectedVersion, setSelectedVersion] = useState(VERSIONS[0].id);
  const [loader, setLoader] = useState<LoaderType>("fabric");
  const [searchQuery, setSearchQuery] = useState("");
  const [serverIp, setServerIp] = useState("");
  const [ramGb, setRamGb] = useState(4);
  const [ramMax, setRamMax] = useState(8);
  const [account, setAccount] = useState<Account | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [authCodeInput, setAuthCodeInput] = useState("");
  const [loginUrl, setLoginUrl] = useState("");
  const [status, setStatus] = useState("Ready to launch");
  const [launching, setLaunching] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [enabledMods, setEnabledMods] = useState<Record<string, boolean>>({ sodium: true, lithium: true, viafabric: true, iris: false });
  const [cosmetics, setCosmetics] = useState<Cosmetics>({ halo: true, cape: true, wings: false });
  const [themeIndex, setThemeIndex] = useState(0);
  const [friends, setFriends] = useState<string[]>([]);
  const [friendInput, setFriendInput] = useState("");
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const activeTheme = THEMES[themeIndex] ?? THEMES[0];

  // Startup: account, friends, saved settings, system RAM, and backend events
  useEffect(() => {
    invoke<Account | null>("get_saved_account").then(setAccount).catch(() => {});
    invoke<string[]>("get_friends").then(setFriends).catch(() => {});
    invoke<SavedSettings>("get_settings")
      .then((s) => {
        if (s.selectedVersion) setSelectedVersion(s.selectedVersion);
        setRamGb(s.ramGb); setThemeIndex(s.themeIndex < THEMES.length ? s.themeIndex : 0);
        setEnabledMods(s.enabledMods); setCosmetics(s.cosmetics); setServerIp(s.serverIp);
      })
      .catch(() => {})
      .finally(() => setSettingsLoaded(true));
    invoke<number>("get_system_memory_gb")
      .then((gb) => setRamMax(Math.max(2, Math.min(16, Math.floor(gb * 0.75)))))
      .catch(() => {});

    const unsubs = [
      listen<Progress>("launch-progress", (e) => setProgress(e.payload)),
      listen<{ code: number | null }>("game-exit", (e) => {
        setRunning(false); setProgress(null);
        const code = e.payload.code;
        setStatus(code === 0 ? "Game closed" : `Game exited (code ${code ?? "unknown"}). Open Settings > Game logs to see why.`);
      }),
    ];
    return () => { unsubs.forEach((p) => p.then((off) => off())); };
  }, []);

  useEffect(() => { setRamGb((r) => Math.min(r, ramMax)); }, [ramMax]);

  // Save settings shortly after any change
  useEffect(() => {
    if (!settingsLoaded) return;
    const t = setTimeout(() => {
      invoke("save_settings", { settings: { selectedVersion, ramGb, themeIndex, enabledMods, cosmetics, serverIp } }).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [settingsLoaded, selectedVersion, ramGb, themeIndex, enabledMods, cosmetics, serverIp]);

  async function handleStartLogin() {
    try {
      const url = await invoke<string>("start_microsoft_login");
      setLoginUrl(url); setAwaitingCode(true);
      setStatus("Sign in on the browser, then paste the redirect URL (or copy the link above if no browser opened)");
    } catch (err) { setStatus(String(err)); }
  }

  async function handleFinishLogin() {
    if (signingIn || !authCodeInput.trim()) return;
    setSigningIn(true); setStatus("Verifying Microsoft account...");
    try {
      const acc = await invoke<Account>("finish_microsoft_login", { codeOrUrl: authCodeInput });
      setAccount(acc); setAwaitingCode(false); setAuthCodeInput(""); setLoginUrl(""); setStatus(`Signed in as ${acc.username}`);
    } catch (err) { setStatus(String(err)); } finally { setSigningIn(false); }
  }

  async function handleLogout() {
    try { await invoke("logout_account"); setAccount(null); setStatus("Signed out"); }
    catch (err) { setStatus(`Could not sign out: ${String(err)}`); }
  }

  async function addFriend() {
    const name = friendInput.trim();
    if (!name) return;
    if (!NAME_RE.test(name)) { setStatus("Invalid username: use 3-16 letters, numbers or _"); return; }
    if (friends.some((f) => f.toLowerCase() === name.toLowerCase())) { setStatus(`${name} is already in your list`); return; }
    const updated = [...friends, name];
    try { await invoke("save_friends", { friends: updated }); setFriends(updated); setFriendInput(""); }
    catch (err) { setStatus(`Could not save friends: ${String(err)}`); }
  }

  async function removeFriend(name: string) {
    const updated = friends.filter((f) => f !== name);
    try { await invoke("save_friends", { friends: updated }); setFriends(updated); }
    catch (err) { setStatus(`Could not save friends: ${String(err)}`); }
  }

  async function saveCosmeticsAndTheme(nextCos = cosmetics, nextTheme = themeIndex, version = selectedVersion) {
    try {
      await invoke("sync_mod_config", {
        version, halo: nextCos.halo, wings: nextCos.wings, cape: nextCos.cape,
        themeIndex: (THEMES[nextTheme] ?? THEMES[0]).modIndex,
      });
    } catch (err) { setStatus(`Sync error: ${String(err)}`); }
  }

  async function handleLaunch(targetVer = selectedVersion, overrideIp?: string) {
    if (launching || running) return;
    if (!account) { setStatus("Please sign in with Microsoft first"); return; }
    setSelectedVersion(targetVer); setLaunching(true);
    setProgress({ stage: "Starting", percent: 1 }); setStatus(`Preparing Nottery ${targetVer}...`);
    try {
      await saveCosmeticsAndTheme(cosmetics, themeIndex, targetVer);
      const result = await invoke<string>("prepare_and_launch", {
        version: targetVer, loader, ramGb, serverIp: overrideIp !== undefined ? overrideIp : serverIp, enabledMods: Object.keys(enabledMods).filter((k) => enabledMods[k]),
      });
      setStatus(result); setRunning(true);
    } catch (err) { setStatus(`Error: ${String(err)}`); }
    finally { setLaunching(false); setProgress(null); }
  }

  const navItems: { id: Tab; label: string; icon: typeof Play }[] = [
    { id: "PLAY", label: "Versions", icon: Play }, { id: "MODS", label: "Mods", icon: Layers },
    { id: "FRIENDS", label: "Friends", icon: Users }, { id: "SETTINGS", label: "Settings", icon: Settings },
  ];

  return (
    <div style={{ "--t-main": activeTheme.primary, "--t-light": activeTheme.light, "--t-dark": activeTheme.dark, "--t-rgb": activeTheme.rgb, "--t-surface": activeTheme.surface, "--t-panel": activeTheme.panel } as React.CSSProperties} className="h-screen bg-[#121316] text-slate-100 flex flex-col select-none font-sans overflow-hidden border border-white/10">
      <header data-tauri-drag-region className="h-12 lg:h-11 px-3.5 bg-[#0E0F12] border-b border-white/[0.07] flex items-center justify-between shrink-0 z-20">
        <div data-tauri-drag-region className="flex items-center gap-2.5">
          <img
            src="/icon.png"
            alt="Nottery Client"
            style={{ imageRendering: "pixelated" }}
            className="h-6 w-6 object-contain drop-shadow-[0_0_10px_rgba(var(--t-rgb),0.55)]"
          />
          <span data-tauri-drag-region className="font-black tracking-wider text-xs bg-gradient-to-b from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">NOTTERY CLIENT</span>
          <span className="text-[10px] text-slate-500">/</span>
          <span className="text-[11px] font-semibold text-slate-300">{navItems.find((n) => n.id === tab)?.label}</span>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => { const next = (themeIndex + 1) % THEMES.length; setThemeIndex(next); saveCosmeticsAndTheme(cosmetics, next); }} className="text-[10px] font-extrabold px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 flex items-center gap-1.5 transition">
            <span className="w-2 h-2 rounded-full bg-[var(--t-main)]" />{activeTheme.name}
          </button>
          {account ? (
            <div className="flex items-center gap-2 bg-white/[0.05] border border-white/10 rounded-md px-2.5 py-1">
              <img src={`https://mc-heads.net/avatar/${account.uuid}/16`} alt={account.username} className="w-4 h-4 rounded-sm" />
              <span className="text-[11px] font-bold text-white">{account.username}</span>
              <button onClick={handleLogout} aria-label="Sign out" title="Sign out" className="text-slate-400 hover:text-[var(--t-main)] transition"><LogOut className="w-3 h-3" /></button>
            </div>
          ) : (
            <button onClick={handleStartLogin} className="text-[11px] font-bold px-3 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white transition">Click to Login ▾</button>
          )}
          {!navigator.userAgent.includes("Android") && (
            <div className="flex items-center gap-0.5 pl-1 border-l border-white/10">
              <button onClick={() => getCurrentWindow().minimize()} aria-label="Minimize" className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-white/10 transition"><Minus className="w-3.5 h-3.5" /></button>
              <button onClick={() => getCurrentWindow().close()} aria-label="Close" className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-[var(--t-main)] transition"><X className="w-3.5 h-3.5" /></button>
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        <aside className="w-16 lg:w-14 bg-[#0E0F12] border-r border-white/[0.07] py-2.5 lg:py-3 flex flex-col items-center justify-between shrink-0">
          <div className="space-y-2 flex flex-col items-center w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button key={item.id} onClick={() => setTab(item.id)} title={item.label} className={`group relative w-full h-10 flex items-center justify-center transition-all duration-200 active:scale-90 ${active ? "text-white" : "text-slate-400 hover:text-slate-200"}`}>
                  <span className={`absolute left-0 w-[3px] rounded-r-full bg-[var(--t-main)] shadow-[0_0_10px_var(--t-main)] transition-all duration-300 ease-out origin-center ${active ? "h-5 opacity-100 scale-y-100" : "h-2 opacity-0 scale-y-0 group-hover:opacity-40 group-hover:scale-y-75"}`} />
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 ${active ? "bg-white/[0.07] translate-x-0.5" : "group-hover:bg-white/[0.04]"}`}>
                    <Icon className={`w-4 h-4 transition-transform duration-200 ${active ? "text-white scale-110" : "group-hover:scale-105"}`} />
                  </div>
                </button>
              );
            })}
          </div>
          <button onClick={() => setTab("SETTINGS")} className="w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex flex-col items-center justify-center text-[9px] font-black text-slate-300">
            <Cpu className="w-3.5 h-3.5 text-[var(--t-main)] mb-0.5" />{ramGb}G
          </button>
        </aside>

        <CenterWorkspace tab={tab} selectedVersion={selectedVersion} setSelectedVersion={setSelectedVersion} loader={loader} setLoader={setLoader} searchQuery={searchQuery} setSearchQuery={setSearchQuery} serverIp={serverIp} setServerIp={setServerIp} ramGb={ramGb} setRamGb={setRamGb} account={account} awaitingCode={awaitingCode} authCodeInput={authCodeInput} setAuthCodeInput={setAuthCodeInput} signingIn={signingIn} onFinishLogin={handleFinishLogin} enabledMods={enabledMods} setEnabledMods={setEnabledMods} cosmetics={cosmetics} onToggleCosmetic={(k) => { const u = { ...cosmetics, [k]: !cosmetics[k] }; setCosmetics(u); saveCosmeticsAndTheme(u, themeIndex); }} friends={friends} friendInput={friendInput} setFriendInput={setFriendInput} onAddFriend={addFriend} onRemoveFriend={removeFriend} status={status} onLaunch={handleLaunch} ramMax={ramMax} loginUrl={loginUrl} progress={progress} running={running} />
        {!navigator.userAgent.includes("Android") && <RightInspector selectedVersion={selectedVersion} setSelectedVersion={setSelectedVersion} loader={loader} serverIp={serverIp} setServerIp={setServerIp} account={account} enabledMods={enabledMods} launching={launching || running} onLaunch={handleLaunch} setTab={setTab} />}
      </div>
    </div>
  );
}
