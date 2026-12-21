import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SkinViewer, WalkingAnimation } from "skinview3d";
import { Upload, RotateCw } from "lucide-react";
import { Account, Tab, VERSIONS } from "../data/launcherData";

type Props = {
  selectedVersion: string; setSelectedVersion: (v: string) => void;
  account: Account | null; enabledMods: Record<string, boolean>;
  launching: boolean; onLaunch: (v: string) => void; setTab: (t: Tab) => void;
};

// Built-in offline fallback Steve texture (64x64 data URI) so 3D canvas ALWAYS renders even offline
const DEFAULT_STEVE_DATA = "https://minecraft.net";

export function RightInspector({ selectedVersion, account, enabledMods }: Props) {
  const ver = VERSIONS.find((v) => v.id === selectedVersion) ?? VERSIONS[0];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<SkinViewer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [skinUrl, setSkinUrl] = useState<string>(DEFAULT_STEVE_DATA);
  const [slim, setSlim] = useState(false);
  const [skinMsg, setSkinMsg] = useState("");

  useEffect(() => {
    if (!canvasRef.current) return;
    const viewer = new SkinViewer({
      canvas: canvasRef.current,
      width: 210,
      height: 220,
      skin: skinUrl,
    });
    viewer.fov = 45;
    viewer.zoom = 0.85;
    viewer.animation = new WalkingAnimation();
    viewer.animation.speed = 0.55;
    viewerRef.current = viewer;
    return () => viewer.dispose();
  }, []);

  useEffect(() => {
    if (viewerRef.current) {
      viewerRef.current.loadSkin(skinUrl, { model: slim ? "slim" : "default" }).catch(() => {});
    }
  }, [skinUrl, slim]);

  useEffect(() => {
    if (account?.uuid) {
      setSkinUrl(`https://crafatar.com{account.uuid}`);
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
    <aside className="w-64 bg-[#141519] border-l border-white/[0.07] p-4 flex flex-col justify-between shrink-0">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">3D Player Model</span>
          <button
            onClick={() => setSlim(!slim)}
            className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/10 text-slate-300 transition"
          >
            {slim ? "Slim (Alex)" : "Classic (Steve)"}
          </button>
        </div>

        <div className={`h-60 rounded-2xl bg-gradient-to-b ${ver.gradient} border border-white/10 p-2 flex flex-col items-center justify-between relative overflow-hidden`}>
          <div className="w-full flex justify-between items-center px-1 text-[9px] font-black text-white/80 z-10">
            <span>{account ? account.username : "DRAG TO ROTATE"}</span>
            <RotateCw className="w-3 h-3 text-white/50" />
          </div>

          <canvas ref={canvasRef} className="cursor-grab active:cursor-grabbing my-auto" />
        </div>

        <input ref={fileInputRef} type="file" accept="image/png" onChange={handleFileChange} className="hidden" />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition active:scale-95"
        >
          <Upload className="w-3.5 h-3.5 text-[var(--t-light)]" /> Change Skin (.PNG)
        </button>
        {skinMsg && <div className="text-[10px] text-center text-slate-400 leading-tight">{skinMsg}</div>}
      </div>

      <div className="space-y-2 pt-3 border-t border-white/[0.07]">
        <div className="text-xs font-extrabold text-white">{ver.label}</div>
        <p className="text-[11px] text-slate-400 leading-relaxed">{ver.desc}</p>
        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-slate-400 font-semibold">Profile Stack</span>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-white/[0.07] text-[10px] font-bold text-slate-200">Fabric</span>
            {enabledMods.sodium && <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold text-slate-200">Sodium</span>}
          </div>
        </div>
      </div>
    </aside>
  );
}
