use std::{
    collections::{BTreeMap, BTreeSet},
    fs::{self, File, Metadata, OpenOptions},
    io::{self, Read, Write},
    path::{Path, PathBuf},
    time::SystemTime,
};

use serde::{Deserialize, Serialize};
use tempfile::{Builder, TempDir};

const MANIFEST_NAME: &str = ".machberet-export.json";
const MANIFEST_LIMIT: u64 = 1024 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportWriteRequest {
    pub bundle_name: String,
    pub files: Vec<ExportFile>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportFile {
    pub relative_path: String,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportReceipt {
    pub directory: PathBuf,
    pub files: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cleanup_pending: Option<PathBuf>,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "camelCase")]
pub enum ExportError {
    InvalidBundleName,
    InvalidFilePath,
    DuplicateFilePath,
    InvalidBundle,
    FolderUnavailable,
    UnsafeDestination,
    DestinationChanged,
    FilesystemUnsupported,
    WriteFailed,
    RecoveryRequired { backup: PathBuf },
    UnsupportedPlatform,
}

#[derive(Deserialize, Serialize, PartialEq, Eq)]
struct ExportManifest {
    version: u8,
    revision: String,
    files: BTreeSet<String>,
}

#[derive(PartialEq, Eq)]
struct ExistingBundle {
    manifest: ExportManifest,
    file_stamps: BTreeMap<String, (u64, SystemTime)>,
}

pub fn write_selected_export(
    request: ExportWriteRequest,
    select_folder: impl FnOnce() -> Result<Option<PathBuf>, ExportError>,
    confirm_replace: impl FnOnce(&Path) -> bool,
) -> Result<Option<ExportReceipt>, ExportError> {
    let files = validated_files(&request)?;
    let Some(folder) = select_folder()? else {
        return Ok(None);
    };
    let parent = folder
        .canonicalize()
        .map_err(|_| ExportError::FolderUnavailable)?;
    if !parent.is_dir() {
        return Err(ExportError::FolderUnavailable);
    }
    let destination = parent.join(&request.bundle_name);
    let previous = inspect_destination(&destination)?;
    if previous.is_some() && !confirm_replace(&destination) {
        return Ok(None);
    }

    let staging = Builder::new()
        .prefix(".machberet-export-")
        .tempdir_in(&parent)
        .map_err(|_| ExportError::WriteFailed)?;
    let pending = staging.path().join("new");
    let revision = staging
        .path()
        .file_name()
        .ok_or(ExportError::WriteFailed)?
        .to_string_lossy()
        .into_owned();
    let manifest = ExportManifest {
        version: 1,
        revision,
        files,
    };
    stage_bundle(&pending, &request.files, &manifest)?;
    let cleanup_pending = publish(staging, &pending, &destination, previous.as_ref())?;

    Ok(Some(ExportReceipt {
        directory: destination,
        files: request
            .files
            .into_iter()
            .map(|file| file.relative_path)
            .collect(),
        cleanup_pending,
    }))
}

fn valid_component(name: &str) -> bool {
    if name.is_empty()
        || name.encode_utf16().count() > 240
        || name.starts_with('.')
        || name.ends_with(['.', ' '])
        || name
            .chars()
            .any(|ch| ch.is_control() || "/\\<>:\"|?*".contains(ch))
    {
        return false;
    }
    let stem = name
        .split('.')
        .next()
        .unwrap_or_default()
        .trim_end()
        .to_ascii_uppercase();
    !matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        && !["COM", "LPT"].iter().any(|prefix| {
            stem.strip_prefix(prefix).is_some_and(|suffix| {
                ["1", "2", "3", "4", "5", "6", "7", "8", "9", "¹", "²", "³"].contains(&suffix)
            })
        })
}

fn page_directory(name: &str) -> bool {
    name.strip_prefix("page-").is_some_and(|number| {
        number
            .parse::<u32>()
            .is_ok_and(|index| index > 0 && index.to_string() == number)
    })
}

fn file_role(path: &str) -> Option<(&str, bool)> {
    let (group, path) = match path.split_once('/') {
        Some((first, rest)) if page_directory(first) => (first, rest),
        _ => ("", path),
    };
    let (name, is_asset) = path
        .strip_prefix("assets/")
        .map_or((path, false), |name| (name, true));
    if !valid_component(name) {
        return None;
    }
    let (_, extension) = name.rsplit_once('.')?;
    match (is_asset, extension.to_ascii_lowercase().as_str()) {
        (true, "png") => Some((group, true)),
        (false, "md" | "html" | "pdf") => Some((group, false)),
        _ => None,
    }
}

fn validated_files(request: &ExportWriteRequest) -> Result<BTreeSet<String>, ExportError> {
    if !valid_component(&request.bundle_name) {
        return Err(ExportError::InvalidBundleName);
    }
    let mut normalized = BTreeSet::new();
    let mut paths = BTreeSet::new();
    let mut groups = BTreeMap::new();
    for file in &request.files {
        let (group, asset) = file_role(&file.relative_path).ok_or(ExportError::InvalidFilePath)?;
        if !normalized.insert(file.relative_path.to_lowercase()) {
            return Err(ExportError::DuplicateFilePath);
        }
        *groups.entry(group).or_insert(false) |= !asset;
        paths.insert(file.relative_path.clone());
    }
    if groups.is_empty()
        || groups.values().any(|has_document| !has_document)
        || (groups.len() > 1 && groups.contains_key(""))
    {
        return Err(ExportError::InvalidBundle);
    }
    Ok(paths)
}

fn points_elsewhere(metadata: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const REPARSE_POINT: u32 = 0x400;
        metadata.file_attributes() & REPARSE_POINT != 0
    }
    #[cfg(not(windows))]
    metadata.file_type().is_symlink()
}

