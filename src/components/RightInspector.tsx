import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SkinViewer, WalkingAnimation } from "skinview3d";
import { RotateCw, Check, Trash2, Plus, MessageSquare, Send, Compass } from "lucide-react";
import { Account, LoaderType, Tab } from "../data/launcherData";

type Props = {
  selectedVersion: string; setSelectedVersion: (v: string) => void; loader?: LoaderType; serverIp?: string; setServerIp?: (ip: string) => void;
  account: Account | null; enabledMods: Record<string, boolean>;
  launching: boolean; onLaunch: (v: string, overrideIp?: string) => void; setTab: (t: Tab) => void;
};

type SavedSkin = {
  id: string;
  name: string;
  dataUrl: string;
  slim: boolean;
};

const STORAGE_KEY = "nottery_saved_skins_v1";

function createSteveSkinDataUrl(): string {
  if (typeof document === "undefined") return "";
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) return "";

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  fill(0, 0, 32, 16, "#b5835a");
  fill(8, 0, 8, 8, "#3d2616");
  fill(8, 8, 8, 2, "#3d2616");
  fill(9, 11, 2, 1, "#ffffff");
  fill(10, 11, 1, 1, "#3b2870");
  fill(13, 11, 2, 1, "#ffffff");
  fill(13, 11, 1, 1, "#3b2870");
  fill(11, 12, 2, 1, "#9a6744");
  fill(10, 14, 4, 1, "#7c4a32");

  fill(16, 16, 24, 16, "#1499a8");
  fill(21, 20, 2, 2, "#b5835a");

  fill(40, 16, 16, 16, "#b5835a");
  fill(40, 16, 16, 6, "#1499a8");
  fill(32, 48, 16, 16, "#b5835a");
  fill(32, 48, 16, 6, "#1499a8");

  fill(0, 16, 16, 16, "#2c348c");
  fill(0, 30, 16, 2, "#4a4a4a");
  fill(16, 48, 16, 16, "#2c348c");
  fill(16, 62, 16, 2, "#4a4a4a");

  return c.toDataURL("image/png");
}

function SkinHeadThumb({ src }: { src: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const ctx = ref.current?.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 28, 28);
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 28, 28);
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 28, 28);
    };
    img.src = src;
  }, [src]);
  return <canvas ref={ref} width={28} height={28} className="w-7 h-7 rounded bg-black/50 shrink-0" />;
}

