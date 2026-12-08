use machberet_backend::provider::{ProviderCredentials, ProviderEndpoint, ProviderError};

pub(super) async fn with_credentials<T: Send + 'static>(
    operation: impl FnOnce(ProviderCredentials) -> Result<T, ProviderError> + Send + 'static,
) -> Result<T, ProviderError> {
    tauri::async_runtime::spawn_blocking(move || operation(ProviderCredentials::native()?))
        .await
        .map_err(|_| ProviderError::CredentialStoreUnavailable)?
}

#[tauri::command]
pub async fn store_provider_key(
    endpoint: ProviderEndpoint,
    key: String,
) -> Result<(), ProviderError> {
    with_credentials(move |credentials| credentials.save(&endpoint, key)).await
}

#[tauri::command]
pub async fn provider_has_key(endpoint: ProviderEndpoint) -> Result<bool, ProviderError> {
    with_credentials(move |credentials| credentials.has_key(&endpoint)).await
}

#[tauri::command]
pub async fn remove_provider_key(endpoint: ProviderEndpoint) -> Result<(), ProviderError> {
    with_credentials(move |credentials| credentials.remove(&endpoint)).await
}
