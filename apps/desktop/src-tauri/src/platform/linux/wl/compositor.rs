use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::OnceLock;
use tauri::Manager;

use crate::domain::CompositorBinding;

static WTYPE_PATH: OnceLock<Option<PathBuf>> = OnceLock::new();

pub fn wtype_path() -> Option<&'static PathBuf> {
    WTYPE_PATH.get().and_then(|p| p.as_ref())
}

enum Compositor {
    Gnome,
    Kde,
    Sway,
    Hyprland,
    Cosmic,
    Unknown(String),
}

pub fn deploy_trigger_script(app: &tauri::AppHandle) {
    if let Err(err) = deploy_trigger_script_inner(app) {
        log::error!("Failed to deploy trigger script: {err}");
    }
    deploy_wtype(app);
}

fn deploy_trigger_script_inner(app: &tauri::AppHandle) -> Result<(), String> {
    let resource_path = app
        .path()
        .resolve(
            "resources/trigger-hotkey.sh",
            tauri::path::BaseDirectory::Resource,
        )
        .map_err(|err| format!("Failed to resolve trigger-hotkey.sh resource: {err}"))?;

    if !resource_path.exists() {
        return Err(format!(
            "Bundled trigger-hotkey.sh not found at {}",
            resource_path.display()
        ));
    }

    let dest = trigger_script_path(app)?;
    let config_dir = dest.parent().ok_or("Invalid script dest path")?;
    fs::create_dir_all(config_dir).map_err(|err| format!("Failed to create config dir: {err}"))?;

    fs::copy(&resource_path, &dest)
        .map_err(|err| format!("Failed to copy trigger script: {err}"))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&dest, fs::Permissions::from_mode(0o755))
            .map_err(|err| format!("Failed to set script permissions: {err}"))?;
    }

    log::info!("Deployed trigger script to {}", dest.display());
    Ok(())
}

fn deploy_wtype(_app: &tauri::AppHandle) {
    let resolved = Command::new("which")
        .arg("wtype")
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| PathBuf::from(String::from_utf8_lossy(&o.stdout).trim().to_string()))
        .filter(|p| p.exists());

    if let Some(ref path) = resolved {
        log::info!("Found wtype at {}", path.display());
    } else {
        log::warn!("wtype not found in PATH — install it for Sway/Hyprland input simulation");
    }

    let _ = WTYPE_PATH.set(resolved);
}

fn trigger_script_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|err| format!("Failed to get config dir: {err}"))?;
    Ok(config_dir.join("trigger-hotkey.sh"))
}

fn detect_compositor() -> Compositor {
    if let Ok(desktop) = std::env::var("XDG_CURRENT_DESKTOP") {
        let lower = desktop.to_lowercase();
        if lower.contains("gnome") {
            return Compositor::Gnome;
        }
        if lower.contains("kde") {
            return Compositor::Kde;
        }
        if lower.contains("sway") {
            return Compositor::Sway;
        }
        if lower.contains("hyprland") {
            return Compositor::Hyprland;
        }
        if lower.contains("cosmic") {
            return Compositor::Cosmic;
        }
    }

    if let Ok(output) = Command::new("sh")
        .arg("-c")
        .arg("ps -e -o comm= 2>/dev/null")
        .output()
    {
        let procs = String::from_utf8_lossy(&output.stdout).to_lowercase();
        if procs.contains("gnome-shell") || procs.contains("mutter") {
            return Compositor::Gnome;
        }
        if procs.contains("kwin") || procs.contains("plasmashell") {
            return Compositor::Kde;
        }
        if procs.lines().any(|l| l.trim() == "sway") {
            return Compositor::Sway;
        }
        if procs.lines().any(|l| l.trim() == "hyprland") {
            return Compositor::Hyprland;
        }
        if procs.lines().any(|l| l.trim() == "cosmic-comp") {
            return Compositor::Cosmic;
        }
    }

    Compositor::Unknown(std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default())
}

pub fn sync_compositor_hotkeys(
    app: &tauri::AppHandle,
    bindings: &[CompositorBinding],
) -> Result<(), String> {
    let script_path = trigger_script_path(app)?;
    if !script_path.exists() {
        return Err("Trigger script not deployed yet".into());
    }

    let compositor = detect_compositor();
    match compositor {
        Compositor::Gnome => sync_gnome(&script_path, bindings),
        Compositor::Kde => sync_kde(&script_path, bindings),
        Compositor::Sway => sync_sway(&script_path, bindings),
        Compositor::Hyprland => sync_hyprland(&script_path, bindings),
        Compositor::Cosmic => sync_cosmic(&script_path, bindings),
        Compositor::Unknown(name) => {
            log::warn!("Unknown compositor '{name}', skipping hotkey sync");
            Ok(())
        }
    }
}

