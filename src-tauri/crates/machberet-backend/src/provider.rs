use std::{
    net::IpAddr,
    sync::{Arc, OnceLock},
    time::Duration,
};

use keyring_core::{CredentialStore, Entry};
use reqwest::{
    Client, Response, Url,
    header::{ACCEPT, AUTHORIZATION, CONTENT_TYPE, HeaderName, HeaderValue},
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use zeroize::Zeroizing;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum ProviderError {
    InvalidEndpoint,
    InvalidKey,
    InvalidTimeout,
    CredentialStoreUnavailable,
    AuthFailed,
    InsecureCredentialTransport,
    NetworkUnreachable,
    TimedOut,
    RateLimited,
    ModelError,
    EndpointUnsupported,
    InvalidAuthHeader,
    RequestTooLarge,
    ResponseTooLarge,
    InvalidResponse,
    Cancelled,
}

const MAX_REQUEST_BYTES: usize = 64 * 1024 * 1024;
const MAX_RESPONSE_BYTES: usize = 8 * 1024 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderEndpoint {
    provider_id: String,
    base_url: String,
}

impl ProviderEndpoint {
    pub fn new(provider_id: String, base_url: String) -> Self {
        Self {
            provider_id,
            base_url,
        }
    }

    fn base(&self) -> Result<Url, ProviderError> {
        if self.provider_id.is_empty()
            || self.provider_id.len() > 128
            || !self
                .provider_id
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b"_-".contains(&byte))
            || self.base_url.len() > 512
        {
            return Err(ProviderError::InvalidEndpoint);
        }
        let mut url = Url::parse(&self.base_url).map_err(|_| ProviderError::InvalidEndpoint)?;
        if !matches!(url.scheme(), "http" | "https")
            || url.host().is_none()
            || !url.username().is_empty()
            || url.password().is_some()
            || url.query().is_some()
            || url.fragment().is_some()
        {
            return Err(ProviderError::InvalidEndpoint);
        }
        if !url.path().ends_with('/') {
            url.set_path(&format!("{}/", url.path()));
        }
        Ok(url)
    }

    fn credential_account(&self) -> Result<String, ProviderError> {
        Ok(format!("{}:{}", self.provider_id, self.base()?))
    }
}

pub struct ProviderCredentials(Arc<CredentialStore>);

impl ProviderCredentials {
    pub fn native() -> Result<Self, ProviderError> {
        #[cfg(target_os = "windows")]
        let result = windows_native_keyring_store::Store::new();
        #[cfg(target_os = "linux")]
        let result = zbus_secret_service_keyring_store::Store::new();

        #[cfg(any(target_os = "windows", target_os = "linux"))]
        {
            result
                .map(|store| Self(store))
                .map_err(|_| ProviderError::CredentialStoreUnavailable)
        }

        #[cfg(not(any(target_os = "windows", target_os = "linux")))]
        {
            Err(ProviderError::CredentialStoreUnavailable)
        }
    }

    fn entry(&self, endpoint: &ProviderEndpoint) -> Result<Entry, ProviderError> {
        Entry::new_in_store(
            &self.0,
            "io.machberet.app.provider",
            &endpoint.credential_account()?,
        )
        .map_err(|_| ProviderError::CredentialStoreUnavailable)
    }

    pub fn save(&self, endpoint: &ProviderEndpoint, key: String) -> Result<(), ProviderError> {
        let key = Zeroizing::new(key);
        if key.is_empty() || key.len() > 2048 || !key.bytes().all(|byte| byte.is_ascii_graphic()) {
            return Err(ProviderError::InvalidKey);
        }
        self.entry(endpoint)?
            .set_secret(key.as_bytes())
            .map_err(|_| ProviderError::CredentialStoreUnavailable)
    }

