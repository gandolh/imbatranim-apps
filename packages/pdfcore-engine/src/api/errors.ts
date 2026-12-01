export class PdfEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfEngineError";
  }
}

export class NotImplemented extends PdfEngineError {
  constructor(what: string, detail?: string) {
    super(`${what} is not implemented yet${detail ? `: ${detail}` : ""}.`);
    this.name = "NotImplemented";
  }
}

export class UnsupportedPlatform extends PdfEngineError {
  constructor(what: string, detail?: string) {
    super(
      `${what} is not available on this platform${detail ? `: ${detail}` : ""}.`,
    );
    this.name = "UnsupportedPlatform";
  }
}

export class EncryptedDocument extends PdfEngineError {
  constructor(detail?: string) {
    super(
      `Document is encrypted and cannot be opened for editing${detail ? `: ${detail}` : ""}.`,
    );
    this.name = "EncryptedDocument";
  }
}

export class PdfEngineWarning extends PdfEngineError {
  constructor(message: string) {
    super(message);
    this.name = "PdfEngineWarning";
  }
}

export class SignatureInvalidationWarning extends PdfEngineWarning {
  constructor(detail?: string) {
    super(
      `Document contains a digital signature that a save will invalidate (the engine rewrites the whole file)${detail ? `: ${detail}` : ""}.`,
    );
    this.name = "SignatureInvalidationWarning";
  }
}
