import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SkinViewer, WalkingAnimation } from "skinview3d";
import { Upload, RotateCw, Sparkles } from "lucide-react";
import { Account, Tab, VERSIONS } from "../data/launcherData";

type Props = {
  selectedVersion: string; setSelectedVersion: (v: string) => void;
  account: Account | null; enabledMods: Record<string, boolean>;
  launching: boolean; onLaunch: (v: string) => void; setTab: (t: Tab) => void;
};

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

  // Head (skin + hair + eyes)
  fill(0, 0, 32, 16, "#b5835a");
  fill(8, 0, 8, 8, "#3d2616");
  fill(8, 8, 8, 2, "#3d2616");
  fill(9, 11, 2, 1, "#ffffff");
  fill(10, 11, 1, 1, "#3b2870");
  fill(13, 11, 2, 1, "#ffffff");
  fill(13, 11, 1, 1, "#3b2870");
  fill(11, 12, 2, 1, "#9a6744");
  fill(10, 14, 4, 1, "#7c4a32");

  // Torso (cyan shirt)
  fill(16, 16, 24, 16, "#1499a8");
  fill(21, 20, 2, 2, "#b5835a");

  // Arms (skin + cyan sleeves)
  fill(40, 16, 16, 16, "#b5835a");
  fill(40, 16, 16, 6, "#1499a8");
  fill(32, 48, 16, 16, "#b5835a");
  fill(32, 48, 16, 6, "#1499a8");

  // Legs (indigo jeans + dark shoes)
  fill(0, 16, 16, 16, "#2c348c");
  fill(0, 30, 16, 2, "#4a4a4a");
  fill(16, 48, 16, 16, "#2c348c");
  fill(16, 62, 16, 2, "#4a4a4a");

  return c.toDataURL("image/png");
}

export function RightInspector({ selectedVersion, account, enabledMods, setTab }: Props) {
  const ver = VERSIONS.find((v) => v.id === selectedVersion) ?? VERSIONS[0];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<SkinViewer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [skinUrl, setSkinUrl] = useState<string>(() => createSteveSkinDataUrl());
  const [slim, setSlim] = useState(false);
  const [skinMsg, setSkinMsg] = useState("");

  useEffect(() => {
    if (!canvasRef.current) return;
    const initialSkin = skinUrl || createSteveSkinDataUrl();
    const viewer = new SkinViewer({
      canvas: canvasRef.current,
      width: 210,
      height: 235,
      skin: initialSkin,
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
    if (account?.uuid) {
      setSkinUrl(["https://", "https://crafatar.com", account.uuid].join(""));
    } else {
      setSkinUrl(createSteveSkinDataUrl());
    }
  }, [account]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      setSkinUrl(dataUrl);
      setSkinMsg("Applying skin...");
      try {
        const res = await invoke<string>("upload_minecraft_skin", { pngBase64: dataUrl, slim });
        setSkinMsg(res);
      } catch (err) {
        setSkinMsg(String(err));
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <aside className="w-64 bg-[var(--t-panel)] transition-colors duration-300 border-l border-white/[0.07] p-4 flex flex-col justify-between shrink-0">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Player Preview</span>
          <button
            onClick={() => setSlim(!slim)}
            className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/10 text-slate-300 transition"
          >
            {slim ? "Slim" : "Classic"}
          </button>
        </div>

        <div style={{ background: "radial-gradient(circle at 50% 25%, rgba(var(--t-rgb), 0.28), #0E0F12 78%)" }} className={`h-64 rounded-2xl border border-white/10 p-2.5 flex flex-col items-center justify-between relative overflow-hidden`}>
          <div className="w-full flex justify-between items-center px-1 text-[9px] font-black text-white/85 z-10">
            <span>{account ? account.username : "DRAG TO ROTATE"}</span>
            <RotateCw className="w-3 h-3 text-white/60" />
          </div>

          <canvas ref={canvasRef} className="cursor-grab active:cursor-grabbing my-auto" />
        </div>

        <input ref={fileInputRef} type="file" accept="image/png" onChange={handleFileChange} className="hidden" />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition active:scale-95"
        >
          <Upload className="w-3.5 h-3.5 text-[var(--t-light)]" /> Change Skin (.PNG)
        </button>
        {skinMsg && <div className="text-[10px] text-center text-slate-400 leading-tight">{skinMsg}</div>}
      </div>

      <div className="space-y-3 pt-3 border-t border-white/[0.07]">
        <div className="p-3 rounded-xl bg-[#181A20] border border-white/[0.07] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-white">{ver.label}</span>
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#18D860]/15 text-[#4ADE80]">READY</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">{ver.desc}</p>
          <div className="flex flex-wrap gap-1 pt-1">
            <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] font-bold text-slate-300">Fabric</span>
            {enabledMods.sodium && <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] font-bold text-slate-300">Sodium</span>}
            {enabledMods.lithium && <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] font-bold text-slate-300">Lithium</span>}
            {enabledMods.viafabric && <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] font-bold text-slate-300">ViaFabricPlus</span>}
          </div>
        </div>

        <button
          onClick={() => setTab("MODS")}
          className="w-full py-2.5 rounded-xl bg-[#181A20] hover:bg-white/[0.06] border border-white/[0.08] text-[11px] font-bold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 transition"
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--t-main)]" /> Browse Modrinth Catalog
        </button>
      </div>
    </aside>
  );
}
