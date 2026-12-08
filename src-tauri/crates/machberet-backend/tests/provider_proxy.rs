use std::time::Duration;

use machberet_backend::provider::{
    ProviderEndpoint, ProviderError, ProviderKind, ProviderOperation, ProviderRequest,
    request_provider,
};
use serde_json::json;
use wiremock::{
    Mock, MockServer, ResponseTemplate,
    matchers::{body_json, method, path, query_param},
};

fn endpoint(url: String) -> ProviderEndpoint {
    ProviderEndpoint::new("test-proxy".to_owned(), url)
}

#[tokio::test]
async fn routes_model_listing_and_keeps_the_provider_payload_and_bilingual_text() {
    let server = MockServer::start().await;
    let models = json!({"models": [{"name": "test-vision"}]});
    Mock::given(method("GET"))
        .and(path("/notebook/api/tags"))
        .respond_with(ResponseTemplate::new(200).set_body_json(&models))
        .expect(1)
        .mount(&server)
        .await;
    let completion = json!({"message": {"content": "# עברית and English\n\n[[DRAWING_1]]"}});
    let mut body = json!({
        "model": "test-vision",
        "messages": [{"role": "user", "content": "Right page תחילה", "images": ["YWJj"]}],
        "think": "medium",
        "stream": true
    });
    let request: ProviderRequest = serde_json::from_value(json!({
        "endpoint": {"providerId": "local", "baseUrl": format!("{}/notebook", server.uri())},
        "kind": "local_ollama",
        "operation": {"type": "transcribe", "body": &body},
        "timeoutMs": 3000
    }))
    .unwrap();
    body["stream"] = json!(false);
    Mock::given(method("POST"))
        .and(path("/notebook/api/chat"))
        .and(body_json(body))
        .respond_with(ResponseTemplate::new(200).set_body_json(&completion))
        .expect(1)
        .mount(&server)
        .await;
    let timeout = request.operation.timeout(request.timeout_ms).unwrap();
    assert_eq!(
        request_provider(
            &request.endpoint,
            request.kind,
            ProviderOperation::ListModels,
            None,
            timeout
        )
        .await
        .unwrap(),
        models
    );
    assert_eq!(
        request_provider(
            &request.endpoint,
            request.kind,
            request.operation,
            None,
            timeout
        )
        .await
        .unwrap(),
        completion
    );
}

#[tokio::test]
async fn routes_openai_compatible_calls_for_local_and_remote_provider_kinds() {
    let server = MockServer::start().await;
    for (kind, base_path, expected_path, fallback) in [
        (
            ProviderKind::LocalOllama,
            "/local",
            "/local/v1/chat/completions",
            true,
        ),
        (
            ProviderKind::LocalLlamacpp,
            "/",
            "/v1/chat/completions",
            false,
        ),
        (
            ProviderKind::Openrouter,
            "/",
            "/api/v1/chat/completions",
            false,
        ),
        (
            ProviderKind::OpenaiCompat,
            "/custom/v3",
            "/custom/v3/chat/completions",
            false,
        ),
    ] {
        Mock::given(method("POST"))
            .and(path(expected_path))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({"route": expected_path})))
            .expect(1)
            .mount(&server)
            .await;
        let operation = serde_json::from_value(json!({
            "type": "transcribe", "body": {"model": "test"}, "openaiCompatible": fallback
        }))
        .unwrap();
        let result = request_provider(
            &endpoint(format!("{}{base_path}", server.uri())),
            kind,
            operation,
            None,
            Duration::from_secs(2),
        )
        .await
        .unwrap();
        assert_eq!(result["route"], expected_path);
    }
}