// --- Key translation ---

fn classify_key(key: &str) -> Option<(&'static str, bool)> {
    let lower = key.to_lowercase();
    // WebKitGTK reports the Super key as OSLeft/OSRight in KeyboardEvent.code
    if lower.starts_with("meta") || lower.starts_with("os") {
        Some(("super", true))
    } else if lower.starts_with("control") {
        Some(("ctrl", true))
    } else if lower.starts_with("shift") {
        Some(("shift", true))
    } else if lower.starts_with("alt") || lower.starts_with("option") {
        Some(("alt", true))
    } else {
        None
    }
}

fn extract_non_modifier_key(key: &str) -> String {
    let lower = key.to_lowercase();
    if lower.starts_with("key") && key.len() > 3 {
        return key[3..].to_lowercase();
    }
    if lower.starts_with("digit") && key.len() > 5 {
        return key[5..].to_string();
    }
    lower
}

fn keys_to_gnome_binding(keys: &[String]) -> String {
    let mut modifiers = Vec::new();
    let mut non_mod = String::new();

    for key in keys {
        if let Some((name, _)) = classify_key(key) {
            let gnome_mod = match name {
                "super" => "<Super>",
                "ctrl" => "<Ctrl>",
                "shift" => "<Shift>",
                "alt" => "<Alt>",
                _ => continue,
            };
            if !modifiers.contains(&gnome_mod) {
                modifiers.push(gnome_mod);
            }
        } else {
            non_mod = extract_non_modifier_key(key);
        }
    }

    format!("{}{}", modifiers.join(""), non_mod)
}

fn keys_to_sway_binding(keys: &[String]) -> String {
    let mut parts = Vec::new();

    for key in keys {
        if let Some((name, _)) = classify_key(key) {
            let sway_mod = match name {
                "super" => "Mod4",
                "ctrl" => "Control",
                "shift" => "Shift",
                "alt" => "Mod1",
                _ => continue,
            };
            if !parts.contains(&sway_mod.to_string()) {
                parts.push(sway_mod.to_string());
            }
        } else {
            parts.push(extract_non_modifier_key(key));
        }
    }

    parts.join("+")
}

fn keys_to_hyprland_binding(keys: &[String]) -> (String, String) {
    let mut modifiers = Vec::new();
    let mut non_mod = String::new();

    for key in keys {
        if let Some((name, _)) = classify_key(key) {
            let hypr_mod = match name {
                "super" => "SUPER",
                "ctrl" => "CTRL",
                "shift" => "SHIFT",
                "alt" => "ALT",
                _ => continue,
            };
            if !modifiers.contains(&hypr_mod.to_string()) {
                modifiers.push(hypr_mod.to_string());
            }
        } else {
            non_mod = extract_non_modifier_key(key);
        }
    }

    (modifiers.join(" "), non_mod)
}

// --- GNOME ---

const GNOME_KEYBINDING_BASE: &str = "org.gnome.settings-daemon.plugins.media-keys";
const GNOME_CUSTOM_SCHEMA: &str = "org.gnome.settings-daemon.plugins.media-keys.custom-keybinding";
const GNOME_CUSTOM_PREFIX: &str =
    "/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings";
const VOQUILL_KEYBINDING_TAG: &str = "voquill-";

fn read_gsettings_string_list(schema: &str, key: &str) -> Result<Vec<String>, String> {
    let output = Command::new("gsettings")
        .arg("get")
        .arg(schema)
        .arg(key)
        .output()
        .map_err(|err| format!("gsettings get failed: {err}"))?;

    if !output.status.success() {
        return Ok(vec![]);
    }

    let raw = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if raw == "@as []" || raw.is_empty() {
        return Ok(vec![]);
    }

    Ok(raw
        .trim_start_matches('[')
        .trim_end_matches(']')
        .split(',')
        .map(|s| s.trim().trim_matches('\'').trim_matches('"').to_string())
        .filter(|s| !s.is_empty())
        .collect())
}

