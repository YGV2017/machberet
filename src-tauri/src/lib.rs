mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    with_plugins(tauri::Builder::default())
        .run(tauri::generate_context!())
        .expect("failed to run Machberet");
}

fn with_plugins<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(commands::llm_proxy::ProviderRequests::default())
        .invoke_handler(tauri::generate_handler![
            commands::secrets::store_provider_key,
            commands::secrets::provider_has_key,
            commands::secrets::remove_provider_key,
            commands::llm_proxy::check_provider_connection,
            commands::llm_proxy::request_provider,
            commands::llm_proxy::cancel_provider_request,
            commands::fs_export::write_export_bundle,
        ])
}

#[cfg(test)]
mod tests {
    use super::with_plugins;
    use tauri::{
        Manager,
        test::{self, MockRuntime},
    };

    #[test]
    fn startup_registers_dialog_and_file_system_state() {
        let app = with_plugins(test::mock_builder())
            .build(test::mock_context(test::noop_assets()))
            .expect("Machberet must install its native plugins");

        assert!(
            app.try_state::<tauri_plugin_dialog::Dialog<MockRuntime>>()
                .is_some()
        );
        assert!(
            app.try_state::<tauri_plugin_fs::Fs<MockRuntime>>()
                .is_some()
        );
        assert!(
            app.try_state::<super::commands::llm_proxy::ProviderRequests>()
                .is_some()
        );
    }
}
