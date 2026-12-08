use machberet_backend::export::{ExportError, ExportReceipt, ExportWriteRequest};
use tauri::{AppHandle, Runtime};

#[cfg(desktop)]
use machberet_backend::export::write_selected_export;
#[cfg(desktop)]
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

#[tauri::command]
pub async fn write_export_bundle<R: Runtime>(
    app: AppHandle<R>,
    request: ExportWriteRequest,
) -> Result<Option<ExportReceipt>, ExportError> {
    #[cfg(desktop)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            write_selected_export(
                request,
                || {
                    app.dialog()
                        .file()
                        .set_title("Choose an export folder")
                        .blocking_pick_folder()
                        .map(|folder| {
                            folder
                                .into_path()
                                .map_err(|_| ExportError::FolderUnavailable)
                        })
                        .transpose()
                },
                |destination| {
                    app.dialog()
                        .message(format!(
                            "Replace the Machberet export at {}?",
                            destination.display()
                        ))
                        .title("Replace existing export?")
                        .kind(MessageDialogKind::Warning)
                        .buttons(MessageDialogButtons::OkCancelCustom(
                            "Replace export".into(),
                            "Cancel".into(),
                        ))
                        .blocking_show()
                },
            )
        })
        .await
        .map_err(|_| ExportError::WriteFailed)?
    }
    #[cfg(mobile)]
    {
        let _ = (app, request);
        Err(ExportError::UnsupportedPlatform)
    }
}