fn inspect_destination(path: &Path) -> Result<Option<ExistingBundle>, ExportError> {
    match fs::symlink_metadata(path) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
        Ok(metadata) if metadata.is_dir() && !points_elsewhere(&metadata) => (),
        _ => return Err(ExportError::UnsafeDestination),
    }

    let metadata_path = path.join(MANIFEST_NAME);
    let manifest_metadata =
        fs::symlink_metadata(&metadata_path).map_err(|_| ExportError::UnsafeDestination)?;
    if !manifest_metadata.is_file()
        || points_elsewhere(&manifest_metadata)
        || manifest_metadata.len() > MANIFEST_LIMIT
    {
        return Err(ExportError::UnsafeDestination);
    }
    let manifest: ExportManifest = serde_json::from_reader(
        File::open(metadata_path)
            .map_err(|_| ExportError::UnsafeDestination)?
            .take(MANIFEST_LIMIT + 1),
    )
    .map_err(|_| ExportError::UnsafeDestination)?;
    if manifest.version != 1 || manifest.revision.is_empty() || manifest.files.is_empty() {
        return Err(ExportError::UnsafeDestination);
    }

    let mut file_stamps = BTreeMap::new();
    inspect_files(path, "", &mut file_stamps).map_err(|_| ExportError::UnsafeDestination)?;
    let recorded: BTreeSet<_> = file_stamps.keys().cloned().collect();
    if recorded != manifest.files {
        return Err(ExportError::UnsafeDestination);
    }
    Ok(Some(ExistingBundle {
        manifest,
        file_stamps,
    }))
}

fn inspect_files(
    directory: &Path,
    prefix: &str,
    stamps: &mut BTreeMap<String, (u64, SystemTime)>,
) -> io::Result<()> {
    for entry in fs::read_dir(directory)? {
        let entry = entry?;
        let name = entry
            .file_name()
            .into_string()
            .map_err(|_| io::ErrorKind::InvalidData)?;
        let metadata = fs::symlink_metadata(entry.path())?;
        if points_elsewhere(&metadata) {
            return Err(io::ErrorKind::InvalidData.into());
        }
        if prefix.is_empty() && name == MANIFEST_NAME && metadata.is_file() {
            continue;
        }
        let relative = format!("{prefix}{name}");
        if metadata.is_dir()
            && ((prefix.is_empty() && page_directory(&name))
                || (name == "assets"
                    && !prefix.starts_with("assets/")
                    && !prefix.ends_with("/assets/")))
        {
            let previous_count = stamps.len();
            inspect_files(&entry.path(), &format!("{relative}/"), stamps)?;
            if stamps.len() == previous_count {
                return Err(io::ErrorKind::InvalidData.into());
            }
            continue;
        }
        if !metadata.is_file() || file_role(&relative).is_none() {
            return Err(io::ErrorKind::InvalidData.into());
        }
        stamps.insert(relative, (metadata.len(), metadata.modified()?));
    }
    Ok(())
}

