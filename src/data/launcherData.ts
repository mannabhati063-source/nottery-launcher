export type Account = { username: string; uuid: string; access_token: string };
export type Tab = "PLAY" | "MODS" | "FRIENDS" | "SETTINGS";
export type ProgressState = { stage: string; percent: number };
export type CosmeticsState = { halo: boolean; cape: boolean; wings: boolean };
export type LoaderType = "fabric" | "quilt" | "forge" | "neoforge" | "vanilla";

export const LOADERS: { id: LoaderType; label: string }[] = [
  { id: "fabric", label: "Fabric" },
  { id: "quilt", label: "Quilt" },
  { id: "forge", label: "Forge" },
  { id: "neoforge", label: "NeoForge" },
  { id: "vanilla", label: "Vanilla" },
];

export type Theme = {
  name: string;
  primary: string;
  light: string;
  dark: string;
  rgb: string;
  surface: string;
  panel: string;
  modIndex: number;
};

export const THEMES: Theme[] = [
  { name: "CRIMSON", primary: "#E11D48", light: "#FB7185", dark: "#9F1239", rgb: "225,29,72",   surface: "#120D10", panel: "#191216", modIndex: 0 },
  { name: "LUNAR",   primary: "#E4E4E7", light: "#FFFFFF", dark: "#A1A1AA", rgb: "228,228,231", surface: "#111114", panel: "#17171B", modIndex: 4 },
  { name: "ARCTIC",  primary: "#0EA5E9", light: "#38BDF8", dark: "#0369A1", rgb: "14,165,233",  surface: "#0C1218", panel: "#121A22", modIndex: 1 },
  { name: "NEBULA",  primary: "#8B5CF6", light: "#A78BFA", dark: "#5B21B6", rgb: "139,92,246",  surface: "#110D18", panel: "#181322", modIndex: 2 },
  { name: "EMERALD", primary: "#10B981", light: "#34D399", dark: "#047857", rgb: "16,185,129",  surface: "#0B1411", panel: "#111D19", modIndex: 3 },
  { name: "AMBER",   primary: "#F59E0B", light: "#FBBF24", dark: "#B45309", rgb: "245,158,11",  surface: "#15110B", panel: "#1D1810", modIndex: 5 },
  { name: "SAKURA",  primary: "#EC4899", light: "#F472B6", dark: "#9D174D", rgb: "236,72,153",  surface: "#150D12", panel: "#1E131A", modIndex: 6 },
];

export const VERSIONS = [
  { id: "1.21.11", label: "Nottery 1.21.11", sub: "Mounts of Mayhem", tag: "CLIENT + FPS", gradient: "from-rose-600/35 via-red-950/50 to-[#141519]", desc: "Full Nottery Client mod, Sodium, Lithium & glass ClickGUI." },
  { id: "1.21.4",  label: "Nottery 1.21.4",  sub: "Garden Awakens",   tag: "CLIENT + FPS", gradient: "from-amber-500/30 via-orange-950/50 to-[#141519]", desc: "Full Nottery Client mod with crisp hit registration & Sodium." },
  { id: "1.21.1",  label: "Nottery 1.21.1",  sub: "Tricky Trials",    tag: "CLIENT + FPS", gradient: "from-emerald-500/30 via-teal-950/50 to-[#141519]", desc: "Full Nottery Client mod with maximum mod compatibility." },
  { id: "1.20.4",  label: "Minecraft 1.20.4", sub: "Trails & Tales",  tag: "UNIVERSAL",    gradient: "from-sky-500/30 via-blue-950/50 to-[#141519]", desc: "Classic modern PvP & SMP release with multi-loader support." },
  { id: "1.18.2",  label: "Minecraft 1.18.2", sub: "Caves & Cliffs",  tag: "UNIVERSAL",    gradient: "from-indigo-500/30 via-slate-900/50 to-[#141519]", desc: "Popular modded & SMP version for Fabric, Forge & Quilt." },
  { id: "1.8.9",   label: "Minecraft 1.8.9",  sub: "Legacy PvP",      tag: "CLASSIC PVP",  gradient: "from-purple-500/30 via-zinc-900/50 to-[#141519]", desc: "Classic 1.8 combat release for Forge or Vanilla." },
];

export const SERVERS = [
  { name: "Main Menu", ip: "" },
  { name: "Hypixel", ip: "mc.hypixel.net" },
  { name: "Minemen", ip: "na.minemen.club" },
];

export const COMPANION_MODS = [
  { id: "sodium", name: "Sodium", desc: "Massive FPS & rendering boost", tag: "FPS" },
  { id: "lithium", name: "Lithium", desc: "Physics & tick optimization", tag: "PERF" },
  { id: "viafabric", name: "ViaFabricPlus", desc: "Join 1.8.9 - 1.21.11 servers", tag: "PVP" },
  { id: "iris", name: "Iris Shaders", desc: "Modern shader support", tag: "VISUAL" },
];
