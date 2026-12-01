import type { Render } from "../capabilities/Render.js";
import type { Text } from "../capabilities/Text.js";
import type { Outline } from "../capabilities/Outline.js";
import type { Pages } from "../capabilities/Pages.js";
import type { Assemble } from "../capabilities/Assemble.js";
import type { Forms } from "../capabilities/Forms.js";
import type { Annotate } from "../capabilities/Annotate.js";
import type { Sign } from "../capabilities/Sign.js";
import type { Generate } from "../capabilities/Generate.js";
import type { Platform } from "../platform/types.js";
import { getPlatform, requirePlatform } from "../platform/registry.js";
import { EncryptedDocument, type PdfEngineWarning } from "./errors.js";

import type { DocumentMetadata, PageSize, PdfBytes } from "./types.js";

import { PdfLibDocument } from "../adapters/pdf-lib/document.js";
import { PdfjsText } from "../adapters/pdfjs/text.js";
import { PdfjsOutline } from "../adapters/pdfjs/outline.js";
import { PdfLibPages } from "../adapters/pdf-lib/pages.js";
import { PdfLibAssemble } from "../adapters/pdf-lib/assemble.js";
import { PdfLibForms } from "../adapters/pdf-lib/forms.js";
import { PdfLibAnnotate } from "../adapters/pdf-lib/annotate.js";
import { SignAdapter } from "../adapters/pdf-lib/sign.js";
import { PdfLibGenerate } from "../adapters/pdf-lib/generate.js";
import { AnnotationModel } from "../model/annotations.js";
import { FormModel } from "../model/forms.js";

export class PdfDoc {
  #bytes: PdfBytes;
  readonly #platform: Platform | undefined;
  readonly #document: PdfLibDocument;

  readonly #annotationModel = new AnnotationModel();
  readonly #formModel = new FormModel();

  #render: Render | undefined;
  #text: Text | undefined;
  #outline: Outline | undefined;

  #pages: Pages | undefined;
  #assemble: Assemble | undefined;
  #forms: PdfLibForms | undefined;
  #annotate: PdfLibAnnotate | undefined;
  #sign: Sign | undefined;
  #generate: Generate | undefined;

  private constructor(
    bytes: PdfBytes,
    document: PdfLibDocument,
    platform: Platform | undefined,
  ) {
    this.#bytes = bytes;
    this.#document = document;
    this.#platform = platform;
  }

  static async load(bytes: PdfBytes, platform?: Platform): Promise<PdfDoc> {
    let document: PdfLibDocument;
    try {
      document = await PdfLibDocument.load(bytes);
    } catch (err) {
      if (isEncryptedPdfError(err)) {
        throw new EncryptedDocument(
          err instanceof Error ? err.message : undefined,
        );
      }
      throw err;
    }
    return new PdfDoc(bytes, document, platform ?? getPlatform());
  }

  get bytes(): PdfBytes {
    return this.#bytes;
  }

  get platform(): "node" | "browser" | undefined {
    return this.#platform?.name;
  }

  pageCount(): number {
    return this.#document.pageCount();
  }

  pageSize(page: number): PageSize {
    return this.#document.pageSize(page);
  }

  pageSizes(): PageSize[] {
    return this.#document.pageSizes();
  }

  metadata(): DocumentMetadata {
    return this.#document.metadata();
  }

  warnings(): readonly PdfEngineWarning[] {
    return this.#document.warnings();
  }

  async save(): Promise<PdfBytes> {
    if (this.#annotate) await this.#annotate.commit();
    if (this.#forms) await this.#forms.commit();
    this.#bytes = await this.#document.save();
    this.#disposeReadCaches();
    return this.#bytes;
  }

  #disposeReadCaches(): void {
    this.#render?.dispose();
    this.#text?.dispose();
    this.#outline?.dispose();
    this.#render = undefined;
    this.#text = undefined;
    this.#outline = undefined;
  }

  dispose(): void {
    this.#disposeReadCaches();
  }

  get render(): Render {
    if (this.#render) return this.#render;
    const platform = this.#platform ?? requirePlatform("PdfDoc.render");
    return (this.#render = platform.createRender(this.#bytes));
  }

  get text(): Text {
    return (this.#text ??= new PdfjsText(this.#bytes));
  }

  get outline(): Outline {
    return (this.#outline ??= new PdfjsOutline(this.#bytes));
  }

  get pages(): Pages {
    return (this.#pages ??= new PdfLibPages(this.#document));
  }

  get assemble(): Assemble {
    return (this.#assemble ??= new PdfLibAssemble(this.#document));
  }

  get forms(): Forms {
    return (this.#forms ??= new PdfLibForms(this.#document, this.#formModel));
  }

  get annotate(): Annotate {
    return (this.#annotate ??= new PdfLibAnnotate(
      this.#document,
      this.#annotationModel,
    ));
  }

  get sign(): Sign {
    return (this.#sign ??= new SignAdapter(this.annotate, this.forms));
  }

  get generate(): Generate {
    return (this.#generate ??= new PdfLibGenerate(this.#document));
  }
}

function isEncryptedPdfError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.constructor?.name === "EncryptedPDFError" ||
    /is encrypted/i.test(err.message)
  );
}
