export interface ExportWriteRequest {
  readonly bundleName: string;
  readonly files: readonly { readonly relativePath: string; readonly bytes: Uint8Array }[];
}

export interface ExportReceipt {
  readonly directory: string;
  readonly files: readonly string[];
  readonly cleanupPending?: string;
}

export type ExportWriter = (request: ExportWriteRequest) => Promise<ExportReceipt | null>;