fn write_gsettings_string_list(schema: &str, key: &str, values: &[String]) -> Result<(), String> {
    let formatted: Vec<String> = values.iter().map(|v| format!("'{v}'")).collect();
    let list = format!("[{}]", formatted.join(", "));

    let status = Command::new("gsettings")
        .arg("set")
        .arg(schema)
        .arg(key)
        .arg(&list)
        .status()
        .map_err(|err| format!("gsettings set failed: {err}"))?;

    if !status.success() {
        return Err("gsettings set returned non-zero".into());
    }
    Ok(())
}

fn gsettings_set_custom_keybinding(
    dconf_path: &str,
    property: &str,
    value: &str,
) -> Result<(), String> {
    let schema_with_path = format!("{GNOME_CUSTOM_SCHEMA}:{dconf_path}");
    let status = Command::new("gsettings")
        .arg("set")
        .arg(&schema_with_path)
        .arg(property)
        .arg(value)
        .status()
        .map_err(|err| format!("gsettings set custom keybinding failed: {err}"))?;

    if !status.success() {
        return Err(format!(
            "gsettings set {property} on {dconf_path} returned non-zero"
        ));
    }
    Ok(())
}

fn has_non_modifier_key(keys: &[String]) -> bool {
    keys.iter().any(|k| classify_key(k).is_none())
}

fn sanitize_action_for_path(action_name: &str) -> String {
    action_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '-'
            }
        })
        .collect()
}

fn sync_gnome(script_path: &Path, bindings: &[CompositorBinding]) -> Result<(), String> {
    let existing_list = read_gsettings_string_list(GNOME_KEYBINDING_BASE, "custom-keybindings")?;

    let user_paths: Vec<String> = existing_list
        .into_iter()
        .filter(|p| !p.contains(VOQUILL_KEYBINDING_TAG))
        .collect();

    let mut new_paths = user_paths;
    let mut synced = 0;
    for binding in bindings {
        if binding.keys.is_empty() {
            continue;
        }
        if !has_non_modifier_key(&binding.keys) {
            log::warn!(
                "Skipping GNOME binding for '{}': modifier-only combos are not supported by compositor shortcuts",
                binding.action_name
            );
            continue;
        }
        let dconf_path = format!(
            "{GNOME_CUSTOM_PREFIX}/{VOQUILL_KEYBINDING_TAG}{}/",
            sanitize_action_for_path(&binding.action_name)
        );
        let gnome_binding = keys_to_gnome_binding(&binding.keys);
        let command = format!("{} {}", script_path.display(), binding.action_name);

        gsettings_set_custom_keybinding(
            &dconf_path,
            "name",
            &format!("Voquill {}", binding.action_name),
        )?;
        gsettings_set_custom_keybinding(&dconf_path, "command", &command)?;
        gsettings_set_custom_keybinding(&dconf_path, "binding", &gnome_binding)?;

        if !new_paths.contains(&dconf_path) {
            new_paths.push(dconf_path);
        }
        synced += 1;
    }

    write_gsettings_string_list(GNOME_KEYBINDING_BASE, "custom-keybindings", &new_paths)?;
    log::info!("Synced {synced} GNOME compositor hotkeys");
    Ok(())
}

// --- Sway ---

fn sync_sway(script_path: &Path, bindings: &[CompositorBinding]) -> Result<(), String> {
    let config_dir = config_home().join("sway");
    if !config_dir.exists() {
        log::info!("Sway config dir not found, skipping hotkey sync");
        return Ok(());
    }

    let include_path = config_dir.join("voquill-hotkeys");
    let mut content = String::from("# Auto-generated by Voquill. Do not edit.\n");

    for binding in bindings {
        if binding.keys.is_empty() {
            continue;
        }
        if !has_non_modifier_key(&binding.keys) {
            log::warn!(
                "Skipping Sway binding for '{}': modifier-only combos are not supported",
                binding.action_name
            );
            continue;
        }
        let sway_keys = keys_to_sway_binding(&binding.keys);
        content.push_str(&format!(
            "bindsym {} exec {} {}\n",
            sway_keys,
            script_path.display(),
            binding.action_name,
        ));
    }

    fs::write(&include_path, &content)
        .map_err(|err| format!("Failed to write sway hotkeys: {err}"))?;

    let _ = Command::new("swaymsg").arg("reload").output();
    log::info!("Synced {} Sway compositor hotkeys", bindings.len());
    Ok(())
}

// --- Hyprland ---

