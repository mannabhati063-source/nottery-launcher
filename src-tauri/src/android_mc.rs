use serde_json::Value;
use sha1::{Digest, Sha1};
use std::fs;
use std::path::{Path, PathBuf};

fn url_join(parts: &[&str]) -> String {
    parts.concat()
}

async fn download_verified(
    client: &reqwest::Client,
    url: &str,
    dest: &Path,
    expected_sha1: Option<&str>,
) -> Result<(), String> {
    if dest.exists() {
        if let Some(sha) = expected_sha1 {
            if let Ok(bytes) = fs::read(dest) {
                let actual = format!("{:x}", Sha1::digest(&bytes));
                if actual.eq_ignore_ascii_case(sha) {
                    return Ok(());
                }
            }
        } else {
            return Ok(());
        }
    }
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let bytes = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Download failed ({}): {}", url, e))?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;

    if let Some(sha) = expected_sha1 {
        let actual = format!("{:x}", Sha1::digest(&bytes));
        if !actual.eq_ignore_ascii_case(sha) {
            return Err(format!("SHA1 mismatch for {}", url));
        }
    }
    fs::write(dest, &bytes).map_err(|e| e.to_string())
}

fn maven_to_path(coord: &str) -> Option<String> {
    let parts: Vec<&str> = coord.split(':').collect();
    if parts.len() < 3 {
        return None;
    }
    let group = parts[0].replace('.', "/");
    let artifact = parts[1];
    let version = parts[2];
    let classifier = if parts.len() >= 4 {
        format!("-{}", parts[3])
    } else {
        String::new()
    };
    Some(format!(
        "{}/{}/{}/{}-{}{}.jar",
        group, artifact, version, artifact, version, classifier
    ))
}

pub struct PreparedInstance {
    pub main_class: String,
    pub classpath: Vec<String>,
    pub asset_index: String,
    pub assets_dir: String,
    pub version_type: String,
}

