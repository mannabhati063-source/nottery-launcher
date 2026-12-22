import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SkinViewer, WalkingAnimation } from "skinview3d";
import { RotateCw, Sparkles, Check, Trash2, Plus } from "lucide-react";
import { Account, LoaderType, Tab, VERSIONS } from "../data/launcherData";

type Props = {
  selectedVersion: string; setSelectedVersion: (v: string) => void; loader?: LoaderType;
  account: Account | null; enabledMods: Record<string, boolean>;
  launching: boolean; onLaunch: (v: string) => void; setTab: (t: Tab) => void;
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

export function RightInspector({ selectedVersion, loader = "fabric", account, enabledMods, setTab }: Props) {
  const ver = VERSIONS.find((v) => v.id === selectedVersion) ?? { id: selectedVersion, label: `Minecraft ${selectedVersion}`, sub: "Custom Version", tag: "CUSTOM", gradient: VERSIONS[0].gradient, desc: "Custom Minecraft release." };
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSkins));
    } catch {}
  }, [savedSkins]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const viewer = new SkinViewer({
      canvas: canvasRef.current,
      width: 210,
      height: 195,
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
    <aside className="w-64 bg-[var(--t-panel)] transition-colors duration-300 border-l border-white/[0.07] p-4 flex flex-col justify-between shrink-0 overflow-hidden">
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
          className="h-48 rounded-2xl border border-white/10 p-2 flex flex-col items-center justify-between relative overflow-hidden shrink-0"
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

      <div className="space-y-2.5 pt-3 mt-2 border-t border-white/[0.07] shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-white">{ver.label}</span>
          <div className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-bold text-slate-300 uppercase">{loader}</span>
            {enabledMods.sodium && <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-bold text-slate-300">Sodium</span>}
          </div>
        </div>

        <button
          onClick={() => setTab("MODS")}
          className="w-full py-2 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-[11px] font-bold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 transition"
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--t-main)]" /> Browse Modrinth
        </button>
      </div>
    </aside>
  );
}
