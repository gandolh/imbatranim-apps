import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import type { Document } from "../../capabilities/Document.js";
import {
  PdfEngineError,
  type PdfEngineWarning,
  SignatureInvalidationWarning,
} from "../../api/errors.js";
import type { DocumentMetadata, PageSize, PdfBytes } from "../../api/types.js";

export class PdfLibDocument implements Document {
  readonly #doc: PDFDocument;
  readonly #warnings: readonly PdfEngineWarning[];

  private constructor(doc: PDFDocument, warnings: readonly PdfEngineWarning[]) {
    this.#doc = doc;
    this.#warnings = warnings;
  }

  static async load(bytes: PdfBytes): Promise<PdfLibDocument> {
    const doc = await PDFDocument.load(new Uint8Array(bytes), {
      updateMetadata: false,
    });
    const warnings: PdfEngineWarning[] = [];
    if (hasSignature(doc)) warnings.push(new SignatureInvalidationWarning());
    return new PdfLibDocument(doc, warnings);
  }

  warnings(): readonly PdfEngineWarning[] {
    return this.#warnings;
  }

  get pdfLibDocument(): PDFDocument {
    return this.#doc;
  }

  pageCount(): number {
    return this.#doc.getPageCount();
  }

  pageSize(page: number): PageSize {
    const idx = page - 1;
    const pages = this.#doc.getPages();
    const p = pages[idx];
    if (!p) {
      throw new PdfEngineError(
        `pageSize: page ${page} out of range (document has ${pages.length} page(s)).`,
      );
    }
    const { width, height } = p.getSize();
    return { width, height };
  }

  pageSizes(): PageSize[] {
    return this.#doc.getPages().map((p) => {
      const { width, height } = p.getSize();
      return { width, height };
    });
  }

  metadata(): DocumentMetadata {
    const d = this.#doc;
    return {
      title: d.getTitle(),
      author: d.getAuthor(),
      subject: d.getSubject(),
      keywords: d.getKeywords(),
      creator: d.getCreator(),
      producer: d.getProducer(),
      creationDate: d.getCreationDate(),
      modificationDate: d.getModificationDate(),
    };
  }

  async save(): Promise<PdfBytes> {
    return this.#doc.save({ updateFieldAppearances: false });
  }
}

function hasSignature(doc: PDFDocument): boolean {
  const byteRange = PDFName.of("ByteRange");
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFDict && obj.get(byteRange)) return true;
  }
  return false;
}
