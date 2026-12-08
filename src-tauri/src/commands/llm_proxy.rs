use std::{collections::HashMap, future::Future, sync::Mutex, time::Duration};

use machberet_backend::provider::{
    ProviderConnection, ProviderEndpoint, ProviderError, ProviderKind, ProviderRequest,
    check_connection, request_provider as send_provider_request,
};
use serde_json::Value;
use tauri::{State, ipc::Channel};
use tokio::sync::oneshot;

use super::secrets::with_credentials;

#[tauri::command]
pub async fn check_provider_connection(
    endpoint: ProviderEndpoint,
    kind: ProviderKind,
    use_saved_key: bool,
    timeout_ms: Option<u32>,
) -> Result<ProviderConnection, ProviderError> {
    let timeout_ms = timeout_ms.unwrap_or(10_000);
    if !(1..=120_000).contains(&timeout_ms) {
        return Err(ProviderError::InvalidTimeout);
    }
    let (endpoint, authorization) = if use_saved_key {
        with_credentials(move |credentials| {
            let header = credentials.authorization(&endpoint)?;
            Ok((endpoint, Some(header)))
        })
        .await?
    } else {
        (endpoint, None)
    };
    check_connection(
        &endpoint,
        kind,
        authorization,
        Duration::from_millis(timeout_ms.into()),
    )
    .await
}

#[derive(Default)]
pub(crate) struct ProviderRequests(Mutex<PendingRequests>);

#[derive(Default)]
struct PendingRequests {
    next_id: u32,
    active: HashMap<u32, oneshot::Sender<()>>,
}

struct ActiveRequest<'a> {
    id: u32,
    requests: &'a ProviderRequests,
}

impl Drop for ActiveRequest<'_> {
    fn drop(&mut self) {
        self.requests.cancel(self.id);
    }
}

impl ProviderRequests {
    fn cancel(&self, id: u32) {
        if let Ok(mut pending) = self.0.lock()
            && let Some(sender) = pending.active.remove(&id)
        {
            let _ = sender.send(());
        }
    }

    async fn run<T>(
        &self,
        timeout: Duration,
        ready: impl FnOnce(u32) -> Result<(), ProviderError>,
        operation: impl Future<Output = Result<T, ProviderError>>,
    ) -> Result<T, ProviderError> {
        let (cancel, cancelled) = oneshot::channel();
        let id = {
            let mut pending = self.0.lock().map_err(|_| ProviderError::ModelError)?;
            let id = pending.next_id;
            pending.next_id = id.checked_add(1).ok_or(ProviderError::ModelError)?;
            pending.active.insert(id, cancel);
            id
        };
        let _request = ActiveRequest { id, requests: self };
        // Announce the ID only after it can be cancelled, including before the HTTP future is polled.
        ready(id)?;
        tokio::select! {
            biased;
            _ = cancelled => Err(ProviderError::Cancelled),
            result = tokio::time::timeout(timeout, operation) => result.map_err(|_| ProviderError::TimedOut)?,
        }
    }
}

#[tauri::command]
pub async fn request_provider(
    state: State<'_, ProviderRequests>,
    ready: Channel<u32>,
    request: ProviderRequest,
) -> Result<Value, ProviderError> {
    let timeout = request.operation.timeout(request.timeout_ms)?;
    state
        .run(
            timeout,
            |id| ready.send(id).map_err(|_| ProviderError::Cancelled),
            async move {
                let ProviderRequest {
                    endpoint,
                    kind,
                    operation,
                    auth,
                    ..
                } = request;
                let (endpoint, authorization) = if let Some(auth) = auth {
                    with_credentials(move |credentials| {
                        let authorization = credentials.request_authorization(&endpoint, auth)?;
                        Ok((endpoint, Some(authorization)))
                    })
                    .await?
                } else {
                    (endpoint, None)
                };
                send_provider_request(&endpoint, kind, operation, authorization, timeout).await
            },
        )
        .await
}

#[tauri::command]
pub fn cancel_provider_request(state: State<'_, ProviderRequests>, id: u32) {
    state.cancel(id);
}

#[cfg(test)]
mod tests {
    use std::future::{pending, ready};

    use super::*;

    #[tokio::test]
    async fn cancels_before_polling_and_releases_ids() {
        let requests = ProviderRequests::default();
        let result = requests
            .run(
                Duration::from_secs(1),
                |id| {
                    requests.cancel(id);
                    Ok(())
                },
                async { panic!("request was cancelled before it could run") },
            )
            .await;
        assert_eq!(result, Err::<(), _>(ProviderError::Cancelled));
        assert!(requests.0.lock().unwrap().active.is_empty());
        assert_eq!(
            requests
                .run(Duration::from_secs(1), |_| Ok(()), ready(Ok(7)))
                .await,
            Ok(7)
        );
        assert!(requests.0.lock().unwrap().active.is_empty());
    }

    #[tokio::test]
    async fn releases_ids_after_timeout_or_failed_channel() {
        let requests = ProviderRequests::default();
        assert_eq!(
            requests
                .run(
                    Duration::from_millis(5),
                    |_| Ok(()),
                    pending::<Result<(), _>>()
                )
                .await,
            Err(ProviderError::TimedOut)
        );
        assert_eq!(
            requests
                .run(
                    Duration::from_secs(1),
                    |_| Err(ProviderError::Cancelled),
                    pending::<Result<(), _>>()
                )
                .await,
            Err(ProviderError::Cancelled)
        );
        assert!(requests.0.lock().unwrap().active.is_empty());
    }
}