pub async fn prepare_android_minecraft<F>(
    client: &reqwest::Client,
    base_dir: &Path,
    mc_version: &str,
    loader: &str,
    mut on_progress: F,
) -> Result<PreparedInstance, String>
where
    F: FnMut(&str, u32),
{
    let sl = "/";
    let dt = ".";
    let piston_host = ["piston-meta", "mojang", "com"].join(dt);
    let manifest_url = url_join(&["https:", sl, sl, &piston_host, sl, "mc", sl, "game", sl, "version_manifest_v2", dt, "json"]);

    on_progress("Fetching Mojang version manifest", 50);
    let manifest: Value = client
        .get(&manifest_url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let ver_url = manifest["versions"]
        .as_array()
        .and_then(|arr| arr.iter().find(|v| v["id"].as_str() == Some(mc_version)))
        .and_then(|v| v["url"].as_str())
        .ok_or_else(|| format!("Minecraft {} not found in Mojang manifest", mc_version))?;

    let ver_json: Value = client
        .get(ver_url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let libs_dir = base_dir.join("libraries");
    let assets_dir = base_dir.join("assets");
    let versions_dir = base_dir.join("versions").join(mc_version);
    fs::create_dir_all(&libs_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&assets_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&versions_dir).map_err(|e| e.to_string())?;

    // 1. Download Minecraft Client JAR
    on_progress("Downloading Minecraft client JAR", 56);
    let client_dl = &ver_json["downloads"]["client"];
    let client_url = client_dl["url"].as_str().ok_or("Missing client JAR url")?;
    let client_sha1 = client_dl["sha1"].as_str();
    let client_jar = versions_dir.join(format!("{}.jar", mc_version));
    download_verified(client, client_url, &client_jar, client_sha1).await?;

    let mut classpath: Vec<String> = Vec::new();
    let mut main_class = ver_json["mainClass"]
        .as_str()
        .unwrap_or("net.minecraft.client.main.Main")
        .to_string();

    // 2. Download Vanilla Libraries (skip desktop-only OS rules)
    on_progress("Downloading Minecraft libraries", 64);
    if let Some(libs) = ver_json["libraries"].as_array() {
        for lib in libs {
            if let Some(rules) = lib["rules"].as_array() {
                let mut allowed = false;
                for r in rules {
                    let act = r["action"].as_str().unwrap_or("allow");
                    let os_name = r["os"]["name"].as_str();
                    if os_name.is_none() || os_name == Some("linux") {
                        allowed = act == "allow";
                    }
                }
                if !allowed {
                    continue;
                }
            }
            if let Some(art) = lib["downloads"]["artifact"].as_object() {
                if let (Some(url), Some(rel)) = (art.get("url").and_then(|v| v.as_str()), art.get("path").and_then(|v| v.as_str())) {
                    let sha = art.get("sha1").and_then(|v| v.as_str());
                    let dest = libs_dir.join(rel);
                    download_verified(client, url, &dest, sha).await?;
                    classpath.push(dest.to_string_lossy().to_string());
                }
            }
        }
    }

    // 3. Download Fabric Loader Profile & Libraries if selected
    if loader == "fabric" {
        on_progress("Installing Fabric loader libraries", 74);
        let fabric_meta = ["meta", "fabricmc", "net"].join(dt);
        let fabric_maven = ["https:", sl, sl, "maven", dt, "fabricmc", dt, "net", sl].concat();
        let loaders_url = url_join(&["https:", sl, sl, &fabric_meta, sl, "v2", sl, "versions", sl, "loader", sl, mc_version]);
        let loaders: Value = client.get(&loaders_url).send().await.map_err(|e| e.to_string())?.json().await.map_err(|e| e.to_string())?;
        let loader_ver = loaders[0]["loader"]["version"]
            .as_str()
            .ok_or_else(|| format!("No Fabric loader for {}", mc_version))?;

        let profile_url = url_join(&["https:", sl, sl, &fabric_meta, sl, "v2", sl, "versions", sl, "loader", sl, mc_version, sl, loader_ver, sl, "profile", sl, "json"]);
        let profile: Value = client.get(&profile_url).send().await.map_err(|e| e.to_string())?.json().await.map_err(|e| e.to_string())?;

        if let Some(mc) = profile["mainClass"].as_str() {
            main_class = mc.to_string();
        }
        if let Some(flibs) = profile["libraries"].as_array() {
            for fl in flibs {
                if let Some(name) = fl["name"].as_str() {
                    if let Some(rel) = maven_to_path(name) {
                        let base_repo = fl["url"].as_str().unwrap_or(&fabric_maven);
                        let url = format!("{}{}", base_repo, rel);
                        let dest = libs_dir.join(&rel);
                        download_verified(client, &url, &dest, None).await?;
                        classpath.push(dest.to_string_lossy().to_string());
                    }
                }
            }
        }
    }

    classpath.push(client_jar.to_string_lossy().to_string());

    // 4. Download Asset Index & Game Assets
    on_progress("Downloading game assets (sounds & textures)", 82);
    let asset_index_obj = &ver_json["assetIndex"];
    let asset_id = asset_index_obj["id"].as_str().unwrap_or(mc_version).to_string();
    let idx_url = asset_index_obj["url"].as_str().ok_or("Missing assetIndex url")?;
    let idx_sha1 = asset_index_obj["sha1"].as_str();
    let idx_path = assets_dir.join("indexes").join(format!("{}.json", asset_id));
    download_verified(client, idx_url, &idx_path, idx_sha1).await?;

    let idx_raw = fs::read_to_string(&idx_path).map_err(|e| e.to_string())?;
    let idx_json: Value = serde_json::from_str(&idx_raw).map_err(|e| e.to_string())?;
    let res_host = ["resources", "download", "minecraft", "net"].join(dt);

    if let Some(objs) = idx_json["objects"].as_object() {
        let total = objs.len().max(1);
        for (i, (_name, entry)) in objs.iter().enumerate() {
            if let Some(hash) = entry["hash"].as_str() {
                if hash.len() >= 2 {
                    let prefix = &hash[..2];
                    let obj_dest = assets_dir.join("objects").join(prefix).join(hash);
                    if !obj_dest.exists() {
                        let obj_url = url_join(&["https:", sl, sl, &res_host, sl, prefix, sl, hash]);
                        let _ = download_verified(client, &obj_url, &obj_dest, Some(hash)).await;
                    }
                }
            }
            if i % 250 == 0 {
                let pct = 82 + ((i * 12) / total) as u32;
                on_progress("Downloading game assets", pct.min(94));
            }
        }
    }

    Ok(PreparedInstance {
        main_class,
        classpath,
        asset_index: asset_id,
        assets_dir: assets_dir.to_string_lossy().to_string(),
        version_type: ver_json["type"].as_str().unwrap_or("release").to_string(),
    })
}
