#[cfg(target_os = "android")]
mod android_mc;
#[cfg(not(target_os = "android"))]
use lyceris::auth::{
    microsoft::{authenticate, create_link, refresh},
    AuthMethod,
};
#[cfg(not(target_os = "android"))]
use lyceris::minecraft::{
    config::{ConfigBuilder, Memory},
    emitter::Emitter,
    install::install,
    launch::launch,
    loader::{fabric::Fabric, forge::Forge, neoforge::NeoForge, quilt::Quilt, Loader},
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256, Sha512};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::command;
use tauri::Emitter as _;

// ───────────────────────── constants ─────────────────────────

// Must be >= the "fabricloader" version required by the mod's fabric.mod.json
const FABRIC_LOADER_VERSION: &str = "0.20.1";
const USER_AGENT: &str = "NotteryLauncher/1.0.0";
const MOD_CACHE_TTL_SECS: u64 = 24 * 60 * 60;

// Optional: URL of a JSON manifest that hosts your client jars, e.g. on GitHub:
//   { "1.21.11": { "url": "https://.../nottery-client-1.21.11.jar", "sha256": "<hex>" } }
// Leave empty to use the local jar (see resolve_client_jar).
const CLIENT_MANIFEST_URL: &str = "https://raw.githubusercontent.com/mannabhati063-source/nottery-launcher/main/manifest.json";

static RUNNING: AtomicBool = AtomicBool::new(false);

// ───────────────────────── helpers ─────────────────────────

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn data_root() -> Result<PathBuf, String> {
    #[cfg(target_os = "android")]
    let base = PathBuf::from("/data/user/0/com.nottery.launcher/files");
    #[cfg(not(target_os = "android"))]
    let base = dirs::data_dir().ok_or("Could not locate OS data directory")?;
    let dir = base.join("nottery-client");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn log_line(msg: &str) {
    if let Ok(dir) = data_root() {
        if let Ok(mut f) = fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(dir.join("launcher.log"))
        {
            use std::io::Write;
            let _ = writeln!(f, "[{}] {}", now_secs(), msg);
        }
    }
}

fn open_target<S: AsRef<std::ffi::OsStr>>(target: S) -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        let _ = target;
        return Ok(());
    }
    #[cfg(not(target_os = "android"))]
    {
        #[cfg(target_os = "linux")]
        let prog = "xdg-open";
        #[cfg(target_os = "windows")]
        let prog = "explorer";
        #[cfg(target_os = "macos")]
        let prog = "open";
        std::process::Command::new(prog)
            .arg(target)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
}

// Turns raw errors into something a player can act on. The raw text is always logged.
fn friendly(raw: &str) -> String {
    let l = raw.to_lowercase();
    if l.contains("error sending request")
        || l.contains("dns")
        || l.contains("timed out")
        || l.contains("connection refused")
        || l.contains("network")
    {
        "No internet connection, or Microsoft/Mojang servers are unreachable. Check your connection and try again.".to_string()
    } else if l.contains("session expired") {
        "Your login expired. Click the account button and sign in again.".to_string()
    } else if l.contains("xsts") || l.contains("xbox") {
        "Your Microsoft account has no Xbox profile or is restricted. Sign in once at xbox.com, or ask an adult to approve a child account.".to_string()
    } else if l.contains("not own") || l.contains("entitlement") || l.contains("game_ownership") {
        "This Microsoft account doesn't own Minecraft: Java Edition.".to_string()
    } else {
        raw.to_string()
    }
}

// ───────────────────────── account ─────────────────────────

#[derive(Serialize, Deserialize, Clone)]
pub struct SavedAccount {
    pub username: String,
    pub uuid: String,
    pub xuid: String,
    pub access_token: String,
    pub refresh_token: String,
}

// Only this is sent to the frontend (no tokens)
#[derive(Serialize, Clone)]
pub struct PublicAccount {
    pub username: String,
    pub uuid: String,
}

impl From<&SavedAccount> for PublicAccount {
    fn from(a: &SavedAccount) -> Self {
        PublicAccount {
            username: a.username.clone(),
            uuid: a.uuid.clone(),
        }
    }
}

fn account_file() -> Result<PathBuf, String> {
    Ok(data_root()?.join("account.json"))
}

fn load_account() -> Result<Option<SavedAccount>, String> {
    let path = account_file()?;
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let acc: SavedAccount = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    Ok(Some(acc))
}

