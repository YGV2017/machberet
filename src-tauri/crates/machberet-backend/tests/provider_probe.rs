use std::time::Duration;

use machberet_backend::provider::{
    ProviderEndpoint, ProviderError, ProviderKind, check_connection,
};
use reqwest::header::HeaderValue;
use wiremock::{
    Mock, MockServer, ResponseTemplate,
    matchers::{header, method, path},
};

#[tokio::test]
async fn probes_provider_paths_and_maps_failures() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/prefix/api/tags"))
        .respond_with(ResponseTemplate::new(200))
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/v1/models"))
        .and(header("authorization", "Bearer test-token"))
        .respond_with(ResponseTemplate::new(401).set_body_string("test-token"))
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/api/v1/models"))
        .respond_with(ResponseTemplate::new(429))
        .expect(1)
        .mount(&server)
        .await;

    let timeout = Duration::from_secs(2);
    let ollama = ProviderEndpoint::new("ollama".to_owned(), format!("{}/prefix", server.uri()));
    assert_eq!(
        check_connection(&ollama, ProviderKind::LocalOllama, None, timeout)
            .await
            .unwrap()
            .status,
        200
    );
    let endpoint = ProviderEndpoint::new("proxy".to_owned(), server.uri());
    let auth = Some(HeaderValue::from_static("Bearer test-token"));
    assert_eq!(
        check_connection(&endpoint, ProviderKind::OpenaiCompat, auth, timeout)
            .await
            .unwrap_err(),
        ProviderError::AuthFailed
    );
    assert_eq!(
        check_connection(&endpoint, ProviderKind::Openrouter, None, timeout)
            .await
            .unwrap_err(),
        ProviderError::RateLimited
    );
}

#[tokio::test]
async fn times_out_rejects_insecure_auth_and_does_not_follow_redirects() {
    let server = MockServer::start().await;
    Mock::given(path("/slow/models"))
        .respond_with(ResponseTemplate::new(200).set_delay(Duration::from_secs(1)))
        .mount(&server)
        .await;
    Mock::given(path("/redirect/models"))
        .respond_with(ResponseTemplate::new(302).insert_header("Location", "/redirected"))
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(path("/redirected"))
        .respond_with(ResponseTemplate::new(200))
        .expect(0)
        .mount(&server)
        .await;

    let slow = ProviderEndpoint::new("slow".to_owned(), format!("{}/slow", server.uri()));
    assert_eq!(
        check_connection(
            &slow,
            ProviderKind::OpenaiCompat,
            None,
            Duration::from_millis(30)
        )
        .await
        .unwrap_err(),
        ProviderError::TimedOut
    );
    let redirect =
        ProviderEndpoint::new("redirect".to_owned(), format!("{}/redirect", server.uri()));
    assert_eq!(
        check_connection(
            &redirect,
            ProviderKind::OpenaiCompat,
            None,
            Duration::from_secs(2)
        )
        .await
        .unwrap_err(),
        ProviderError::ModelError
    );
    let insecure = ProviderEndpoint::new("local".to_owned(), "http://192.0.2.1".to_owned());
    let auth = Some(HeaderValue::from_static("Bearer test-token"));
    assert_eq!(
        check_connection(
            &insecure,
            ProviderKind::OpenaiCompat,
            auth,
            Duration::from_secs(2)
        )
        .await
        .unwrap_err(),
        ProviderError::InsecureCredentialTransport
    );
}