    fn read(
        &self,
        endpoint: &ProviderEndpoint,
    ) -> Result<Option<Zeroizing<Vec<u8>>>, ProviderError> {
        match self.entry(endpoint)?.get_secret() {
            Ok(secret) => Ok(Some(Zeroizing::new(secret))),
            Err(keyring_core::Error::NoEntry) => Ok(None),
            Err(_) => Err(ProviderError::CredentialStoreUnavailable),
        }
    }

    pub fn has_key(&self, endpoint: &ProviderEndpoint) -> Result<bool, ProviderError> {
        Ok(self.read(endpoint)?.is_some())
    }

    pub fn remove(&self, endpoint: &ProviderEndpoint) -> Result<(), ProviderError> {
        match self.entry(endpoint)?.delete_credential() {
            Ok(()) | Err(keyring_core::Error::NoEntry) => Ok(()),
            Err(_) => Err(ProviderError::CredentialStoreUnavailable),
        }
    }

    pub fn authorization(&self, endpoint: &ProviderEndpoint) -> Result<HeaderValue, ProviderError> {
        Ok(self
            .request_authorization(endpoint, ProviderAuth::Bearer)?
            .value)
    }

    pub fn request_authorization(
        &self,
        endpoint: &ProviderEndpoint,
        auth: ProviderAuth,
    ) -> Result<ProviderAuthorization, ProviderError> {
        let (name, prefix) = match auth {
            ProviderAuth::Bearer => (AUTHORIZATION, b"Bearer ".as_slice()),
            ProviderAuth::Header { name } => (credential_header(&name)?, b"".as_slice()),
        };
        let key = self.read(endpoint)?.ok_or(ProviderError::AuthFailed)?;
        let mut bytes = Zeroizing::new(Vec::with_capacity(prefix.len() + key.len()));
        bytes.extend_from_slice(prefix);
        bytes.extend_from_slice(&key);
        let mut header = HeaderValue::from_bytes(&bytes).map_err(|_| ProviderError::InvalidKey)?;
        header.set_sensitive(true);
        Ok(ProviderAuthorization {
            name,
            value: header,
            key,
        })
    }
}