fn stage_bundle(
    directory: &Path,
    files: &[ExportFile],
    manifest: &ExportManifest,
) -> Result<(), ExportError> {
    fn write_new(path: &Path, bytes: &[u8]) -> io::Result<()> {
        let mut file = OpenOptions::new().write(true).create_new(true).open(path)?;
        file.write_all(bytes)?;
        file.sync_all()
    }

    let metadata = serde_json::to_vec(manifest).map_err(|_| ExportError::WriteFailed)?;
    if metadata.len() as u64 > MANIFEST_LIMIT {
        return Err(ExportError::InvalidBundle);
    }
    fs::create_dir(directory).map_err(|_| ExportError::WriteFailed)?;
    for file in files {
        if let Some((parent, _)) = file.relative_path.rsplit_once('/') {
            fs::create_dir_all(directory.join(parent)).map_err(|_| ExportError::WriteFailed)?;
        }
        write_new(&directory.join(&file.relative_path), &file.bytes)
            .map_err(|_| ExportError::WriteFailed)?;
    }
    write_new(&directory.join(MANIFEST_NAME), &metadata).map_err(|_| ExportError::WriteFailed)
}

fn publish(
    staging: TempDir,
    pending: &Path,
    destination: &Path,
    previous: Option<&ExistingBundle>,
) -> Result<Option<PathBuf>, ExportError> {
    let backup = staging.path().join("previous");
    if previous.is_some() {
        if !matches!(inspect_destination(destination), Ok(snapshot) if snapshot.as_ref() == previous)
        {
            return Err(ExportError::DestinationChanged);
        }
        renamore::rename_exclusive(destination, &backup).map_err(rename_error)?;
        // Recheck the confirmed bundle after moving it into the private staging directory.
        if !matches!(inspect_destination(&backup), Ok(snapshot) if snapshot.as_ref() == previous) {
            return restore(
                staging,
                &backup,
                destination,
                ExportError::DestinationChanged,
            );
        }
    }

    if let Err(error) = renamore::rename_exclusive(pending, destination) {
        if previous.is_some() {
            return restore(staging, &backup, destination, rename_error(error));
        }
        return Err(rename_error(error));
    }
    let staging_path = staging.path().to_path_buf();
    Ok(staging.close().err().map(|_| staging_path))
}

fn restore(
    staging: TempDir,
    backup: &Path,
    destination: &Path,
    failure: ExportError,
) -> Result<Option<PathBuf>, ExportError> {
    if renamore::rename_exclusive(backup, destination).is_ok() {
        return Err(failure);
    }
    // Preserve the previous bundle if another process has taken the destination.
    Err(ExportError::RecoveryRequired {
        backup: staging.keep().join("previous"),
    })
}

fn rename_error(error: io::Error) -> ExportError {
    match error.kind() {
        io::ErrorKind::AlreadyExists | io::ErrorKind::NotFound => ExportError::DestinationChanged,
        io::ErrorKind::Unsupported => ExportError::FilesystemUnsupported,
        _ => ExportError::WriteFailed,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn failed_publish_restores_the_confirmed_bundle() {
        let folder = tempfile::tempdir().unwrap();
        let request = ExportWriteRequest {
            bundle_name: "bundle".to_owned(),
            files: vec![ExportFile {
                relative_path: "note.md".to_owned(),
                bytes: b"original note".to_vec(),
            }],
        };
        let receipt = write_selected_export(
            request,
            || Ok(Some(folder.path().into())),
            |_| unreachable!(),
        )
        .unwrap()
        .unwrap();
        let previous = inspect_destination(&receipt.directory).unwrap();
        let staging = tempfile::tempdir_in(folder.path()).unwrap();
        let missing = staging.path().join("missing-new-bundle");

        assert_eq!(
            publish(staging, &missing, &receipt.directory, previous.as_ref()),
            Err(ExportError::DestinationChanged)
        );
        assert_eq!(
            fs::read(receipt.directory.join("note.md")).unwrap(),
            b"original note"
        );
    }
}
