fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "store_provider_key",
            "provider_has_key",
            "remove_provider_key",
            "check_provider_connection",
            "request_provider",
            "cancel_provider_request",
            "write_export_bundle",
        ]),
    ))
    .expect("failed to generate Machberet command permissions");
}
