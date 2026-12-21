export type Tab = "PLAY" | "MODS" | "FRIENDS" | "SETTINGS";
export type Account = { username: string; uuid: string };
export const VERSIONS = [
  { id: "1.21.11", label: "Nottery 1.21.11", sub: "Latest Update", tag: "NEW", desc: "Full 3D Halo, Cape & Wings, glass ClickGUI, and low-latency PvP HUD.", gradient: "from-amber-500/40 via-orange-600/20 to-[#141519]" },
  { id: "1.21.4", label: "Nottery 1.21.4", sub: "Garden Awakens", tag: "SMOOTH", desc: "Crisp hit registration, smooth chunk loading, and bundled Sodium + Lithium.", gradient: "from-slate-300/35 via-zinc-500/20 to-[#141519]" },
  { id: "1.21.1", label: "Nottery 1.21.1", sub: "Tricky Trials • FPS", tag: "BEST FPS", desc: "Maximum FPS PvP profile with ViaFabricPlus 1.8-1.21 support.", gradient: "from-rose-500/20 via-zinc-800/40 to-[#141519]" },
];
export const SERVERS = [{ name: "Main Menu", ip: "" }, { name: "Hypixel", ip: "mc.hypixel.net" }, { name: "Minemen", ip: "na.minemen.club" }];
export const COMPANION_MODS = [
  { id: "sodium", name: "Sodium", tag: "FPS", desc: "Modern rendering engine & FPS boost" },
  { id: "lithium", name: "Lithium", tag: "TICK", desc: "Game physics & tick optimizations" },
  { id: "viafabric", name: "ViaFabricPlus", tag: "1.8-1.21", desc: "Join 1.8.9 - 1.21.11 servers" },
  { id: "iris", name: "Iris Shaders", tag: "VISUAL", desc: "Lightweight PvP shaders" },
];
export const THEMES = [
  { name: "CRIMSON", primary: "#E11D48", light: "#FB7185", dark: "#9F1239", rgb: "225,29,72",   modIndex: 0 },
  { name: "ARCTIC",  primary: "#38BDF8", light: "#7DD3FC", dark: "#0284C7", rgb: "56,189,248",  modIndex: 1 },
  { name: "NEBULA",  primary: "#A855F7", light: "#C084FC", dark: "#7E22CE", rgb: "168,85,247",  modIndex: 2 },
  { name: "EMERALD", primary: "#10B981", light: "#34D399", dark: "#047857", rgb: "16,185,129",  modIndex: 3 },
  { name: "LUNAR",   primary: "#E4E4E7", light: "#FFFFFF", dark: "#A1A1AA", rgb: "228,228,231", modIndex: 4 },
  { name: "AMBER",   primary: "#D97706", light: "#F59E0B", dark: "#92400E", rgb: "217,119,6",   modIndex: 5 },
  { name: "SAKURA",  primary: "#F472B6", light: "#F9A8D4", dark: "#BE185D", rgb: "244,114,182", modIndex: 6 },
  { name: "INFERNO", primary: "#F97316", light: "#FB923C", dark: "#C2410C", rgb: "249,115,22",  modIndex: 7 },
  { name: "ROYAL",   primary: "#CA8A04", light: "#EAB308", dark: "#854D0E", rgb: "202,138,4",   modIndex: 8 },
  { name: "VOLT",    primary: "#65A30D", light: "#84CC16", dark: "#3F6212", rgb: "101,163,13",  modIndex: 9 },
  { name: "ABYSS",   primary: "#14B8A6", light: "#2DD4BF", dark: "#0F766E", rgb: "20,184,166",  modIndex: 10 },
  { name: "GHOST",   primary: "#64748B", light: "#94A3B8", dark: "#334155", rgb: "100,116,139", modIndex: 11 },
];
