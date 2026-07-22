use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Serialize)]
pub struct VaultEntry {
    pub name: String,
    pub path: String,
    #[serde(rename = "isDirectory")]
    pub is_directory: bool,
}

fn canonicalize_vault_root(vault_root: &str) -> Result<PathBuf, String> {
    fs::canonicalize(vault_root).map_err(|e| format!("invalid vault root: {e}"))
}

/// Canonicalizes `candidate` and verifies it resolves inside `vault_root_canon`.
/// Used for paths that already exist on disk (read, write, delete, rename, move source).
fn resolve_existing_within_vault(vault_root_canon: &Path, candidate: &str) -> Result<PathBuf, String> {
    let resolved = fs::canonicalize(candidate).map_err(|e| format!("path not found: {e}"))?;
    ensure_within_vault(vault_root_canon, &resolved)?;
    Ok(resolved)
}

/// Verifies a not-yet-existing target (parent + new name) resolves inside `vault_root_canon`.
/// `parent_path` must already exist; `name` must be a single path component (no separators, no "..").
fn resolve_new_within_vault(
    vault_root_canon: &Path,
    parent_path: &str,
    name: &str,
) -> Result<PathBuf, String> {
    validate_simple_name(name)?;
    let parent_canon = resolve_existing_within_vault(vault_root_canon, parent_path)?;
    if !parent_canon.is_dir() {
        return Err("parent path is not a directory".to_string());
    }
    let target = parent_canon.join(name);
    ensure_within_vault(vault_root_canon, &target)?;
    Ok(target)
}

fn ensure_within_vault(vault_root_canon: &Path, candidate: &Path) -> Result<(), String> {
    if candidate.starts_with(vault_root_canon) {
        Ok(())
    } else {
        Err("path escapes vault root".to_string())
    }
}

fn validate_simple_name(name: &str) -> Result<(), String> {
    if name.is_empty() || name == "." || name == ".." {
        return Err("invalid name".to_string());
    }
    if name.contains('/') || name.contains('\\') || name.contains('\0') {
        return Err("name must not contain path separators".to_string());
    }
    Ok(())
}

fn entry_from_path(path: &Path) -> Result<VaultEntry, String> {
    let name = path
        .file_name()
        .ok_or_else(|| "path has no file name".to_string())?
        .to_string_lossy()
        .to_string();
    Ok(VaultEntry {
        name,
        path: path.to_string_lossy().to_string(),
        is_directory: path.is_dir(),
    })
}

#[tauri::command]
pub fn list_directory(vault_root: String, path: String) -> Result<Vec<VaultEntry>, String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let dir = resolve_existing_within_vault(&vault_root_canon, &path)?;
    if !dir.is_dir() {
        return Err("path is not a directory".to_string());
    }
    let mut entries = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        entries.push(entry_from_path(&entry.path())?);
    }
    entries.sort_by(|a, b| match (a.is_directory, b.is_directory) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });
    Ok(entries)
}