fn sync_hyprland(script_path: &Path, bindings: &[CompositorBinding]) -> Result<(), String> {
    let config_dir = config_home().join("hypr");
    if !config_dir.exists() {
        log::info!("Hyprland config dir not found, skipping hotkey sync");
        return Ok(());
    }

    let include_path = config_dir.join("voquill-hotkeys.conf");
    let mut content = String::from("# Auto-generated by Voquill. Do not edit.\n");

    for binding in bindings {
        if binding.keys.is_empty() {
            continue;
        }
        if !has_non_modifier_key(&binding.keys) {
            log::warn!(
                "Skipping Hyprland binding for '{}': modifier-only combos are not supported",
                binding.action_name
            );
            continue;
        }
        let (mods, key) = keys_to_hyprland_binding(&binding.keys);
        content.push_str(&format!(
            "bind = {}, {}, exec, {} {}\n",
            mods,
            key,
            script_path.display(),
            binding.action_name,
        ));
    }

    fs::write(&include_path, &content)
        .map_err(|err| format!("Failed to write hyprland hotkeys: {err}"))?;

    let _ = Command::new("hyprctl").arg("reload").output();
    log::info!("Synced {} Hyprland compositor hotkeys", bindings.len());
    Ok(())
}

// --- KDE Plasma ---
//
// KDE Plasma 6 uses kglobalaccel for global shortcuts. For .desktop-file-based
// shortcuts (external commands), the required setup is:
//
// 1. A .desktop file in ~/.local/share/applications/ with X-KDE-Shortcuts
// 2. A [services][filename.desktop] entry in kglobalshortcutsrc
// 3. kbuildsycoca6 to update the KDE service cache
// 4. kglobalaccel restart to load the new service shortcuts
//
// The X-KDE-Shortcuts field is what tells KDE this .desktop file participates
// in global shortcuts. Without it, kglobalaccel ignores the service entry.

const KDE_DESKTOP_PREFIX: &str = "voquill-hotkey-";

fn keys_to_kde_binding(keys: &[String]) -> String {
    let mut modifiers = Vec::new();
    let mut non_mod = String::new();

    for key in keys {
        if let Some((name, _)) = classify_key(key) {
            let kde_mod = match name {
                "super" => "Meta",
                "ctrl" => "Ctrl",
                "shift" => "Shift",
                "alt" => "Alt",
                _ => continue,
            };
            if !modifiers.contains(&kde_mod.to_string()) {
                modifiers.push(kde_mod.to_string());
            }
        } else {
            non_mod = extract_non_modifier_key(key);
            if non_mod.len() == 1 {
                non_mod = non_mod.to_uppercase();
            } else {
                // KDE uses PascalCase for special keys (e.g. "Space", "Escape")
                let mut chars = non_mod.chars();
                non_mod = match chars.next() {
                    Some(c) => c.to_uppercase().to_string() + chars.as_str(),
                    None => non_mod,
                };
            }
        }
    }

    if modifiers.is_empty() {
        non_mod
    } else {
        format!("{}+{}", modifiers.join("+"), non_mod)
    }
}

fn kwriteconfig_cmd() -> &'static str {
    static CACHED: OnceLock<&'static str> = OnceLock::new();
    CACHED.get_or_init(|| {
        if Command::new("kwriteconfig6")
            .arg("--help")
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status()
            .is_ok()
        {
            "kwriteconfig6"
        } else {
            "kwriteconfig5"
        }
    })
}