export function RightInspector({ selectedVersion, serverIp, setServerIp, account, launching, onLaunch }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<SkinViewer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [savedSkins, setSavedSkins] = useState<SavedSkin[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [{ id: "default-steve", name: "Classic Steve", dataUrl: createSteveSkinDataUrl(), slim: false }];
  });

  const [activeSkinId, setActiveSkinId] = useState<string>("default-steve");
  const [skinUrl, setSkinUrl] = useState<string>(() => savedSkins[0]?.dataUrl || createSteveSkinDataUrl());
  const [slim, setSlim] = useState<boolean>(false);
  const [skinMsg, setSkinMsg] = useState<string>("");
  const [chatMsgs, setChatMsgs] = useState<{ from: string; text: string }[]>([{ from: "System", text: "Welcome to Nottery Quick Chat!" }]);
  const [chatInput, setChatInput] = useState<string>("");
  const [hoveredSrv, setHoveredSrv] = useState<"hypixel" | "minemen" | "solo" | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSkins));
    } catch {}
  }, [savedSkins]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const isCompact = window.innerHeight < 520;
    const viewer = new SkinViewer({
      canvas: canvasRef.current,
      width: isCompact ? 140 : 210,
      height: isCompact ? 115 : 195,
      skin: skinUrl || createSteveSkinDataUrl(),
    });
    viewer.fov = 42;
    viewer.zoom = 0.88;
    viewer.animation = new WalkingAnimation();
    viewer.animation.speed = 0.5;
    viewerRef.current = viewer;
    return () => viewer.dispose();
  }, []);

  useEffect(() => {
    if (viewerRef.current && skinUrl) {
      viewerRef.current.loadSkin(skinUrl, { model: slim ? "slim" : "default" }).catch(() => {});
    }
  }, [skinUrl, slim]);

  useEffect(() => {
    if (account?.uuid && activeSkinId === "default-steve") {
      const sl = String.fromCharCode(47);
      const liveUrl = "https:" + sl + sl + "crafatar.com" + sl + "skins" + sl + account.uuid;
      setSkinUrl(liveUrl);
      setSavedSkins((prev) =>
        prev.some((s) => s.id === "account-live")
          ? prev.map((s) => (s.id === "account-live" ? { ...s, name: account.username, dataUrl: liveUrl } : s))
          : [{ id: "account-live", name: account.username, dataUrl: liveUrl, slim: false }, ...prev]
      );
      setActiveSkinId("account-live");
    }
  }, [account]);

  async function equipSkin(skin: SavedSkin) {
    setActiveSkinId(skin.id);
    setSkinUrl(skin.dataUrl);
    setSlim(skin.slim);
    if (skin.dataUrl.startsWith("data:image/png")) {
      setSkinMsg(`Applying ${skin.name}...`);
      try {
        const res = await invoke<string>("upload_minecraft_skin", { pngBase64: skin.dataUrl, slim: skin.slim });
        setSkinMsg(res);
      } catch (err) {
        setSkinMsg(String(err));
      }
    } else {
      setSkinMsg(`Equipped ${skin.name}`);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanName = file.name.replace(/\.png$/i, "").slice(0, 18) || "Custom Skin";
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      const newSkin: SavedSkin = {
        id: `skin-${Date.now()}`,
        name: cleanName,
        dataUrl,
        slim,
      };
      setSavedSkins((prev) => [newSkin, ...prev]);
      await equipSkin(newSkin);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function deleteSkin(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    setSavedSkins((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (next.length === 0) {
        const fallback = { id: "default-steve", name: "Classic Steve", dataUrl: createSteveSkinDataUrl(), slim: false };
        setActiveSkinId(fallback.id);
        setSkinUrl(fallback.dataUrl);
        return [fallback];
      }
      if (activeSkinId === id) {
        setActiveSkinId(next[0].id);
        setSkinUrl(next[0].dataUrl);
        setSlim(next[0].slim);
      }
      return next;
    });
  }

  function toggleSlimModel() {
    const nextSlim = !slim;
    setSlim(nextSlim);
    setSavedSkins((prev) => prev.map((s) => (s.id === activeSkinId ? { ...s, slim: nextSlim } : s)));
  }

  return (
    <aside className="w-56 md:w-64 glass-panel transition-colors duration-300 border-l border-white/[0.07] p-2.5 md:p-3.5 flex flex-col justify-between shrink-0 overflow-y-auto">
      {/* Lunar-Style Crisp Vector Quick Connect Dock + Hover Preview Card */}
      <div className="relative mb-2.5 shrink-0" onMouseLeave={() => setHoveredSrv(null)}>
        <div className="flex items-center justify-between bg-[#0B0C10]/85 border border-white/[0.08] rounded-xl p-1">
          {/* Hypixel Direct Launch */}
          <button
            type="button"
            disabled={launching}
            onMouseEnter={() => setHoveredSrv("hypixel")}
            onClick={() => {
              setServerIp?.("mc.hypixel.net");
              onLaunch(selectedVersion, "mc.hypixel.net");
            }}
            className={`group flex-1 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
              serverIp === "mc.hypixel.net" ? "bg-amber-500/15 shadow-[inset_0_0_12px_rgba(245,158,11,0.25)]" : "hover:bg-white/[0.06]"
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 transition-transform group-hover:scale-110">
              <defs>
                <linearGradient id="hypGold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="55%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#B45309" />
                </linearGradient>
              </defs>
              <path fill="url(#hypGold)" d="M4 3h5v2H8v5h8V5h-1V3h5v2h-1v14h1v2h-5v-2h1v-6H8v6h1v2H4v-2h1V5H4V3z" />
            </svg>
          </button>

          <div className="w-px h-4 bg-white/[0.08]" />

          {/* Minemen Club Direct Launch */}
          <button
            type="button"
            disabled={launching}
            onMouseEnter={() => setHoveredSrv("minemen")}
            onClick={() => {
              setServerIp?.("na.minemen.club");
              onLaunch(selectedVersion, "na.minemen.club");
            }}
            className={`group flex-1 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
              serverIp === "na.minemen.club" ? "bg-rose-500/15 shadow-[inset_0_0_12px_rgba(244,63,94,0.25)]" : "hover:bg-white/[0.06]"
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 transition-transform group-hover:scale-110">
              <defs>
                <linearGradient id="mmcRed" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FB7185" />
                  <stop offset="55%" stopColor="#E11D48" />
                  <stop offset="100%" stopColor="#9F1239" />
                </linearGradient>
              </defs>
              <path fill="url(#mmcRed)" d="M3 4h4.2l4.8 7.2L16.8 4H21v16h-4v-9.2l-5 7.2-5-7.2V20H3V4z" />
            </svg>
          </button>

          <div className="w-px h-4 bg-white/[0.08]" />

          {/* Singleplayer / Main Menu Launch */}
          <button
            type="button"
            disabled={launching}
            onMouseEnter={() => setHoveredSrv("solo")}
            onClick={() => {
              setServerIp?.("");
              onLaunch(selectedVersion, "");
            }}
            className={`group flex-1 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
              serverIp === "" ? "bg-sky-500/15 shadow-[inset_0_0_12px_rgba(56,189,248,0.25)]" : "hover:bg-white/[0.06]"
            }`}
          >
            <Compass className="w-4 h-4 text-sky-400 transition-transform group-hover:scale-110" />
          </button>
        </div>

        {/* Lunar-Style Floating Server Hover Card */}
        {hoveredSrv && (() => {
          const info =
            hoveredSrv === "hypixel"
              ? {
                  title: "Hypixel",
                  ip: "mc.hypixel.net",
                  grad: "from-amber-500/40 via-orange-600/25 to-[#12141B]",
                  badge: "bg-amber-500/20 text-amber-300 border-amber-400/30",
                  tag: "BEDWARS · SKYWARS",
                }
              : hoveredSrv === "minemen"
              ? {
                  title: "Minemen Club",
                  ip: "na.minemen.club",
                  grad: "from-rose-600/45 via-red-700/25 to-[#12141B]",
                  badge: "bg-rose-500/20 text-rose-300 border-rose-400/30",
                  tag: "PRACTICE PVP · 1.8 / MODERN",
                }
              : {
                  title: "Singleplayer / Solo",
                  ip: "Main Menu & Worlds",
                  grad: "from-sky-500/40 via-indigo-600/25 to-[#12141B]",
                  badge: "bg-sky-500/20 text-sky-300 border-sky-400/30",
                  tag: "INSTANT LAUNCH",
                };
          return (
            <div
              onClick={() => {
                setServerIp?.(hoveredSrv === "hypixel" ? "mc.hypixel.net" : hoveredSrv === "minemen" ? "na.minemen.club" : "");
                onLaunch(selectedVersion, hoveredSrv === "hypixel" ? "mc.hypixel.net" : hoveredSrv === "minemen" ? "na.minemen.club" : "");
              }}
              className="animate-tab-in absolute right-0 top-full mt-2 z-50 w-60 rounded-2xl overflow-hidden bg-[#12141B]/95 backdrop-blur-xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.9)] cursor-pointer transition-all"
            >
              <div className={`relative h-24 bg-gradient-to-br ${info.grad} p-3 flex flex-col justify-between overflow-hidden`}>
                {hoveredSrv === "hypixel" && (
                  <svg viewBox="0 0 240 96" shapeRendering="crispEdges" className="absolute inset-0 w-full h-full pointer-events-none">
                    {/* Floating Voxel Sky Island */}
                    <rect x="135" y="42" width="76" height="8" fill="#4ADE80" fillOpacity="0.65" />
                    <rect x="142" y="50" width="62" height="10" fill="#92400E" fillOpacity="0.7" />
                    <rect x="152" y="60" width="42" height="10" fill="#78350F" fillOpacity="0.65" />
                    <rect x="164" y="70" width="18" height="8" fill="#57534E" fillOpacity="0.6" />
                    {/* Voxel BedWars Bed & Gold Block */}
                    <rect x="148" y="34" width="22" height="8" fill="#EF4444" fillOpacity="0.85" />
                    <rect x="148" y="34" width="7" height="8" fill="#F8FAFC" fillOpacity="0.9" />
                    <rect x="182" y="30" width="12" height="12" fill="#FBBF24" fillOpacity="0.85" />
                    <rect x="184" y="32" width="4" height="4" fill="#FEF08A" fillOpacity="0.9" />
                  </svg>
                )}
                {hoveredSrv === "minemen" && (
                  <svg viewBox="0 0 240 96" shapeRendering="crispEdges" className="absolute inset-0 w-full h-full pointer-events-none">
                    {/* Pixel Diamond Sword 1 */}
                    <rect x="150" y="18" width="6" height="6" fill="#38BDF8" />
                    <rect x="156" y="24" width="6" height="6" fill="#38BDF8" />
                    <rect x="162" y="30" width="6" height="6" fill="#7DD3FC" />
                    <rect x="168" y="36" width="6" height="6" fill="#38BDF8" />
                    <rect x="174" y="42" width="6" height="6" fill="#0284C7" />
                    <rect x="168" y="48" width="18" height="5" fill="#FBBF24" />
                    <rect x="180" y="53" width="6" height="8" fill="#78350F" />
                    {/* Pixel Netherite/Crimson Sword 2 */}
                    <rect x="204" y="18" width="6" height="6" fill="#FB7185" />
                    <rect x="198" y="24" width="6" height="6" fill="#FB7185" />
                    <rect x="192" y="30" width="6" height="6" fill="#FDA4AF" />
                    <rect x="186" y="36" width="6" height="6" fill="#E11D48" />
                    <rect x="180" y="42" width="6" height="6" fill="#9F1239" />
                    <rect x="174" y="48" width="18" height="5" fill="#FBBF24" />
                    <rect x="174" y="53" width="6" height="8" fill="#78350F" />
                    {/* Pixel PvP Hearts */}
                    <rect x="142" y="58" width="10" height="8" fill="#EF4444" fillOpacity="0.7" />
                    <rect x="206" y="58" width="10" height="8" fill="#EF4444" fillOpacity="0.7" />
                  </svg>
                )}
                {hoveredSrv === "solo" && (
                  <svg viewBox="0 0 240 96" shapeRendering="crispEdges" className="absolute inset-0 w-full h-full pointer-events-none">
                    {/* Ground Grass & Dirt */}
                    <rect x="130" y="68" width="96" height="6" fill="#4ADE80" fillOpacity="0.65" />
                    <rect x="130" y="74" width="96" height="16" fill="#78350F" fillOpacity="0.65" />
                    {/* Voxel Oak Tree */}
                    <rect x="186" y="44" width="8" height="24" fill="#92400E" fillOpacity="0.85" />
                    <rect x="172" y="28" width="36" height="16" fill="#22C55E" fillOpacity="0.65" />
                    <rect x="178" y="18" width="24" height="10" fill="#4ADE80" fillOpacity="0.75" />
                    {/* Crafting Table Block */}
                    <rect x="148" y="52" width="16" height="16" fill="#B45309" fillOpacity="0.85" />
                    <rect x="148" y="52" width="16" height="4" fill="#D97706" fillOpacity="0.95" />
                  </svg>
                )}
                <span className={`relative z-10 self-start px-2 py-0.5 rounded border text-[8px] font-black tracking-wider ${info.badge}`}>
                  {info.tag}
                </span>
                <div className="relative z-10 text-[10px] font-mono text-white/80">{info.ip}</div>
              </div>
              <div className="p-2.5 bg-[#0E1015] flex items-center gap-2.5 border-t border-white/[0.08]">
                <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center shrink-0">
                  {hoveredSrv === "hypixel" ? (
                    <span className="font-black text-amber-400 text-sm">H</span>
                  ) : hoveredSrv === "minemen" ? (
                    <span className="font-black text-rose-400 text-sm">M</span>
                  ) : (
                    <Compass className="w-4 h-4 text-sky-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-white truncate">{info.title}</div>
                  <div className="text-[10px] font-bold text-[#4ADE80]">Click to play · MC {selectedVersion}</div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      <div className="space-y-2.5 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Skin Wardrobe</span>
          <button
            onClick={toggleSlimModel}
            className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/10 text-slate-300 transition"
          >
            {slim ? "Slim (3px)" : "Classic (4px)"}
          </button>
        </div>

        <div
          style={{ background: "radial-gradient(circle at 50% 25%, rgba(var(--t-rgb), 0.28), #0E0F12 78%)" }}
          className="h-32 md:h-48 rounded-2xl border border-white/10 p-2 flex flex-col items-center justify-between relative overflow-hidden shrink-0"
        >
          <div className="w-full flex justify-between items-center px-1 text-[9px] font-black text-white/85 z-10">
            <span className="truncate">{account ? account.username : "DRAG TO ROTATE"}</span>
            <RotateCw className="w-3 h-3 text-white/60 shrink-0" />
          </div>
          <canvas ref={canvasRef} className="cursor-grab active:cursor-grabbing my-auto" />
        </div>

        <input ref={fileInputRef} type="file" accept="image/png" onChange={handleFileChange} className="hidden" />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition active:scale-95 shrink-0"
        >
          <Plus className="w-3.5 h-3.5 text-[#4ADE80]" /> Add New Skin (.PNG)
        </button>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500 px-0.5">
            Saved Skins ({savedSkins.length})
          </div>
          {savedSkins.map((s) => {
            const isActive = s.id === activeSkinId;
            return (
              <div
                key={s.id}
                onClick={() => equipSkin(s)}
                className={`group p-2 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition ${
                  isActive
                    ? "bg-white/[0.09] border-[var(--t-main)]/70"
                    : "bg-[#0E0F12]/70 border-white/[0.06] hover:border-white/20"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <SkinHeadThumb src={s.dataUrl} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{s.name}</div>
                    <div className="text-[9px] text-slate-400">{s.slim ? "Slim Arms" : "Classic Arms"}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isActive && <Check className="w-3.5 h-3.5 text-[#4ADE80]" strokeWidth={3} />}
                  {s.id !== "default-steve" && (
                    <button
                      onClick={(e) => deleteSkin(s.id, e)}
                      title="Delete skin"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {skinMsg && <div className="text-[10px] text-center text-slate-400 leading-tight truncate">{skinMsg}</div>}
      </div>

      {/* Quick Chat Panel */}
      <div className="pt-2.5 mt-2 border-t border-white/[0.08] shrink-0 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
            <MessageSquare className="w-3 h-3 text-[#4ADE80]" /> Quick Chat
          </span>
          <span className="text-[9px] font-bold text-[#4ADE80]">● ONLINE</span>
        </div>
        <div className="h-14 md:h-24 overflow-y-auto rounded-xl bg-[#0B0C10]/85 border border-white/[0.07] p-2 space-y-1.5 text-[11px]">
          {chatMsgs.map((m, idx) => (
            <div key={idx} className="leading-snug">
              <span className="font-bold text-[var(--t-light)]">{m.from}: </span>
              <span className="text-slate-300">{m.text}</span>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!chatInput.trim()) return;
            setChatMsgs((prev) => [...prev.slice(-15), { from: account?.username || "You", text: chatInput.trim() }]);
            setChatInput("");
          }}
          className="flex items-center gap-1.5"
        >
          <input
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Message friends..."
            className="flex-1 min-w-0 bg-[#0B0C10] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[var(--t-main)]"
          />
          <button
            type="submit"
            className="p-1.5 rounded-lg bg-[var(--t-main)] text-white hover:brightness-110 transition shrink-0"
          >
            <Send className="w-3 h-3" />
          </button>
        </form>
      </div>
    </aside>
  );
}