#[tauri::command]
pub fn read_file(vault_root: String, path: String) -> Result<String, String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let file = resolve_existing_within_vault(&vault_root_canon, &path)?;
    if !file.is_file() {
        return Err("path is not a file".to_string());
    }
    fs::read_to_string(&file).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn write_file(vault_root: String, path: String, content: String) -> Result<(), String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let file = resolve_existing_within_vault(&vault_root_canon, &path)?;
    if !file.is_file() {
        return Err("path is not a file".to_string());
    }
    fs::write(&file, content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_file(vault_root: String, parent_path: String, name: String) -> Result<String, String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let target = resolve_new_within_vault(&vault_root_canon, &parent_path, &name)?;
    if target.exists() {
        return Err("a file or directory with that name already exists".to_string());
    }
    fs::write(&target, "").map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_directory(
    vault_root: String,
    parent_path: String,
    name: String,
) -> Result<String, String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let target = resolve_new_within_vault(&vault_root_canon, &parent_path, &name)?;
    if target.exists() {
        return Err("a file or directory with that name already exists".to_string());
    }
    fs::create_dir(&target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn rename(vault_root: String, path: String, new_name: String) -> Result<String, String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let source = resolve_existing_within_vault(&vault_root_canon, &path)?;
    let parent = source
        .parent()
        .ok_or_else(|| "path has no parent".to_string())?;
    let target = resolve_new_within_vault(
        &vault_root_canon,
        &parent.to_string_lossy(),
        &new_name,
    )?;
    if target.exists() {
        return Err("a file or directory with that name already exists".to_string());
    }
    fs::rename(&source, &target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn move_entry(vault_root: String, path: String, new_parent_path: String) -> Result<String, String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let source = resolve_existing_within_vault(&vault_root_canon, &path)?;
    let name = source
        .file_name()
        .ok_or_else(|| "path has no file name".to_string())?
        .to_string_lossy()
        .to_string();
    let target = resolve_new_within_vault(&vault_root_canon, &new_parent_path, &name)?;
    if target.exists() {
        return Err("a file or directory with that name already exists".to_string());
    }
    if source.is_dir() && target.starts_with(&source) {
        return Err("cannot move a directory into itself".to_string());
    }
    fs::rename(&source, &target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn delete_entry(vault_root: String, path: String) -> Result<(), String> {
    let vault_root_canon = canonicalize_vault_root(&vault_root)?;
    let target = resolve_existing_within_vault(&vault_root_canon, &path)?;
    if target == vault_root_canon {
        return Err("cannot delete the vault root".to_string());
    }
    if target.is_dir() {
        fs::remove_dir_all(&target).map_err(|e| e.to_string())
    } else {
        fs::remove_file(&target).map_err(|e| e.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn list_directory_sorts_dirs_first_then_alphabetically() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        fs::write(dir.path().join("b.md"), "").unwrap();
        fs::write(dir.path().join("a.md"), "").unwrap();
        fs::create_dir(dir.path().join("z-folder")).unwrap();

        let entries = list_directory(root.clone(), root).unwrap();
        let names: Vec<&str> = entries.iter().map(|e| e.name.as_str()).collect();
        assert_eq!(names, vec!["z-folder", "a.md", "b.md"]);
    }

    #[test]
    fn read_and_write_file_round_trip() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let file_path = dir.path().join("note.md");
        fs::write(&file_path, "hello").unwrap();
        let file_path_str = file_path.to_string_lossy().to_string();

        assert_eq!(read_file(root.clone(), file_path_str.clone()).unwrap(), "hello");
        write_file(root.clone(), file_path_str.clone(), "updated".to_string()).unwrap();
        assert_eq!(read_file(root, file_path_str).unwrap(), "updated");
    }

    #[test]
    fn read_file_rejects_symlink_inside_vault_pointing_outside() {
        let vault_dir = tempdir().unwrap();
        let outside_dir = tempdir().unwrap();
        let root = vault_dir.path().to_string_lossy().to_string();
        let secret = outside_dir.path().join("secret.md");
        fs::write(&secret, "top secret").unwrap();
        let link = vault_dir.path().join("link.md");
        std::os::unix::fs::symlink(&secret, &link).unwrap();

        let err = read_file(root, link.to_string_lossy().to_string()).unwrap_err();
        assert_eq!(err, "path escapes vault root");
    }

    #[test]
    fn create_file_rejects_path_traversal_in_name() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let err = create_file(root.clone(), root, "../escape.md".to_string()).unwrap_err();
        assert!(err.contains("separators") || err.contains("invalid"));
    }

    #[test]
    fn create_file_rejects_escaping_vault_root_via_parent() {
        let vault_dir = tempdir().unwrap();
        let outside_dir = tempdir().unwrap();
        let root = vault_dir.path().to_string_lossy().to_string();
        let outside = outside_dir.path().to_string_lossy().to_string();

        let err = create_file(root, outside, "escape.md".to_string()).unwrap_err();
        assert_eq!(err, "path escapes vault root");
    }

    #[test]
    fn read_file_rejects_path_outside_vault_root() {
        let vault_dir = tempdir().unwrap();
        let outside_dir = tempdir().unwrap();
        let root = vault_dir.path().to_string_lossy().to_string();
        let outside_file = outside_dir.path().join("secret.md");
        fs::write(&outside_file, "top secret").unwrap();

        let err = read_file(root, outside_file.to_string_lossy().to_string()).unwrap_err();
        assert_eq!(err, "path escapes vault root");
    }

    #[test]
    fn create_directory_and_nested_file() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let sub_path = create_directory(root.clone(), root, "sub".to_string()).unwrap();
        let file_path = create_file(dir.path().to_string_lossy().to_string(), sub_path, "note.md".to_string()).unwrap();
        assert!(Path::new(&file_path).is_file());
    }

    #[test]
    fn rename_changes_name_within_same_parent() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let created = create_file(root.clone(), root.clone(), "old.md".to_string()).unwrap();
        let renamed = rename(root, created, "new.md".to_string()).unwrap();
        assert!(renamed.ends_with("new.md"));
        assert!(Path::new(&renamed).is_file());
    }

    #[test]
    fn move_entry_changes_parent_keeps_name() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let sub_path = create_directory(root.clone(), root.clone(), "sub".to_string()).unwrap();
        let created = create_file(root.clone(), root.clone(), "note.md".to_string()).unwrap();
        let moved = move_entry(root, created, sub_path).unwrap();
        assert!(moved.ends_with("note.md"));
        assert!(moved.contains("sub"));
    }

    #[test]
    fn move_entry_rejects_moving_directory_into_itself() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let sub_path = create_directory(root.clone(), root.clone(), "sub".to_string()).unwrap();
        let nested_path = create_directory(root.clone(), sub_path.clone(), "nested".to_string()).unwrap();
        let err = move_entry(root, sub_path, nested_path).unwrap_err();
        assert_eq!(err, "cannot move a directory into itself");
    }

    #[test]
    fn delete_entry_removes_file() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let created = create_file(root.clone(), root.clone(), "note.md".to_string()).unwrap();
        delete_entry(root, created.clone()).unwrap();
        assert!(!Path::new(&created).exists());
    }

    #[test]
    fn delete_entry_rejects_deleting_vault_root() {
        let dir = tempdir().unwrap();
        let root = dir.path().to_string_lossy().to_string();
        let err = delete_entry(root.clone(), root).unwrap_err();
        assert_eq!(err, "cannot delete the vault root");
    }
}