fn sync_kde(script_path: &Path, bindings: &[CompositorBinding]) -> Result<(), String> {
    let apps_dir = data_home().join("applications");
    fs::create_dir_all(&apps_dir)
        .map_err(|err| format!("Failed to create applications dir: {err}"))?;

    let kwriteconfig = kwriteconfig_cmd();
    let shortcuts_rc = config_home().join("kglobalshortcutsrc");

    // Clean up old Voquill desktop files and their [services] entries
    if let Ok(entries) = fs::read_dir(&apps_dir) {
        for entry in entries.flatten() {
            if let Some(name) = entry.file_name().to_str() {
                if name.starts_with(KDE_DESKTOP_PREFIX) && name.ends_with(".desktop") {
                    let _ = fs::remove_file(entry.path());
                }
            }
        }
    }

    // Remove old [services] groups from kglobalshortcutsrc
    if let Ok(content) = fs::read_to_string(&shortcuts_rc) {
        for line in content.lines() {
            if line.starts_with("[services][")
                && line.ends_with(']')
                && line.contains(KDE_DESKTOP_PREFIX)
            {
                // Extract the nested group name: [services][name.desktop] -> name.desktop
                let inner = &line["[services][".len()..line.len() - 1];
                let _ = Command::new(kwriteconfig)
                    .args(["--file", "kglobalshortcutsrc"])
                    .arg("--group")
                    .arg("services")
                    .arg("--group")
                    .arg(inner)
                    .args(["--key", "_launch", "--delete"])
                    .status();
            }
        }
    }

    let mut synced = 0;
    for binding in bindings {
        if binding.keys.is_empty() {
            continue;
        }
        if !has_non_modifier_key(&binding.keys) {
            log::warn!(
                "Skipping KDE binding for '{}': modifier-only combos are not supported",
                binding.action_name
            );
            continue;
        }

        let kde_shortcut = keys_to_kde_binding(&binding.keys);
        let desktop_name = format!(
            "{KDE_DESKTOP_PREFIX}{}.desktop",
            sanitize_action_for_path(&binding.action_name)
        );
        let friendly = format!("Voquill {}", binding.action_name);

        // Write .desktop file with X-KDE-Shortcuts so KDE recognises it
        let desktop_path = apps_dir.join(&desktop_name);
        let desktop_content = format!(
            "[Desktop Entry]\n\
             Type=Application\n\
             Name={friendly}\n\
             Exec={script} {action}\n\
             NoDisplay=true\n\
             X-KDE-Shortcuts={shortcut}\n",
            action = binding.action_name,
            script = script_path.display(),
            shortcut = kde_shortcut,
        );
        fs::write(&desktop_path, &desktop_content)
            .map_err(|err| format!("Failed to write KDE desktop file: {err}"))?;

        // Register in [services] section of kglobalshortcutsrc
        let _ = Command::new(kwriteconfig)
            .args(["--file", "kglobalshortcutsrc"])
            .arg("--group")
            .arg("services")
            .arg("--group")
            .arg(&desktop_name)
            .arg("--key")
            .arg("_launch")
            .arg(&kde_shortcut)
            .status();

        synced += 1;
    }

    // Rebuild sycoca cache so KDE resolves the new .desktop files
    if Command::new("kbuildsycoca6")
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .status()
        .is_err()
    {
        let _ = Command::new("kbuildsycoca5")
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status();
    }

    // Restart kglobalaccel so it loads the new service shortcuts.
    // It auto-relaunches via D-Bus activation on next use.
    let _ = Command::new("kquitapp6")
        .arg("kglobalaccel6")
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .status();

    log::info!("Synced {synced} KDE compositor hotkeys");
    Ok(())
}

// --- Cosmic ---
//
// Cosmic stores custom shortcuts as a RON map at
// ~/.config/cosmic/com.system76.CosmicSettings.Shortcuts/v1/custom
//
// The file is a HashMap<Binding, Action> where Binding has (modifiers, key,
// description) fields and Action includes Spawn(String) for running commands.
// cosmic-config watches the file via inotify, so changes apply without an
// explicit reload. The same file holds shortcuts configured via cosmic-settings'
// UI, so we preserve entries whose description doesn't match our Voquill prefix.

const VOQUILL_COSMIC_MARKER: &str = "description: Some(\"Voquill ";

fn cosmic_shortcuts_file() -> PathBuf {
    config_home()
        .join("cosmic")
        .join("com.system76.CosmicSettings.Shortcuts")
        .join("v1")
        .join("custom")
}

fn keys_to_cosmic_binding(keys: &[String]) -> (Vec<String>, String) {
    let mut modifiers: Vec<String> = Vec::new();
    let mut non_mod = String::new();

    for key in keys {
        if let Some((name, _)) = classify_key(key) {
            let cosmic_mod = match name {
                "super" => "Super",
                "ctrl" => "Ctrl",
                "shift" => "Shift",
                "alt" => "Alt",
                _ => continue,
            };
            if !modifiers.contains(&cosmic_mod.to_string()) {
                modifiers.push(cosmic_mod.to_string());
            }
        } else {
            non_mod = extract_non_modifier_key(key);
        }
    }

    (modifiers, non_mod)
}

fn escape_ron_string(s: &str) -> String {
    s.replace('\\', "\\\\").replace('"', "\\\"")
}