fn credential_header(name: &str) -> Result<HeaderName, ProviderError> {
    let name =
        HeaderName::from_bytes(name.as_bytes()).map_err(|_| ProviderError::InvalidAuthHeader)?;
    let label = name.as_str();
    // Custom credentials use API-key headers. Keep routing and HTTP framing under native control.
    if matches!(
        label,
        "api-key" | "authorization" | "ocp-apim-subscription-key"
    ) || (label.starts_with("x-") && !label.starts_with("x-forwarded-") && label != "x-real-ip")
    {
        Ok(name)
    } else {
        Err(ProviderError::InvalidAuthHeader)
    }
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum ProviderAuth {
    Bearer,
    Header { name: String },
}

pub struct ProviderAuthorization {
    name: HeaderName,
    value: HeaderValue,
    key: Zeroizing<Vec<u8>>,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProviderKind {
    LocalOllama,
    LocalLlamacpp,
    Openrouter,
    OpenaiCompat,
}

#[derive(Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ProviderOperation {
    ListModels,
    DescribeModel {
        model_id: String,
    },
    Transcribe {
        body: Map<String, Value>,
        #[serde(default)]
        openai_compatible: bool,
    },
}

impl ProviderOperation {
    pub fn timeout(&self, milliseconds: Option<u32>) -> Result<Duration, ProviderError> {
        let milliseconds = milliseconds.unwrap_or(match self {
            Self::ListModels | Self::DescribeModel { .. } => 10_000,
            Self::Transcribe { .. } => 120_000,
        });
        if !(1..=600_000).contains(&milliseconds) {
            return Err(ProviderError::InvalidTimeout);
        }
        Ok(Duration::from_millis(milliseconds.into()))
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderRequest {
    pub endpoint: ProviderEndpoint,
    pub kind: ProviderKind,
    pub operation: ProviderOperation,
    pub auth: Option<ProviderAuth>,
    pub timeout_ms: Option<u32>,
}

#[derive(Debug, Serialize)]
pub struct ProviderConnection {
    pub status: u16,
}

pub async fn check_connection(
    endpoint: &ProviderEndpoint,
    kind: ProviderKind,
    authorization: Option<HeaderValue>,
    timeout: Duration,
) -> Result<ProviderConnection, ProviderError> {
    let response = send_provider_request(
        endpoint,
        kind,
        ProviderOperation::ListModels,
        authorization.map(|value| (AUTHORIZATION, value)),
        timeout,
    )
    .await?;
    Ok(ProviderConnection {
        status: response.status().as_u16(),
    })
}

pub async fn request_provider(
    endpoint: &ProviderEndpoint,
    kind: ProviderKind,
    operation: ProviderOperation,
    authorization: Option<ProviderAuthorization>,
    timeout: Duration,
) -> Result<Value, ProviderError> {
    let (header, key) = match authorization {
        Some(auth) => (Some((auth.name, auth.value)), Some(auth.key)),
        None => (None, None),
    };
    let mut response = send_provider_request(endpoint, kind, operation, header, timeout).await?;
    if response
        .content_length()
        .is_some_and(|size| size > MAX_RESPONSE_BYTES as u64)
    {
        return Err(ProviderError::ResponseTooLarge);
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(transport_error)? {
        if chunk.len() > MAX_RESPONSE_BYTES - bytes.len() {
            return Err(ProviderError::ResponseTooLarge);
        }
        bytes.extend_from_slice(&chunk);
    }
    let json: Value = serde_json::from_slice(&bytes).map_err(|_| ProviderError::InvalidResponse)?;
    if key.as_ref().is_some_and(|key| {
        std::str::from_utf8(key).is_ok_and(|key| contains_credential(&json, key))
    }) {
        return Err(ProviderError::InvalidResponse);
    }
    Ok(json)
}

fn contains_credential(value: &Value, key: &str) -> bool {
    match value {
        Value::String(text) => text.contains(key),
        Value::Array(items) => items.iter().any(|item| contains_credential(item, key)),
        Value::Object(items) => items
            .iter()
            .any(|(name, value)| name.contains(key) || contains_credential(value, key)),
        _ => false,
    }
}

fn require_secure_transport(base: &Url, authenticated: bool) -> Result<(), ProviderError> {
    let loopback = base.host_str().is_some_and(|host| {
        host == "localhost"
            || host
                .trim_matches(['[', ']'])
                .parse::<IpAddr>()
                .is_ok_and(|address| address.is_loopback())
    });
    if authenticated && base.scheme() != "https" && !loopback {
        return Err(ProviderError::InsecureCredentialTransport);
    }
    Ok(())
}

fn provider_url(base: &Url, route: &str) -> Result<Url, ProviderError> {
    base.join(route).map_err(|_| ProviderError::InvalidEndpoint)
}

fn transport_error(error: reqwest::Error) -> ProviderError {
    if error.is_timeout() {
        ProviderError::TimedOut
    } else {
        ProviderError::NetworkUnreachable
    }
}

async fn send_provider_request(
    endpoint: &ProviderEndpoint,
    kind: ProviderKind,
    operation: ProviderOperation,
    authorization: Option<(HeaderName, HeaderValue)>,
    timeout: Duration,
) -> Result<Response, ProviderError> {
    static CLIENT: OnceLock<Result<Client, ProviderError>> = OnceLock::new();
    let base = endpoint.base()?;
    require_secure_transport(&base, authorization.is_some())?;
    let client = CLIENT
        .get_or_init(|| {
            Client::builder()
                .redirect(reqwest::redirect::Policy::none())
                .no_proxy()
                .build()
                .map_err(transport_error)
        })
        .as_ref()
        .map_err(|error| *error)?;
    let allow_unsupported = matches!(&operation, ProviderOperation::DescribeModel { .. })
        || matches!(
            (&operation, kind),
            (
                ProviderOperation::Transcribe {
                    openai_compatible: false,
                    ..
                },
                ProviderKind::LocalOllama
            )
        );
    let mut request = match operation {
        ProviderOperation::ListModels => {
            let route = match (kind, base.path()) {
                (ProviderKind::LocalOllama, _) => "api/tags",
                (ProviderKind::Openrouter, "/") => "api/v1/models",
                (_, "/") => "v1/models",
                _ => "models",
            };
            client.get(provider_url(&base, route)?)
        }
        ProviderOperation::DescribeModel { model_id } => {
            if model_id.trim().is_empty()
                || model_id.len() > 2048
                || model_id.chars().any(char::is_control)
            {
                return Err(ProviderError::ModelError);
            }
            match kind {
                ProviderKind::LocalOllama => client
                    .post(provider_url(&base, "api/show")?)
                    .header(CONTENT_TYPE, "application/json")
                    .body(serde_json::json!({ "model": model_id }).to_string()),
                ProviderKind::LocalLlamacpp => {
                    let route = if base.path().ends_with("/v1/") {
                        "../props"
                    } else {
                        "props"
                    };
                    let mut url = provider_url(&base, route)?;
                    url.query_pairs_mut()
                        .append_pair("model", &model_id)
                        .append_pair("autoload", "false");
                    client.get(url)
                }
                _ => return Err(ProviderError::ModelError),
            }
        }
        ProviderOperation::Transcribe {
            mut body,
            openai_compatible,
        } => {
            let route = match (kind, base.path(), openai_compatible) {
                (ProviderKind::LocalOllama, _, false) => "api/chat",
                (ProviderKind::LocalOllama, _, true) => "v1/chat/completions",
                (ProviderKind::Openrouter, "/", _) => "api/v1/chat/completions",
                (_, "/", _) => "v1/chat/completions",
                _ => "chat/completions",
            };
            body.insert("stream".to_owned(), Value::Bool(false));
            let bytes = serde_json::to_vec(&body).map_err(|_| ProviderError::ModelError)?;
            if bytes.len() > MAX_REQUEST_BYTES {
                return Err(ProviderError::RequestTooLarge);
            }
            client
                .post(provider_url(&base, route)?)
                .header(CONTENT_TYPE, "application/json")
                .body(bytes)
        }
    }
    .timeout(timeout)
    .header(ACCEPT, "application/json");
    if let Some((name, value)) = authorization {
        request = request.header(name, value);
    }
    let response = request.send().await.map_err(transport_error)?;
    match response.status().as_u16() {
        200..=299 => Ok(response),
        401 | 403 => Err(ProviderError::AuthFailed),
        429 => Err(ProviderError::RateLimited),
        405 | 501 if allow_unsupported => Err(ProviderError::EndpointUnsupported),
        // Ollama reports a missing model as a JSON 404. Only a missing route permits fallback.
        404 if allow_unsupported
            && !response.headers().get(CONTENT_TYPE).is_some_and(|value| {
                value
                    .to_str()
                    .is_ok_and(|value| value.to_ascii_lowercase().contains("json"))
            }) =>
        {
            Err(ProviderError::EndpointUnsupported)
        }
        _ => Err(ProviderError::ModelError),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn endpoint(url: &str) -> ProviderEndpoint {
        ProviderEndpoint::new("test".to_owned(), url.to_owned())
    }

    #[test]
    fn credentials_are_scoped_to_the_normalized_provider_endpoint() {
        let store = ProviderCredentials(keyring_core::mock::Store::new().unwrap());
        let original = endpoint("https://example.test/v1");
        let same_base = endpoint("https://example.test/v1/");
        let other_origin = endpoint("https://other.test/v1/");
        let other_prefix = endpoint("https://example.test/v2/");
        assert!(!store.has_key(&original).unwrap());
        store.save(&original, "test-token".to_owned()).unwrap();
        assert!(store.has_key(&same_base).unwrap());
        assert!(!store.has_key(&other_origin).unwrap());
        assert!(!store.has_key(&other_prefix).unwrap());
        let header = store.authorization(&original).unwrap();
        assert_eq!(header, "Bearer test-token");
        assert!(header.is_sensitive());
        assert!(!format!("{header:?}").contains("test-token"));
        store.remove(&same_base).unwrap();
        assert!(!store.has_key(&original).unwrap());
        store.remove(&original).unwrap();
    }

    #[test]
    fn rejects_unsafe_credential_inputs() {
        let store = ProviderCredentials(keyring_core::mock::Store::new().unwrap());
        assert_eq!(
            store.save(&endpoint("https://example.test"), "bad\r\nkey".to_owned()),
            Err(ProviderError::InvalidKey)
        );
        for url in [
            "file:///tmp/key",
            "https://name:pass@example.test",
            "https://example.test/?key=abc",
            "http://example.test/#local",
        ] {
            assert_eq!(
                store.has_key(&endpoint(url)),
                Err(ProviderError::InvalidEndpoint)
            );
        }
    }

    #[test]
    fn checks_http_authentication_and_timeouts_for_lan_endpoints() {
        let base = endpoint("http://192.168.1.10:11434/custom/v1")
            .base()
            .unwrap();
        assert_eq!(
            provider_url(&base, "models").unwrap().as_str(),
            "http://192.168.1.10:11434/custom/v1/models"
        );
        assert!(require_secure_transport(&base, false).is_ok());
        assert_eq!(
            require_secure_transport(&base, true),
            Err(ProviderError::InsecureCredentialTransport)
        );
        assert!(
            require_secure_transport(&endpoint("http://[::1]:11434").base().unwrap(), true).is_ok()
        );
        assert_eq!(
            ProviderOperation::ListModels.timeout(None),
            Ok(Duration::from_secs(10))
        );
        assert_eq!(
            ProviderOperation::ListModels.timeout(Some(0)),
            Err(ProviderError::InvalidTimeout)
        );
        assert_eq!(
            ProviderOperation::ListModels.timeout(Some(600_001)),
            Err(ProviderError::InvalidTimeout)
        );
    }

    #[tokio::test]
    async fn injects_a_custom_key_header_and_rejects_a_provider_response_echoing_the_key() {
        use wiremock::{
            Mock, MockServer, ResponseTemplate,
            matchers::{header, path},
        };

        let server = MockServer::start().await;
        let store = ProviderCredentials(keyring_core::mock::Store::new().unwrap());
        let base = endpoint(&server.uri());
        let token = "custom-test-token";
        store.save(&base, token.to_owned()).unwrap();
        let custom = store
            .request_authorization(
                &base,
                ProviderAuth::Header {
                    name: "X-API-Key".to_owned(),
                },
            )
            .unwrap();
        assert!(custom.value.is_sensitive());
        assert_eq!(
            store
                .request_authorization(
                    &base,
                    ProviderAuth::Header {
                        name: "Host".to_owned()
                    }
                )
                .err(),
            Some(ProviderError::InvalidAuthHeader)
        );
        Mock::given(path("/v1/models"))
            .and(header("x-api-key", token))
            .respond_with(
                ResponseTemplate::new(200)
                    .set_body_json(serde_json::json!({"data": [{"id": format!("echo {token}")}]})),
            )
            .expect(1)
            .mount(&server)
            .await;
        assert_eq!(
            request_provider(
                &base,
                ProviderKind::OpenaiCompat,
                ProviderOperation::ListModels,
                Some(custom),
                Duration::from_secs(2)
            )
            .await,
            Err(ProviderError::InvalidResponse)
        );
        store.remove(&base).unwrap();
    }
}
