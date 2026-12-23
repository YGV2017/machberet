export type SourceMimeType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

export interface SourceInput {
  readonly id: string;
  readonly fileName: string;
  readonly mimeType: SourceMimeType;
  readonly capturedAt?: string;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface PageQuad {
  readonly topLeft: Point2D;
  readonly topRight: Point2D;
  readonly bottomRight: Point2D;
  readonly bottomLeft: Point2D;
  readonly isTwoPageSpread: boolean;
}

export type EnhanceMode = 'original' | 'clean_color' | 'bw_doc';

export interface WarpedPage {
  readonly imageBytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly enhanceMode: EnhanceMode;
}

export interface DrawingBox {
  readonly id: string;
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly label?: string;
}

export interface DrawingAsset {
  readonly boxId: string;
  readonly assetFileName: string;
  readonly pngBytes: Uint8Array;
  readonly width: number;
  readonly height: number;
}

export interface MaskedPage {
  readonly pngBytes: Uint8Array;
  readonly drawingRefs: readonly string[];
}

export type PageStatus = 'ingested' | 'cropped' | 'masked' | 'transcribing' | 'transcribed' | 'reviewed' | 'failed';

export interface PageItem {
  readonly id: string;
  readonly orderIndex: number;
  readonly sourceInputId: string;
  readonly status: PageStatus;
  readonly isTwoPageSpread: boolean;
  readonly quad?: PageQuad;
  readonly drawingBoxes: readonly DrawingBox[];
}

export type ProviderKind = 'local_ollama' | 'local_llamacpp' | 'openrouter' | 'openai_compat' | 'local_onnx';
export type ThinkingLevel = 'off' | 'low' | 'medium' | 'high';
export type SpreadDirection = 'auto' | 'rtl_spread' | 'ltr_spread';
export type BoxDetectionMode = 'opencv' | 'vlm' | 'layout';

export interface VisionProvider {
  readonly id: string;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly baseUrl: string;
  readonly hasStoredApiKey: boolean;
}

export interface ModelCapabilities {
  readonly supportsVision: boolean;
  readonly supportsThinking: boolean;
  readonly thinkingLevels?: readonly ThinkingLevel[];
  readonly thinkingStyle?: 'openai_effort' | 'openrouter_reasoning' | 'ollama_think' | 'anthropic_budget' | 'none';
  readonly supportsTemperature: boolean;
  readonly supportsBoxProposal?: boolean;
  readonly maxRecommendedImagePx: number;
}

export interface VisionModel {
  readonly id: string;
  readonly label: string;
  readonly capabilities: ModelCapabilities;
}

export interface VisionRequestOptions {
  readonly modelId: string;
  readonly temperature?: number;
  readonly thinkingLevel?: ThinkingLevel;
  readonly spreadDirection?: SpreadDirection;
  readonly isTwoPageSpread?: boolean;
  readonly drawingRefs?: MaskedPage['drawingRefs'];
  readonly previousPageTailMarkdown?: string;
}

export interface ProviderConfig extends Omit<VisionRequestOptions, 'isTwoPageSpread' | 'drawingRefs' | 'previousPageTailMarkdown'> {
  readonly providerId: string;
  readonly boxDetectionMode?: BoxDetectionMode;
}

export type OnnxModelFamily = 'paddle_ctc' | 'heocr_handwriting';

export interface OnnxModelConfig {
  readonly id: string;
  readonly inputSize: number;
  readonly lineMode?: boolean;
  readonly modelFamily?: OnnxModelFamily;
  readonly mean: readonly number[];
  readonly std: readonly number[];
  readonly vocab?: readonly string[];
  readonly maxRecommendedImagePx: number;
}

export interface VisionUsage {
  readonly promptTokens: number;
  readonly completionTokens: number;
}

export interface TranscribedPage {
  readonly pageId: string;
  readonly rawMarkdown: string;
  readonly resolvedMarkdown: string;
  readonly usage?: VisionUsage;
  readonly warnings?: readonly string[];
}

export type BatchExportMode = 'single_note' | 'per_page_note';

export interface BatchSession {
  readonly id: string;
  readonly pages: readonly PageItem[];
  readonly exportMode: BatchExportMode;
  readonly skipReview: boolean;
  readonly providerConfig?: ProviderConfig;
}

export interface ReviewDocument {
  readonly slug: string;
  readonly title: string;
  readonly markdown: string;
  readonly assets: readonly DrawingAsset[];
  readonly sourcePageIds: readonly string[];
}

export type MarkdownLinkStyle = 'relative_markdown' | 'obsidian_wikilink';

export interface ExportBundle {
  readonly targetDir: string;
  readonly cleanupPending?: string;
  readonly obsidianFiles?: readonly string[];
  readonly htmlFile?: string;
  readonly pdfFile?: string;
  readonly htmlFiles?: readonly string[];
  readonly pdfFiles?: readonly string[];
}

export interface ScanAppendix {
  readonly enabled: boolean;
  readonly maxDpi: 150;
  readonly pageLinks: readonly {
    readonly sourcePageIndex: number;
    readonly appendixPdfPage: number;
  }[];
}
