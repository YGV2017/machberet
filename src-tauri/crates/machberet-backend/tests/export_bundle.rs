use std::{fs, path::Path};

use machberet_backend::export::{
    ExportError, ExportFile, ExportWriteRequest, write_selected_export,
};
use tempfile::tempdir;

fn notebook(contents: &str) -> ExportWriteRequest {
    ExportWriteRequest {
        bundle_name: "מחברת".into(),
        files: vec![
            ExportFile {
                relative_path: "מחברת.md".into(),
                bytes: contents.as_bytes().to_vec(),
            },
            ExportFile {
                relative_path: "assets/drawing.png".into(),
                bytes: vec![0, 1, 255],
            },
        ],
    }
}

fn select(parent: &Path) -> impl FnOnce() -> Result<Option<std::path::PathBuf>, ExportError> + '_ {
    || Ok(Some(parent.to_path_buf()))
}

#[test]
fn writes_a_bundle_and_returns_its_actual_files() {
    let folder = tempdir().unwrap();
    let markdown = "# הערות\n\n![Drawing](assets/drawing.png)\n";
    let receipt = write_selected_export(notebook(markdown), select(folder.path()), |_| {
        panic!("new export")
    })
    .unwrap()
    .unwrap();
    assert_eq!(
        receipt.directory,
        folder.path().canonicalize().unwrap().join("מחברת")
    );
    assert_eq!(receipt.files, ["מחברת.md", "assets/drawing.png"]);
    assert!(receipt.cleanup_pending.is_none());
    assert_eq!(
        fs::read_to_string(receipt.directory.join("מחברת.md")).unwrap(),
        markdown
    );
    assert_eq!(
        fs::read(receipt.directory.join("assets/drawing.png")).unwrap(),
        [0, 1, 255]
    );
}

#[test]
fn replaces_only_after_confirmation_and_preserves_other_folders() {
    let folder = tempdir().unwrap();
    fs::write(folder.path().join("other.pdf"), b"other").unwrap();
    let receipt = write_selected_export(notebook("before"), select(folder.path()), |_| {
        panic!("new export")
    })
    .unwrap()
    .unwrap();
    let markdown = receipt.directory.join("מחברת.md");
    let cancelled = write_selected_export(notebook("declined"), select(folder.path()), |path| {
        assert_eq!(path, receipt.directory);
        false
    })
    .unwrap();
    assert!(cancelled.is_none());
    assert_eq!(fs::read_to_string(&markdown).unwrap(), "before");

    let mut replacement = notebook("after");
    replacement.files.pop();
    assert!(
        write_selected_export(replacement, select(folder.path()), |_| true)
            .unwrap()
            .is_some()
    );
    assert_eq!(fs::read_to_string(markdown).unwrap(), "after");
    assert!(!receipt.directory.join("assets").exists());
    assert_eq!(fs::read(folder.path().join("other.pdf")).unwrap(), b"other");
}

#[test]
fn rejects_invalid_and_duplicate_paths_before_opening_the_picker() {
    for path in [
        "../escape.md",
        "/root.md",
        "C:bad.md",
        "assets/../escape.png",
        "assets\\drawing.png",
        "assets/LPT².png",
        "notes.md:secret",
        "assets/folder/name.png",
        "page-0/file.md",
        "page-01/file.md",
        "page-2/assets/../escape.png",
        "page-2/page-3/file.md",
    ] {
        let mut request = notebook("text");
        request.files[1].relative_path = path.into();
        assert_eq!(
            write_selected_export(request, || panic!("invalid request"), |_| unreachable!())
                .unwrap_err(),
            ExportError::InvalidFilePath,
            "{path}"
        );
    }
    let mut request = notebook("text");
    request.files.push(ExportFile {
        relative_path: "assets/DRAWING.PNG".into(),
        bytes: vec![],
    });
    assert_eq!(
        write_selected_export(request, || unreachable!(), |_| unreachable!()).unwrap_err(),
        ExportError::DuplicateFilePath
    );
    let mut request = notebook("text");
    request.bundle_name = "..".into();
    assert_eq!(
        write_selected_export(request, || unreachable!(), |_| unreachable!()).unwrap_err(),
        ExportError::InvalidBundleName
    );
    assert!(
        write_selected_export(notebook("text"), || Ok(None), |_| unreachable!())
            .unwrap()
            .is_none()
    );
}