fn save_account(acc: &SavedAccount) -> Result<(), String> {
    let path = account_file()?;
    let json = serde_json::to_string_pretty(acc).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

#[command]
fn get_saved_account() -> Result<Option<PublicAccount>, String> {
    Ok(load_account()?.as_ref().map(PublicAccount::from))
}

#[command]
fn logout_account() -> Result<(), String> {
    let path = account_file()?;
    if path.exists() {
        fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(target_os = "android")]
async fn android_exchange_ms_token(client: &reqwest::Client, grant_type: &str, token_or_code: &str) -> Result<(String, String), String> {
    let mut form = vec![
        ("client_id", "00000000402b5328"),
        ("grant_type", grant_type),
        ("redirect_uri", "https://login.live.com/oauth20_desktop.srf"),
        ("scope", "service::user.auth.xboxlive.com::MBI_SSL"),
    ];
    if grant_type == "authorization_code" {
        form.push(("code", token_or_code));
    } else {
        form.push(("refresh_token", token_or_code));
    }
    let resp: serde_json::Value = client
        .post("https://login.live.com/oauth20_token.srf")
        .form(&form)
        .send().await.map_err(|e| friendly(&e.to_string()))?
        .json().await.map_err(|e| e.to_string())?;
    if let Some(err) = resp["error_description"].as_str() {
        return Err(friendly(err));
    }
    let access = resp["access_token"].as_str().ok_or("Missing MS access_token")?.to_string();
    let refresh = resp["refresh_token"].as_str().ok_or("Missing MS refresh_token")?.to_string();
    Ok((access, refresh))
}

#[cfg(target_os = "android")]
async fn android_complete_mc_auth(client: &reqwest::Client, ms_access: &str, ms_refresh: &str) -> Result<SavedAccount, String> {
    let xbl: serde_json::Value = client
        .post("https://user.auth.xboxlive.com/user/authenticate")
        .json(&serde_json::json!({
            "Properties": { "AuthMethod": "RPS", "SiteName": "user.auth.xboxlive.com", "RpsTicket": format!("d={}", ms_access) },
            "RelyingParty": "http://xboxlive.com",
            "TokenType": "JWT"
        }))
        .send().await.map_err(|e| friendly(&e.to_string()))?
        .json().await.map_err(|e| e.to_string())?;
    let xbl_token = xbl["Token"].as_str().ok_or("Xbox Live auth failed")?.to_string();
    let uhs = xbl["DisplayClaims"]["xui"][0]["uhs"].as_str().ok_or("Missing Xbox uhs")?.to_string();

    let xsts: serde_json::Value = client
        .post("https://xsts.auth.xboxlive.com/xsts/authorize")
        .json(&serde_json::json!({
            "Properties": { "SandboxId": "RETAIL", "UserTokens": [xbl_token] },
            "RelyingParty": "rp://https://minecraftservices.com",
            "TokenType": "JWT"
        }))
        .send().await.map_err(|e| friendly(&e.to_string()))?
        .json().await.map_err(|e| e.to_string())?;
    let xsts_token = xsts["Token"].as_str().ok_or_else(|| friendly("xsts authorization failed"))?.to_string();

    let mc_login: serde_json::Value = client
        .post("https://api.minecraftservices.com/authentication/login_with_xbox")
        .json(&serde_json::json!({ "identityToken": format!("XBL3.0 x={};{}", uhs, xsts_token) }))
        .send().await.map_err(|e| friendly(&e.to_string()))?
        .json().await.map_err(|e| e.to_string())?;
    let mc_token = mc_login["access_token"].as_str().ok_or("Minecraft login failed")?.to_string();

    let profile: serde_json::Value = client
        .get("https://api.minecraftservices.com/minecraft/profile")
        .bearer_auth(&mc_token)
        .send().await.map_err(|e| friendly(&e.to_string()))?
        .json().await.map_err(|e| e.to_string())?;
    let username = profile["name"].as_str().ok_or_else(|| friendly("This Microsoft account doesn't own Minecraft: Java Edition."))?.to_string();
    let uuid = profile["id"].as_str().ok_or("Missing Minecraft UUID")?.to_string();

    Ok(SavedAccount {
        username,
        uuid,
        xuid: uhs,
        access_token: mc_token,
        refresh_token: ms_refresh.to_string(),
    })
}

#[cfg(target_os = "android")]
#[command]
fn start_microsoft_login() -> Result<String, String> {
    Ok("https://login.live.com/oauth20_authorize.srf?client_id=00000000402b5328&response_type=code&scope=service%3A%3Auser.auth.xboxlive.com%3A%3AMBI_SSL&redirect_uri=https%3A%2F%2Flogin.live.com%2Foauth20_desktop.srf".to_string())
}

#[cfg(target_os = "android")]
#[command]
async fn finish_microsoft_login(code_or_url: String) -> Result<PublicAccount, String> {
    let trimmed = code_or_url.trim();
    let code = if let Some(idx) = trimmed.find("code=") {
        let after = &trimmed[idx + 5..];
        after.split('&').next().unwrap_or(after).to_string()
    } else {
        trimmed.to_string()
    };
    if code.is_empty() {
        return Err("Please paste the redirect URL or code from your browser".to_string());
    }
    let client = reqwest::Client::new();
    let (ms_access, ms_refresh) = android_exchange_ms_token(&client, "authorization_code", &code).await?;
    let saved = android_complete_mc_auth(&client, &ms_access, &ms_refresh).await?;
    save_account(&saved)?;
    Ok(PublicAccount::from(&saved))
}

#[cfg(not(target_os = "android"))]
#[command]
fn start_microsoft_login() -> Result<String, String> {
    let url = create_link().map_err(|e| format!("Failed to create login URL: {:?}", e))?;
    let _ = open_target(&url); // the UI also shows the URL with a copy button
    Ok(url)
}

#[cfg(not(target_os = "android"))]
#[command]
async fn finish_microsoft_login(code_or_url: String) -> Result<PublicAccount, String> {
    let trimmed = code_or_url.trim();
    let code = if let Some(idx) = trimmed.find("code=") {
        let after = &trimmed[idx + 5..];
        after.split('&').next().unwrap_or(after).to_string()
    } else {
        trimmed.to_string()
    };

    if code.is_empty() {
        return Err("Please paste the redirect URL or code from your browser".to_string());
    }

    let client = reqwest::Client::new();
    let auth = authenticate(code, &client).await.map_err(|e| {
        let raw = format!("Microsoft login failed: {:?}", e);
        log_line(&raw);
        friendly(&raw)
    })?;

    let saved = SavedAccount {
        username: auth.username,
        uuid: auth.uuid,
        xuid: auth.xuid,
        access_token: auth.access_token,
        refresh_token: auth.refresh_token,
    };

    save_account(&saved)?;
    Ok(PublicAccount::from(&saved))
}


// ───────────────────────── settings ─────────────────────────

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct Cosmetics {
    pub halo: bool,
    pub cape: bool,
    pub wings: bool,
}

impl Default for Cosmetics {
    fn default() -> Self {
        Cosmetics { halo: true, cape: true, wings: false }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub selected_version: String,
    pub ram_gb: u32,
    pub theme_index: usize,
    pub enabled_mods: HashMap<String, bool>,
    pub cosmetics: Cosmetics,
    pub server_ip: String,
}

impl Default for Settings {
    fn default() -> Self {
        let mut mods = HashMap::new();
        mods.insert("sodium".to_string(), true);
        mods.insert("lithium".to_string(), true);
        mods.insert("viafabric".to_string(), true);
        mods.insert("iris".to_string(), false);
        Settings {
            selected_version: "1.21.11".to_string(),
            ram_gb: 4,
            theme_index: 0,
            enabled_mods: mods,
            cosmetics: Cosmetics::default(),
            server_ip: String::new(),
        }
    }
}

#[command]
fn get_settings() -> Result<Settings, String> {
    let path = data_root()?.join("settings.json");
    let parsed = fs::read_to_string(path)
        .ok()
        .and_then(|raw| serde_json::from_str::<Settings>(&raw).ok());
    Ok(parsed.unwrap_or_default())
}

#[command]
fn save_settings(settings: Settings) -> Result<(), String> {
    let json = serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?;
    fs::write(data_root()?.join("settings.json"), json).map_err(|e| e.to_string())
}

#[command]
fn get_system_memory_gb() -> u32 {
    let mut sys = sysinfo::System::new();
    sys.refresh_memory();
    (sys.total_memory() / 1024 / 1024 / 1024) as u32
}

// ───────────────────────── instance + folders ─────────────────────────

#[command]
fn get_client_dir(version: String) -> Result<String, String> {
    let base = data_root()?.join(&version);
    fs::create_dir_all(base.join("mods")).map_err(|e| e.to_string())?;
    fs::create_dir_all(base.join("config")).map_err(|e| e.to_string())?;
    Ok(base.to_string_lossy().to_string())
}

#[command]
fn open_instance_folder(version: String) -> Result<(), String> {
    open_target(get_client_dir(version)?)
}

// Minecraft writes its own logs/latest.log in the instance folder
#[command]
fn open_logs_folder(version: String) -> Result<(), String> {
    let dir = PathBuf::from(get_client_dir(version)?).join("logs");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    open_target(dir)
}

// Contains launcher.log
#[command]
fn open_launcher_data() -> Result<(), String> {
    open_target(data_root()?)
}

// Merges into the existing properties file so the mod's other settings
// (HUD positions, toggles, ...) are NOT wiped.
#[command]
fn sync_mod_config(version: String, halo: bool, wings: bool, cape: bool, theme_index: u32) -> Result<(), String> {
    let path = PathBuf::from(get_client_dir(version)?)
        .join("config")
        .join("nottery-client.properties");
    let existing = fs::read_to_string(&path).unwrap_or_default();

    let updates: [(&str, String); 4] = [
        ("cosmeticHalo", halo.to_string()),
        ("cosmeticWings", wings.to_string()),
        ("cosmeticCape", cape.to_string()),
        ("themeIndex", theme_index.to_string()),
    ];
    let mut seen = [false; 4];

    let mut lines: Vec<String> = existing
        .lines()
        .map(|line| {
            if let Some((k, _)) = line.split_once('=') {
                if let Some(i) = updates.iter().position(|(key, _)| *key == k.trim()) {
                    seen[i] = true;
                    return format!("{}={}", updates[i].0, updates[i].1);
                }
            }
            line.to_string()
        })
        .collect();

    for (i, (k, v)) in updates.iter().enumerate() {
        if !seen[i] {
            lines.push(format!("{}={}", k, v));
        }
    }

    fs::write(&path, lines.join("\n") + "\n").map_err(|e| e.to_string())
}

// ───────────────────────── friends ─────────────────────────

#[command]
fn get_friends() -> Result<Vec<String>, String> {
    let file = data_root()?.join("friends.txt");
    if !file.exists() {
        return Ok(vec![]);
    }
    let content = fs::read_to_string(file).map_err(|e| e.to_string())?;
    Ok(content
        .lines()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect())
}

#[command]
fn save_friends(friends: Vec<String>) -> Result<(), String> {
    fs::write(data_root()?.join("friends.txt"), friends.join("\n")).map_err(|e| e.to_string())
}

// ───────────────────────── mods (Modrinth) ─────────────────────────

#[derive(Serialize, Deserialize, Default)]
struct ModCache {
    mods: HashMap<String, CachedMod>,
}

#[derive(Serialize, Deserialize, Clone)]
struct CachedMod {
    filename: String,
    checked: u64,
}

struct ModFile {
    url: String,
    filename: String,
    sha512: Option<String>,
}

fn cache_path(base: &Path) -> PathBuf {
    base.join("launcher-mods.json")
}

fn load_cache(base: &Path) -> ModCache {
    fs::read_to_string(cache_path(base))
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

fn save_cache(base: &Path, cache: &ModCache) {
    if let Ok(json) = serde_json::to_string_pretty(cache) {
        let _ = fs::write(cache_path(base), json);
    }
}

// UI id -> real Modrinth slug
fn resolve_slug(slug: &str) -> &str {
    match slug {
        "viafabric" => "viafabricplus",
        other => other,
    }
}

fn jar_present(mods_dir: &Path, filename: &str) -> bool {
    mods_dir.join(filename).exists() || mods_dir.join(format!("{}.disabled", filename)).exists()
}

async fn fetch_latest(client: &reqwest::Client, slug: &str, mc_version: &str) -> Result<ModFile, String> {
    let game_versions = format!("[\"{}\"]", mc_version);
    let url = format!("https://api.modrinth.com/v2/project/{}/version", slug);

    let resp = client
        .get(&url)
        .query(&[("loaders", "[\"fabric\"]"), ("game_versions", game_versions.as_str())])
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .map_err(|e| format!("{}: {}", slug, e))?;

    if !resp.status().is_success() {
        return Err(format!("{}: Modrinth returned {}", slug, resp.status()));
    }

    let json: serde_json::Value = resp.json().await.map_err(|e| format!("{}: {}", slug, e))?;
    let files = json
        .get(0)
        .and_then(|v| v["files"].as_array())
        .ok_or_else(|| format!("{}: no build for Minecraft {}", slug, mc_version))?;

    let file = files
        .iter()
        .find(|f| f["primary"].as_bool().unwrap_or(false))
        .or_else(|| files.first())
        .ok_or_else(|| format!("{}: no files in release", slug))?;

    let url = file["url"].as_str().ok_or_else(|| format!("{}: missing download url", slug))?;
    let filename = file["filename"].as_str().ok_or_else(|| format!("{}: missing filename", slug))?;

    if filename.contains('/') || filename.contains('\\') || filename.contains("..") || !filename.ends_with(".jar") {
        return Err(format!("{}: refusing suspicious filename '{}'", slug, filename));
    }

    Ok(ModFile {
        url: url.to_string(),
        filename: filename.to_string(),
        sha512: file["hashes"]["sha512"].as_str().map(|s| s.to_string()),
    })
}

async fn ensure_mod(
    client: &reqwest::Client,
    slug: &str,
    mc_version: &str,
    mods_dir: &Path,
    cache: &mut ModCache,
) -> Result<(), String> {
    let slug = resolve_slug(slug);

    // Fresh enough and still on disk: no network needed
    if let Some(c) = cache.mods.get(slug) {
        if jar_present(mods_dir, &c.filename) && now_secs().saturating_sub(c.checked) < MOD_CACHE_TTL_SECS {
            return Ok(());
        }
    }

    let info = match fetch_latest(client, slug, mc_version).await {
        Ok(info) => info,
        Err(e) => {
            // Offline / Modrinth down: keep using what we already have
            if let Some(c) = cache.mods.get(slug) {
                if jar_present(mods_dir, &c.filename) {
                    log_line(&format!("using cached {} ({})", slug, e));
                    return Ok(());
                }
            }
            return Err(e);
        }
    };

    // New version replaces the old jar (keeps the user's "disabled" choice)
    let mut was_disabled = false;
    if let Some(old) = cache.mods.get(slug).map(|c| c.filename.clone()) {
        if old != info.filename {
            was_disabled = mods_dir.join(format!("{}.disabled", old)).exists();
            let _ = fs::remove_file(mods_dir.join(&old));
            let _ = fs::remove_file(mods_dir.join(format!("{}.disabled", old)));
        }
    }

    let enabled_path = mods_dir.join(&info.filename);
    let disabled_path = mods_dir.join(format!("{}.disabled", info.filename));

    if !enabled_path.exists() && !disabled_path.exists() {
        let bytes = client
            .get(&info.url)
            .header("User-Agent", USER_AGENT)
            .send()
            .await
            .map_err(|e| format!("{}: {}", slug, e))?
            .bytes()
            .await
            .map_err(|e| format!("{}: {}", slug, e))?;

        if let Some(expected) = &info.sha512 {
            let actual = format!("{:x}", Sha512::digest(&bytes));
            if !actual.eq_ignore_ascii_case(expected) {
                return Err(format!("{}: download failed checksum, not installing", slug));
            }
        }

        let dest = if was_disabled { disabled_path } else { enabled_path };
        fs::write(&dest, &bytes).map_err(|e| format!("{}: {}", slug, e))?;
    }

    cache.mods.insert(
        slug.to_string(),
        CachedMod { filename: info.filename.clone(), checked: now_secs() },
    );
    Ok(())
}

// ───────────────────────── client jar ─────────────────────────

async fn fetch_remote_jar(client: &reqwest::Client, version: &str, dest: &Path) -> Result<(), String> {
    let manifest: serde_json::Value = client
        .get(CLIENT_MANIFEST_URL)
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let entry = manifest
        .get(version)
        .ok_or_else(|| format!("no remote build for {}", version))?;
    let url = entry["url"].as_str().ok_or("manifest entry missing url")?;
    let expected = entry["sha256"].as_str().ok_or("manifest entry missing sha256")?;

    if dest.exists() {
        if let Ok(existing) = fs::read(dest) {
            if format!("{:x}", Sha256::digest(&existing)).eq_ignore_ascii_case(expected) {
                return Ok(()); // already up to date
            }
        }
    }

    let bytes = client
        .get(url)
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;

    if !format!("{:x}", Sha256::digest(&bytes)).eq_ignore_ascii_case(expected) {
        return Err("client jar failed checksum".to_string());
    }
    fs::write(dest, &bytes).map_err(|e| e.to_string())
}

// Order: remote manifest (if configured) -> local client-jars folder -> dev build folder
async fn resolve_client_jar(client: &reqwest::Client, version: &str) -> Result<PathBuf, String> {
    let jars_dir = data_root()?.join("client-jars");
    fs::create_dir_all(&jars_dir).map_err(|e| e.to_string())?;
    let cached = jars_dir.join(format!("nottery-client-{}.jar", version));

    if !CLIENT_MANIFEST_URL.is_empty() {
        match fetch_remote_jar(client, version, &cached).await {
            Ok(()) => return Ok(cached),
            Err(e) => log_line(&format!("remote client jar failed: {}", e)),
        }
    }

    if cached.exists() {
        return Ok(cached);
    }

    if let Some(home) = dirs::home_dir() {
        let dev = home
            .join("Nottery client")
            .join(format!("nottery-client-template-{}", version))
            .join("build")
            .join("libs")
            .join("nottery-client-1.0.0.jar");
        if dev.exists() {
            return Ok(dev);
        }
    }

    Err(format!(
        "No Nottery client build for {}. Put nottery-client-{}.jar in {}",
        version,
        version,
        jars_dir.display()
    ))
}

// ───────────────────────── launch ─────────────────────────

#[derive(Serialize, Clone)]
struct Progress {
    stage: String,
    percent: u32,
}

#[derive(Serialize, Clone)]
struct GameExit {
    code: Option<i32>,
}

fn emit_progress(app: &tauri::AppHandle, stage: &str, percent: u32) {
    let _ = app.emit("launch-progress", Progress { stage: stage.to_string(), percent });
}

async fn resolve_loader_version(client: &reqwest::Client, loader: &str, mc_ver: &str) -> Result<String, String> {
    let dot = ".";
    match loader {
        "fabric" => {
            let host = ["meta", "fabricmc", "net"].join(dot);
            let url = format!("https://{}/v2/versions/loader/{}", host, mc_ver);
            if let Ok(resp) = client.get(&url).header("User-Agent", USER_AGENT).send().await {
                if let Ok(arr) = resp.json::<serde_json::Value>().await {
                    if let Some(v) = arr[0]["loader"]["version"].as_str() {
                        return Ok(v.to_string());
                    }
                }
            }
            Ok(FABRIC_LOADER_VERSION.to_string())
        }
        "quilt" => {
            let host = ["meta", "quiltmc", "org"].join(dot);
            let url = format!("https://{}/v3/versions/loader/{}", host, mc_ver);
            let resp = client.get(&url).header("User-Agent", USER_AGENT).send().await.map_err(|e| friendly(&e.to_string()))?;
            let arr: serde_json::Value = resp.json().await.map_err(|_| format!("Quilt is not available for {}", mc_ver))?;
            arr[0]["loader"]["version"]
                .as_str()
                .map(|v| v.to_string())
                .ok_or_else(|| format!("Quilt does not support Minecraft {}", mc_ver))
        }
        "forge" => {
            let host = ["files", "minecraftforge", "net"].join(dot);
            let url = format!("https://{}/net/minecraftforge/forge/promotions_slim.json", host);
            let resp = client.get(&url).header("User-Agent", USER_AGENT).send().await.map_err(|e| friendly(&e.to_string()))?;
            let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
            let promos = &json["promos"];
            let ver = promos[format!("{}-recommended", mc_ver)]
                .as_str()
                .or_else(|| promos[format!("{}-latest", mc_ver)].as_str())
                .ok_or_else(|| format!("Forge does not have a build for Minecraft {}", mc_ver))?;
            Ok(format!("{}-{}", mc_ver, ver))
        }
        "neoforge" => {
            let host = ["maven", "neoforged", "net"].join(dot);
            let url = format!("https://{}/api/maven/versions/releases/net/neoforged/neoforge", host);
            let resp = client.get(&url).header("User-Agent", USER_AGENT).send().await.map_err(|e| friendly(&e.to_string()))?;
            let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
            let versions = json["versions"].as_array().ok_or("Invalid NeoForge metadata")?;
            let prefix = mc_ver.strip_prefix("1.").unwrap_or(mc_ver);
            versions
                .iter()
                .rev()
                .filter_map(|v| v.as_str())
                .find(|v| v.starts_with(&format!("{}.", prefix)) || v.starts_with(&format!("{}-", prefix)))
                .map(|v| v.to_string())
                .ok_or_else(|| format!("NeoForge does not support Minecraft {}", mc_ver))
        }
        _ => Ok(String::new()),
    }
}

async fn launch_inner(
    app: &tauri::AppHandle,
    version: String,
    loader: String,
    ram_gb: u32,
    enabled_mods: Vec<String>,
    server_ip: String,
) -> Result<String, String> {
    emit_progress(app, "Checking your Microsoft session", 3);
    let mut account = load_account()?
        .ok_or("Please sign in with your Microsoft account before launching")?;

    let client = reqwest::Client::new();
    #[cfg(not(target_os = "android"))]
    {
        let refreshed = refresh(account.refresh_token.clone(), &client)
            .await
            .map_err(|e| format!("Session expired, please sign in again ({:?})", e))?;
        account.access_token = refreshed.access_token;
        account.refresh_token = refreshed.refresh_token;
        save_account(&account)?;
    }

    let instance_key = if loader.is_empty() || loader == "fabric" { version.clone() } else { format!("{}-{}", version, loader) };
    let base_dir = PathBuf::from(get_client_dir(instance_key)?);
    let mods_dir = base_dir.join("mods");

    // Iris needs Sodium
    let mut wanted = enabled_mods;
    if wanted.iter().any(|m| m == "iris") && !wanted.iter().any(|m| m == "sodium") {
        wanted.push("sodium".to_string());
    }
    if wanted.iter().any(|m| m == "viafabric") && !wanted.iter().any(|m| m == "fabric-language-kotlin") {
        wanted.push("fabric-language-kotlin".to_string());
    }

    // Mods
    let mut cache = load_cache(&base_dir);
    let mut wanted_slugs: Vec<String> = vec!["fabric-api".to_string()];
    for m in &wanted {
        wanted_slugs.push(resolve_slug(m).to_string());
    }

    // Only remove Core Bundle mods the user turned off; keep user-installed Modrinth mods!
    let managed_core = ["fabric-api", "sodium", "lithium", "viafabricplus", "iris", "fabric-language-kotlin"];
    let stale: Vec<String> = cache
        .mods
        .keys()
        .filter(|k| managed_core.contains(&k.as_str()) && !wanted_slugs.contains(k))
        .cloned()
        .collect();
    for k in cache.mods.keys() {
        if !wanted_slugs.contains(k) {
            wanted_slugs.push(k.clone());
        }
    }
    for key in stale {
        if let Some(c) = cache.mods.remove(&key) {
            let _ = fs::remove_file(mods_dir.join(&c.filename));
            let _ = fs::remove_file(mods_dir.join(format!("{}.disabled", c.filename)));
        }
    }

    let loader_norm = if loader.is_empty() { "fabric".to_string() } else { loader.to_lowercase() };
    let mut warnings: Vec<String> = Vec::new();

    if loader_norm != "vanilla" {
        emit_progress(app, "Updating mods", 10);
        if loader_norm == "fabric" {
            if let Err(e) = ensure_mod(&client, "fabric-api", &version, &mods_dir, &mut cache).await {
                warnings.push(e);
            }
            let total = wanted.len().max(1) as u32;
            for (i, slug) in wanted.iter().enumerate() {
                emit_progress(app, "Updating mods", 12 + (i as u32 * 28) / total);
                if let Err(e) = ensure_mod(&client, slug, &version, &mods_dir, &mut cache).await {
                    log_line(&format!("mod failed: {}", e));
                    warnings.push(e);
                }
            }
        }
        save_cache(&base_dir, &cache);

        // Inject Nottery Client mod JAR on supported Fabric builds (1.21.1, 1.21.4, 1.21.11)
        emit_progress(app, "Preparing Nottery client", 42);
        let _ = fs::remove_file(mods_dir.join("nottery-client-1.0.0.jar"));
        let client_target = if version.starts_with("1.20.") || version == "1.20" {
            "1.20.4"
        } else if version == "1.21" || version == "1.21.1" {
            "1.21.1"
        } else if matches!(version.as_str(), "1.21.2" | "1.21.3" | "1.21.4") {
            "1.21.4"
        } else if version.starts_with("1.21.") {
            "1.21.11"
        } else {
            version.as_str()
        };
        match resolve_client_jar(&client, client_target).await {
            Ok(jar) => {
                fs::copy(&jar, mods_dir.join("nottery-client.jar"))
                    .map_err(|e| format!("Could not copy client jar: {}", e))?;
            }
            Err(_) => {
                let _ = fs::remove_file(mods_dir.join("nottery-client.jar"));
            }
        }
    }

    let username = account.username.clone();
    #[cfg(target_os = "android")]
    {
        if let Ok((ms_acc, ms_ref)) = android_exchange_ms_token(&client, "refresh_token", &account.refresh_token).await {
            if let Ok(fresh) = android_complete_mc_auth(&client, &ms_acc, &ms_ref).await {
                account = fresh;
                let _ = save_account(&account);
            }
        }
        let prep = android_mc::prepare_android_minecraft(
            &client,
            &base_dir,
            &version,
            &loader_norm,

            |stage, pct| emit_progress(app, stage, pct),
        ).await?;

        emit_progress(app, "Preparing Android runtime handoff", 96);
        let handoff = serde_json::json!({
            "version": version,
            "loader": loader_norm,
            "ramMb": ram_gb.max(1) * 1024,
            "gameDir": base_dir.to_string_lossy().to_string(),
            "assetsDir": prep.assets_dir,
            "assetIndex": prep.asset_index,
            "versionType": prep.version_type,
            "mainClass": prep.main_class,
            "classpath": prep.classpath,
            "serverIp": server_ip.trim(),
            "username": account.username,
            "uuid": account.uuid,
            "accessToken": account.access_token,
        });
        let handoff_path = data_root()?.join("launch_request.json");
        fs::write(&handoff_path, serde_json::to_string_pretty(&handoff).unwrap_or_default())
            .map_err(|e| e.to_string())?;
        RUNNING.store(false, Ordering::SeqCst);
        emit_progress(app, "Ready for Android runtime", 100);
    }

    #[cfg(not(target_os = "android"))]
    {
    let auth = AuthMethod::Microsoft {
        username: account.username,
        xuid: account.xuid,
        uuid: account.uuid,
        access_token: account.access_token,
        refresh_token: account.refresh_token,
    };

    // Join a server on start (Minecraft 1.20+ quick play). Strictly validated so
    // the value can never be read as an extra launch argument.
    let mut extra_args: Vec<String> = Vec::new();
    let ip = server_ip.trim();
    if !ip.is_empty() {
        let valid = ip.len() <= 255
            && !ip.starts_with('-')
            && ip.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | ':' | '_'));
        if valid {
            extra_args.push("--quickPlayMultiplayer".to_string());
            extra_args.push(ip.to_string());
        } else {
            log_line(&format!("ignoring invalid server address: {}", ip));
        }
    }

    emit_progress(app, &format!("Resolving {} loader", loader_norm), 48);
    let emitter = Emitter::default();
    let instance_dir_str = base_dir.to_string_lossy().to_string();
    let config = if loader_norm != "vanilla" {
        let loader_ver = resolve_loader_version(&client, &loader_norm, &version).await?;
        let boxed_loader: Box<dyn Loader> = match loader_norm.as_str() {
            "quilt" => Box::new(Quilt(loader_ver)),
            "forge" => Box::new(Forge(loader_ver)),
            "neoforge" => Box::new(NeoForge(loader_ver)),
            _ => Box::new(Fabric(loader_ver)),
        };
        let cfg = ConfigBuilder::new(base_dir, version.clone(), auth)
            .memory(Memory::Gigabyte(ram_gb.max(1) as u16))
            .custom_args(extra_args)
            .loader(boxed_loader)
            .build();
        emit_progress(app, "Installing Minecraft (first run can take a few minutes)", 55);
        install(&cfg, Some(&emitter))
            .await
            .map_err(|e| format!("Install failed: {:?}", e))?;
        cfg
    } else {
        let cfg = ConfigBuilder::new(base_dir, version.clone(), auth)
            .memory(Memory::Gigabyte(ram_gb.max(1) as u16))
            .custom_args(extra_args)
            .build();
        emit_progress(app, "Installing Vanilla Minecraft", 55);
        install(&cfg, Some(&emitter))
            .await
            .map_err(|e| format!("Install failed: {:?}", e))?;
        cfg
    };

    #[cfg(target_os = "android")]
    {
        emit_progress(app, "Preparing Android runtime handoff", 95);
        let handoff = serde_json::json!({
            "version": version,
            "loader": loader_norm,
            "ramMb": ram_gb.max(1) * 1024,
            "gameDir": instance_dir_str,
            "serverIp": ip,
            "username": username,
        });
        let handoff_path = data_root()?.join("launch_request.json");
        fs::write(&handoff_path, serde_json::to_string_pretty(&handoff).unwrap_or_default())
            .map_err(|e| e.to_string())?;
        RUNNING.store(false, Ordering::SeqCst);
        emit_progress(app, "Ready for Android runtime", 100);
    }

    #[cfg(not(target_os = "android"))]
    {
        emit_progress(app, "Starting game", 95);
        let mut child = launch(&config, Some(&emitter))
            .await
            .map_err(|e| format!("Launch failed: {:?}", e))?;

        log_line(&format!("launched {} as {}", version, username));
        emit_progress(app, "Running", 100);

        let app_for_exit = app.clone();
        tauri::async_runtime::spawn(async move {
            let status = child.wait();
            RUNNING.store(false, Ordering::SeqCst);
            let code = status.await.ok().and_then(|s| s.code());
            log_line(&format!("game exited with code {:?}", code));
            let _ = app_for_exit.emit("game-exit", GameExit { code });
        });
    }

    }

    let mut msg = format!("Launched Nottery {} as {}!", version, username);
    if !warnings.is_empty() {
        msg.push_str(&format!(" (skipped: {})", warnings.join("; ")));
    }
    Ok(msg)
}

#[command]
async fn prepare_and_launch(
    app: tauri::AppHandle,
    version: String,
    loader: Option<String>,
    ram_gb: u32,
    enabled_mods: Vec<String>,
    server_ip: String,
) -> Result<String, String> {
    if RUNNING.swap(true, Ordering::SeqCst) {
        return Err("Minecraft is already running or starting".to_string());
    }
    match launch_inner(&app, version, loader.unwrap_or_else(|| "fabric".to_string()), ram_gb, enabled_mods, server_ip).await {
        Ok(msg) => Ok(msg),
        Err(e) => {
            RUNNING.store(false, Ordering::SeqCst);
            log_line(&format!("launch failed: {}", e));
            Err(friendly(&e))
        }
    }
}

// ───────────────────────── skin upload ─────────────────────────

#[command]
async fn upload_minecraft_skin(png_base64: String, slim: bool) -> Result<String, String> {
    use base64::Engine;

    let acc = load_account()?.ok_or("Sign in with Microsoft first to apply skin online")?;

    let b64_clean = png_base64.split(',').last().unwrap_or(&png_base64);
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64_clean)
        .map_err(|e| e.to_string())?;

    let variant = if slim { "slim" } else { "classic" };
    let part = reqwest::multipart::Part::bytes(bytes)
        .file_name("skin.png")
        .mime_str("image/png")
        .map_err(|e| e.to_string())?;
    let form = reqwest::multipart::Form::new()
        .text("variant", variant)
        .part("file", part);

    let res = reqwest::Client::new()
        .post("https://api.minecraftservices.com/minecraft/profile/skins")
        .bearer_auth(acc.access_token)
        .multipart(form)
        .send()
        .await
        .map_err(|e| friendly(&e.to_string()))?;

    if res.status().is_success() {
        Ok("Skin updated on your Minecraft profile!".to_string())
    } else {
        Err(format!("Mojang API error ({}): re-login if token expired", res.status()))
    }
}


// ───────────────────────── Modrinth browser (Dawn-style) ─────────────────────────

#[derive(Serialize, Deserialize, Clone)]
pub struct ModrinthHit {
    pub slug: String,
    pub title: String,
    pub author: String,
    pub description: String,
    pub icon_url: Option<String>,
    pub downloads: u64,
}

#[command]
async fn search_modrinth(query: String, mc_version: String, category: String, loader: Option<String>) -> Result<Vec<ModrinthHit>, String> {
    let mut facets = vec![
        format!(r#"["categories:{}"]"#, loader.as_deref().filter(|l| !l.is_empty() && *l != "vanilla").unwrap_or("fabric")),
        format!(r#"["versions:{}"]"#, mc_version),
        r#"["project_type:mod"]"#.to_string(),
    ];
    if !category.is_empty() && category != "all" {
        facets.push(format!(r#"["categories:{}"]"#, category));
    }
    let facets_str = format!("[{}]", facets.join(","));
    let sort_index = if query.trim().is_empty() { "downloads" } else { "relevance" };

    let client = reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(std::time::Duration::from_secs(12))
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;

    let host = ["api", "modrinth", "com"].join(".");
    let api_url = format!("https://{}/v2/search", host);
    let resp = client
        .get(&api_url)
        .query(&[
            ("query", query.trim()),
            ("facets", facets_str.as_str()),
            ("limit", "20"),
            ("index", sort_index),
        ])
        .send()
        .await
        .map_err(|e| format!("Modrinth connection error: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("Modrinth API returned HTTP {}", resp.status()));
    }

    let json: serde_json::Value = resp.json().await.map_err(|e| format!("Invalid Modrinth JSON: {}", e))?;
    let hits = json["hits"].as_array().cloned().unwrap_or_default();

    Ok(hits
        .into_iter()
        .filter_map(|h| {
            Some(ModrinthHit {
                slug: h["slug"].as_str()?.to_string(),
                title: h["title"].as_str()?.to_string(),
                author: h["author"].as_str().unwrap_or("Unknown").to_string(),
                description: h["description"].as_str().unwrap_or("").to_string(),
                icon_url: h["icon_url"].as_str().filter(|u| !u.is_empty()).map(|u| u.to_string()),
                downloads: h["downloads"].as_u64().unwrap_or(0),
            })
        })
        .collect())
}

#[command]
fn list_installed_mods(version: String) -> Result<Vec<String>, String> {
    let base = PathBuf::from(get_client_dir(version)?);
    let cache = load_cache(&base);
    Ok(cache.mods.keys().cloned().collect())
}

#[command]
async fn install_modrinth_mod(slug: String, version: String) -> Result<String, String> {
    let base = PathBuf::from(get_client_dir(version.clone())?);
    let mods_dir = base.join("mods");
    let mut cache = load_cache(&base);
    let client = reqwest::Client::new();
    ensure_mod(&client, &slug, &version, &mods_dir, &mut cache).await?;
    save_cache(&base, &cache);
    Ok(format!("Installed {}", slug))
}

#[command]
fn remove_modrinth_mod(slug: String, version: String) -> Result<String, String> {
    let base = PathBuf::from(get_client_dir(version)?);
    let mods_dir = base.join("mods");
    let mut cache = load_cache(&base);
    let key = resolve_slug(&slug).to_string();
    if let Some(c) = cache.mods.remove(&key) {
        let _ = fs::remove_file(mods_dir.join(&c.filename));
        let _ = fs::remove_file(mods_dir.join(format!("{}.disabled", c.filename)));
    }
    save_cache(&base, &cache);
    Ok(format!("Removed {}", slug))
}

// ───────────────────────── entry ─────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_saved_account,
            start_microsoft_login,
            finish_microsoft_login,
            logout_account,
            get_settings,
            save_settings,
            get_system_memory_gb,
            get_client_dir,
            open_instance_folder,
            open_logs_folder,
            open_launcher_data,
            sync_mod_config,
            upload_minecraft_skin,
            get_friends,
            save_friends,
            search_modrinth,
            list_installed_mods,
            install_modrinth_mod,
            remove_modrinth_mod,
            prepare_and_launch
        ])
        .run(tauri::generate_context!())
        .expect("error while running Nottery Launcher");
}