#[tokio::test]
async fn reads_local_capabilities_without_loading_router_models_or_overwriting_base_paths() {
    let server = MockServer::start().await;
    let model_id = "local/vision:Q4+&autoload=true";
    let ollama =
        json!({"capabilities": ["vision", "thinking"], "thinking": {"values": [true, false]}});
    Mock::given(method("POST"))
        .and(path("/ollama/api/show"))
        .and(body_json(json!({"model": model_id})))
        .respond_with(ResponseTemplate::new(200).set_body_json(&ollama))
        .expect(1)
        .mount(&server)
        .await;
    let llama = json!({"modalities": {"vision": true}});
    Mock::given(method("GET"))
        .and(path("/llama/props"))
        .and(query_param("model", model_id))
        .and(query_param("autoload", "false"))
        .respond_with(ResponseTemplate::new(200).set_body_json(&llama))
        .expect(1)
        .mount(&server)
        .await;

    for (kind, prefix, expected) in [
        (ProviderKind::LocalOllama, "/ollama", ollama),
        (ProviderKind::LocalLlamacpp, "/llama/v1/", llama),
    ] {
        let request: ProviderRequest = serde_json::from_value(json!({
            "endpoint": {"providerId": "local", "baseUrl": format!("{}{prefix}", server.uri())},
            "kind": "local_ollama",
            "operation": {"type": "describeModel", "modelId": model_id}
        }))
        .unwrap();
        let response = request_provider(
            &request.endpoint,
            kind,
            request.operation,
            None,
            Duration::from_secs(2),
        )
        .await
        .unwrap();
        assert_eq!(response, expected);
    }
}

#[tokio::test]
async fn distinguishes_a_missing_ollama_chat_route_from_a_missing_model() {
    let server = MockServer::start().await;
    for (prefix, response, expected) in [
        (
            "missing-route",
            ResponseTemplate::new(404).set_body_string("404 page not found"),
            ProviderError::EndpointUnsupported,
        ),
        (
            "missing-model",
            ResponseTemplate::new(404).set_body_json(json!({"error": "model not found"})),
            ProviderError::ModelError,
        ),
        (
            "auth-failure",
            ResponseTemplate::new(401),
            ProviderError::AuthFailed,
        ),
    ] {
        Mock::given(method("POST"))
            .and(path(format!("/{prefix}/api/chat")))
            .respond_with(response)
            .expect(1)
            .mount(&server)
            .await;
        let result = request_provider(
            &endpoint(format!("{}/{prefix}", server.uri())),
            ProviderKind::LocalOllama,
            ProviderOperation::Transcribe {
                body: Default::default(),
                openai_compatible: false,
            },
            None,
            Duration::from_secs(2),
        )
        .await;
        assert_eq!(result, Err(expected));
    }
}

#[tokio::test]
async fn maps_status_timeouts_and_invalid_or_oversized_responses() {
    let server = MockServer::start().await;
    for (prefix, response, expected) in [
        (
            "auth",
            ResponseTemplate::new(401).set_body_string("hidden error body"),
            ProviderError::AuthFailed,
        ),
        (
            "quota",
            ResponseTemplate::new(429),
            ProviderError::RateLimited,
        ),
        (
            "server-error",
            ResponseTemplate::new(503),
            ProviderError::ModelError,
        ),
        (
            "invalid",
            ResponseTemplate::new(200).set_body_string("broken JSON"),
            ProviderError::InvalidResponse,
        ),
        (
            "large",
            ResponseTemplate::new(200).set_body_bytes(vec![b'a'; 8 * 1024 * 1024 + 1]),
            ProviderError::ResponseTooLarge,
        ),
        (
            "slow",
            ResponseTemplate::new(200).set_delay(Duration::from_secs(2)),
            ProviderError::TimedOut,
        ),
    ] {
        Mock::given(path(format!("/{prefix}/models")))
            .respond_with(response)
            .mount(&server)
            .await;
        let timeout = if prefix == "slow" {
            Duration::from_millis(80)
        } else {
            Duration::from_secs(3)
        };
        let result = request_provider(
            &endpoint(format!("{}/{prefix}", server.uri())),
            ProviderKind::OpenaiCompat,
            ProviderOperation::ListModels,
            None,
            timeout,
        )
        .await;
        assert_eq!(result.unwrap_err(), expected);
    }
}