#[test]
fn publishes_and_replaces_grouped_notes_together() {
    let folder = tempdir().unwrap();
    let request = |contents: &str| ExportWriteRequest {
        bundle_name: "notebook-md-pages".into(),
        files: [
            "page-1/first.md",
            "page-1/assets/drawing.png",
            "page-2/second.md",
        ]
        .into_iter()
        .map(|path| ExportFile {
            relative_path: path.into(),
            bytes: contents.as_bytes().to_vec(),
        })
        .collect(),
    };
    let receipt =
        write_selected_export(request("before"), select(folder.path()), |_| unreachable!())
            .unwrap()
            .unwrap();
    assert_eq!(
        receipt.files,
        [
            "page-1/first.md",
            "page-1/assets/drawing.png",
            "page-2/second.md"
        ]
    );
    assert!(
        write_selected_export(request("declined"), select(folder.path()), |_| false)
            .unwrap()
            .is_none()
    );
    assert_eq!(
        fs::read_to_string(receipt.directory.join("page-2/second.md")).unwrap(),
        "before"
    );
    write_selected_export(request("after"), select(folder.path()), |_| true)
        .unwrap()
        .unwrap();
    assert_eq!(
        fs::read_to_string(receipt.directory.join("page-1/assets/drawing.png")).unwrap(),
        "after"
    );
    assert_eq!(
        fs::read_to_string(receipt.directory.join("page-2/second.md")).unwrap(),
        "after"
    );

    fs::write(receipt.directory.join("page-1/personal.md"), b"added").unwrap();
    assert_eq!(
        write_selected_export(
            request("another"),
            select(folder.path()),
            |_| unreachable!()
        )
        .unwrap_err(),
        ExportError::UnsafeDestination
    );
}

#[test]
fn refuses_unrelated_folders_added_files_and_changes_after_confirmation() {
    let folder = tempdir().unwrap();
    let destination = folder.path().join("מחברת");
    fs::create_dir(&destination).unwrap();
    assert_eq!(
        write_selected_export(notebook("before"), select(folder.path()), |_| panic!(
            "unrelated folder"
        ))
        .unwrap_err(),
        ExportError::UnsafeDestination
    );
    fs::remove_dir(&destination).unwrap();
    write_selected_export(
        notebook("before"),
        select(folder.path()),
        |_| unreachable!(),
    )
    .unwrap();

    assert_eq!(
        write_selected_export(notebook("after"), select(folder.path()), |current| {
            fs::write(
                current.join("מחברת.md"),
                "edited while confirmation was open",
            )
            .unwrap();
            true
        })
        .unwrap_err(),
        ExportError::DestinationChanged
    );
    assert_eq!(
        fs::read_to_string(destination.join("מחברת.md")).unwrap(),
        "edited while confirmation was open"
    );

    fs::write(destination.join("my-note.md"), "keep me").unwrap();
    assert_eq!(
        write_selected_export(notebook("after"), select(folder.path()), |_| unreachable!())
            .unwrap_err(),
        ExportError::UnsafeDestination
    );
    assert_eq!(
        fs::read_to_string(destination.join("my-note.md")).unwrap(),
        "keep me"
    );
}

#[cfg(unix)]
#[test]
fn refuses_symlinks_even_when_their_names_match_the_manifest() {
    let folder = tempdir().unwrap();
    let outside = tempfile::NamedTempFile::new().unwrap();
    let receipt = write_selected_export(
        notebook("before"),
        select(folder.path()),
        |_| unreachable!(),
    )
    .unwrap()
    .unwrap();
    let asset = receipt.directory.join("assets/drawing.png");
    fs::remove_file(&asset).unwrap();
    std::os::unix::fs::symlink(outside.path(), asset).unwrap();
    assert_eq!(
        write_selected_export(notebook("after"), select(folder.path()), |_| unreachable!())
            .unwrap_err(),
        ExportError::UnsafeDestination
    );
}