/// Split a RON map body (the content between `{` and `}`) into individual entries.
/// Tracks `()`, `[]`, `{}`, and `""` (with backslash escapes) to find top-level commas.
fn split_cosmic_entries(body: &str) -> Vec<String> {
    let mut entries = Vec::new();
    let mut start = 0usize;
    let mut depth: u32 = 0;
    let mut in_string = false;
    let mut escape = false;
    let bytes = body.as_bytes();

    for (i, &b) in bytes.iter().enumerate() {
        if escape {
            escape = false;
            continue;
        }
        if in_string {
            match b {
                b'\\' => escape = true,
                b'"' => in_string = false,
                _ => {}
            }
            continue;
        }
        match b {
            b'"' => in_string = true,
            b'(' | b'[' | b'{' => depth += 1,
            b')' | b']' | b'}' => depth = depth.saturating_sub(1),
            b',' if depth == 0 => {
                let entry = body[start..i].trim();
                if !entry.is_empty() {
                    entries.push(entry.to_string());
                }
                start = i + 1;
            }
            _ => {}
        }
    }

    let tail = body[start..].trim();
    if !tail.is_empty() {
        entries.push(tail.to_string());
    }
    entries
}

fn sync_cosmic(script_path: &Path, bindings: &[CompositorBinding]) -> Result<(), String> {
    let shortcut_file = cosmic_shortcuts_file();
    let parent = shortcut_file
        .parent()
        .ok_or("Invalid cosmic shortcut path")?;
    fs::create_dir_all(parent)
        .map_err(|err| format!("Failed to create cosmic shortcut dir: {err}"))?;

    let preserved: Vec<String> = if shortcut_file.exists() {
        let content = fs::read_to_string(&shortcut_file).unwrap_or_default();
        let trimmed = content.trim();
        let body = trimmed.trim_start_matches('{').trim_end_matches('}');
        split_cosmic_entries(body)
            .into_iter()
            .filter(|e| !e.contains(VOQUILL_COSMIC_MARKER))
            .collect()
    } else {
        Vec::new()
    };

    let mut all_entries = preserved;
    let mut synced = 0;
    for binding in bindings {
        if binding.keys.is_empty() {
            continue;
        }
        if !has_non_modifier_key(&binding.keys) {
            log::warn!(
                "Skipping Cosmic binding for '{}': modifier-only combos are not supported",
                binding.action_name
            );
            continue;
        }
        let (mods, key) = keys_to_cosmic_binding(&binding.keys);
        let command = format!("{} {}", script_path.display(), binding.action_name);
        let description = format!("Voquill {}", binding.action_name);
        all_entries.push(format!(
            "(modifiers: [{mods}], key: \"{key}\", description: Some(\"{desc}\")): Spawn(\"{cmd}\")",
            mods = mods.join(", "),
            key = escape_ron_string(&key),
            desc = escape_ron_string(&description),
            cmd = escape_ron_string(&command),
        ));
        synced += 1;
    }

    let content = if all_entries.is_empty() {
        String::from("{}\n")
    } else {
        let body = all_entries
            .iter()
            .map(|e| format!("    {e}"))
            .collect::<Vec<_>>()
            .join(",\n");
        format!("{{\n{body},\n}}\n")
    };

    fs::write(&shortcut_file, &content)
        .map_err(|err| format!("Failed to write cosmic shortcuts: {err}"))?;

    log::info!("Synced {synced} Cosmic compositor hotkeys");
    Ok(())
}

fn data_home() -> PathBuf {
    if let Ok(xdg) = std::env::var("XDG_DATA_HOME") {
        return PathBuf::from(xdg);
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home).join(".local/share");
    }
    PathBuf::from("/tmp")
}

fn config_home() -> PathBuf {
    if let Ok(xdg) = std::env::var("XDG_CONFIG_HOME") {
        return PathBuf::from(xdg);
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home).join(".config");
    }
    PathBuf::from("/tmp")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn keys(codes: &[&str]) -> Vec<String> {
        codes.iter().map(|code| code.to_string()).collect()
    }

    #[test]
    fn webkitgtk_super_keys_are_modifiers() {
        for code in ["OSLeft", "OSRight", "MetaLeft", "MetaRight"] {
            let combo = keys(&["ControlLeft", code, "KeyD"]);
            assert_eq!(keys_to_gnome_binding(&combo), "<Ctrl><Super>d");
            assert_eq!(keys_to_sway_binding(&combo), "Control+Mod4+d");
            assert_eq!(
                keys_to_hyprland_binding(&combo),
                ("CTRL SUPER".to_string(), "d".to_string())
            );
        }
    }

    #[test]
    fn super_only_combo_has_no_non_modifier_key() {
        assert!(!has_non_modifier_key(&keys(&["ControlLeft", "OSLeft"])));
    }
}
