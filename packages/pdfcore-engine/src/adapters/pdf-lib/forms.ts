import {
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
  PDFOptionList,
  PDFSignature,
  PDFOperator,
  PDFOperatorNames,
  PDFName,
  PDFNumber,
  PDFDict,
  PDFRef,
} from "pdf-lib";
import type {
  PDFDocument,
  PDFForm,
  PDFField,
  PDFWidgetAnnotation,
  PDFPage,
} from "pdf-lib";
import type {
  Forms,
  FieldInfo,
  FieldType,
  FieldValue,
} from "../../capabilities/Forms.js";
import { PdfEngineError } from "../../api/errors.js";
import type { Rect } from "../../api/types.js";
import type { FormModel } from "../../model/forms.js";
import type { PdfLibDocument } from "./document.js";
import { assertDrawable, embeddedFontFor, loadTextFont } from "./text-font.js";
import {
  readFormGeometry,
  type WidgetGeometry,
} from "../pdfjs/form-geometry.js";

export class PdfLibForms implements Forms {
  #geometry: Map<string, WidgetGeometry[]> | undefined;
  /** What the last save wrote: the model keeps its values, and drawing them again would add another font to the file. */
  readonly #written = new Map<string, FieldValue>();

  private readonly doc: PdfLibDocument;
  private readonly model: FormModel;

  constructor(doc: PdfLibDocument, model: FormModel) {
    this.doc = doc;
    this.model = model;
  }

  list(): FieldInfo[] {
    const form = this.#readForm();
    if (!form) return [];
    return form.getFields().map((field) => this.#toFieldInfo(field));
  }

  get(name: string): FieldInfo | undefined {
    const field = this.#readForm()?.getFieldMaybe(name);
    return field ? this.#toFieldInfo(field) : undefined;
  }

  set(name: string, value: FieldValue): void {
    const field = this.#readForm()?.getFieldMaybe(name);
    if (!field) {
      throw new PdfEngineError(`Unknown field "${name}".`);
    }
    const type = classify(field);
    const typed =
      typeof value === "string" && !optionsFor(field, type)?.includes(value)
        ? value.normalize("NFC")
        : value;
    this.#validate(name, type, typed, field);
    assertDrawable(drawnText(field, typed));
    this.model.set(name, typed);
  }

  flatten(names?: string[]): void {
    for (const field of this.#readForm()?.getFields() ?? []) {
      const name = field.getName();
      if (names?.length && !names.includes(name)) continue;
      if (field.needsAppearancesUpdate()) {
        assertDrawable(drawnText(field, this.model.pending(name)));
      }
    }
    this.model.queueFlatten(names);
  }

  async primeGeometry(): Promise<void> {
    const bytes = await this.doc.pdfLibDocument.save();
    this.#geometry = await readFormGeometry(bytes);
  }

  async commit(): Promise<void> {
    if (!this.model.hasWork()) return;
    const form = this.#form();

    const changed = this.model
      .entries()
      .filter(([name, value]) => this.#written.get(name) !== value)
      .flatMap(([name, value]) => {
        const field = form.getFieldMaybe(name);
        return field ? [{ name, field, value }] : [];
      });
    for (const { field, value } of changed) {
      await loadTextFont(drawnText(field, value));
    }
    for (const { name, field, value } of changed) {
      applyValue(field, value);
      await this.#draw(field);
      this.#written.set(name, value);
    }

    const flattened = form
      .getFields()
      .filter((f) => this.model.shouldFlatten(f.getName()));
    for (const field of flattened) {
      if (field.needsAppearancesUpdate()) await this.#draw(field);
    }
    if (this.model.flattenAll) {
      form.flatten({ updateFieldAppearances: false });
    } else if (flattened.length > 0) {
      this.#flattenSubset(form, flattened);
    }
  }

  async #draw(field: PDFField): Promise<void> {
    const font = await embeddedFontFor(
      this.doc.pdfLibDocument,
      drawnText(field),
    );
    try {
      field.defaultUpdateAppearances(font ?? this.#form().getDefaultFont());
    } catch (err) {
      throw new PdfEngineError(
        `Forms.commit: could not render appearance for field "${field.getName()}": ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  #form(): PDFForm {
    return this.doc.pdfLibDocument.getForm();
  }

  #readForm(): PDFForm | undefined {
    const doc = this.doc.pdfLibDocument;
    if (!doc.catalog.AcroForm()) return undefined;
    return doc.getForm();
  }

  #toFieldInfo(field: PDFField): FieldInfo {
    const name = field.getName();
    const type = classify(field);
    const geom = this.#geometryFor(name, field);
    const info: FieldInfo = {
      name,
      type,
      page: geom.page,
      rect: geom.rect,
      value: this.#currentValue(name, field, type),
      readonly: field.isReadOnly(),
      required: field.isRequired(),
    };
    const options = optionsFor(field, type);
    if (options) info.options = options;
    const maxLength = maxLengthOf(field);
    if (maxLength !== undefined) info.maxLength = maxLength;
    return info;
  }

  #currentValue(name: string, field: PDFField, type: FieldType): FieldValue {
    const pending = this.model.pending(name);
    if (pending !== undefined) return pending;
    return readValue(field, type);
  }

  #geometryFor(name: string, field: PDFField): WidgetGeometry {
    const cached = this.#geometry?.get(name)?.[0];
    if (cached) return cached;
    return widgetGeometryFromPdfLib(this.doc.pdfLibDocument, field);
  }

  #validate(
    name: string,
    type: FieldType,
    value: FieldValue,
    field: PDFField,
  ): void {
    switch (type) {
      case "text": {
        if (typeof value !== "string") {
          throw new PdfEngineError(`Text field "${name}" expects a string.`);
        }
        const maxLength = maxLengthOf(field);
        if (maxLength !== undefined && value.length > maxLength) {
          throw new PdfEngineError(
            `Text field "${name}" holds at most ${maxLength} character${maxLength === 1 ? "" : "s"}.`,
          );
        }
        return;
      }
      case "checkbox": {
        if (typeof value !== "boolean") {
          throw new PdfEngineError(`Checkbox "${name}" expects a boolean.`);
        }
        return;
      }
      case "radio": {
        if (typeof value !== "string") {
          throw new PdfEngineError(
            `Radio group "${name}" expects a string option (or "" to clear).`,
          );
        }
        if (value !== "") {
          assertOption(name, value, (field as PDFRadioGroup).getOptions());
        }
        return;
      }
      case "dropdown": {
        if (typeof value !== "string") {
          throw new PdfEngineError(
            `Dropdown "${name}" expects a string option (or "" to clear).`,
          );
        }
        const dropdown = field as PDFDropdown;
        if (value !== "" && !dropdown.isEditable()) {
          assertOption(name, value, dropdown.getOptions());
        }
        return;
      }
      case "listbox": {
        if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
          throw new PdfEngineError(
            `Listbox "${name}" expects an array of string options.`,
          );
        }
        const options = (field as PDFOptionList).getOptions();
        for (const v of value) assertOption(name, v, options);
        return;
      }
      case "signature": {
        throw new PdfEngineError(
          `Cannot set a value on signature field "${name}" (use Sign instead).`,
        );
      }
    }
  }

  #flattenSubset(form: PDFForm, fields: PDFField[]): void {
    const doc = this.doc.pdfLibDocument;
    for (const field of fields) {
      for (const widget of field.acroField.getWidgets()) {
        const page = widgetPage(doc, widget);
        const ref = widgetAppearanceRef(field, widget);
        if (!page || !ref) continue;
        const xObjectKey = page.node.newXObject("FlatWidget", ref);
        const { x, y } = widget.getRectangle();
        page.pushOperators(
          PDFOperator.of(PDFOperatorNames.PushGraphicsState),
          PDFOperator.of(PDFOperatorNames.ConcatTransformationMatrix, [
            PDFNumber.of(1),
            PDFNumber.of(0),
            PDFNumber.of(0),
            PDFNumber.of(1),
            PDFNumber.of(x),
            PDFNumber.of(y),
          ]),
          PDFOperator.of(PDFOperatorNames.DrawObject, [xObjectKey]),
          PDFOperator.of(PDFOperatorNames.PopGraphicsState),
        );
      }
      form.removeField(field);
    }
  }
}

function classify(field: PDFField): FieldType {
  if (field instanceof PDFTextField) return "text";
  if (field instanceof PDFCheckBox) return "checkbox";
  if (field instanceof PDFRadioGroup) return "radio";
  if (field instanceof PDFDropdown) return "dropdown";
  if (field instanceof PDFOptionList) return "listbox";
  if (field instanceof PDFSignature) return "signature";
  throw new PdfEngineError(
    `Forms: unsupported field type for "${field.getName()}".`,
  );
}

function readValue(field: PDFField, type: FieldType): FieldValue {
  switch (type) {
    case "text":
      return (field as PDFTextField).getText() ?? "";
    case "checkbox":
      return (field as PDFCheckBox).isChecked();
    case "radio":
      return (field as PDFRadioGroup).getSelected() ?? "";
    case "dropdown":
      return (field as PDFDropdown).getSelected()[0] ?? "";
    case "listbox":
      return [...(field as PDFOptionList).getSelected()];
    case "signature":
      return "";
  }
}

/** The text of a field's appearance: pdf-lib draws every option of a list, chosen or not. */
function drawnText(field: PDFField, value?: FieldValue): string {
  if (field instanceof PDFTextField || field instanceof PDFDropdown) {
    return String(value ?? readValue(field, classify(field)));
  }
  return field instanceof PDFOptionList ? field.getOptions().join("") : "";
}

function maxLengthOf(field: PDFField): number | undefined {
  return field instanceof PDFTextField ? field.getMaxLength() : undefined;
}

function optionsFor(field: PDFField, type: FieldType): string[] | undefined {
  switch (type) {
    case "radio":
      return (field as PDFRadioGroup).getOptions();
    case "dropdown":
      return (field as PDFDropdown).getOptions();
    case "listbox":
      return (field as PDFOptionList).getOptions();
    default:
      return undefined;
  }
}

function applyValue(field: PDFField, value: FieldValue): void {
  if (field instanceof PDFTextField) {
    field.setText(typeof value === "string" ? value : String(value));
  } else if (field instanceof PDFCheckBox) {
    if (value === true) field.check();
    else field.uncheck();
  } else if (field instanceof PDFRadioGroup) {
    if (value === "" || value === undefined) field.clear();
    else field.select(String(value));
  } else if (field instanceof PDFDropdown) {
    if (value === "") field.clear();
    else field.select(String(value));
  } else if (field instanceof PDFOptionList) {
    const values = Array.isArray(value) ? value : [String(value)];
    if (values.length === 0) field.clear();
    else field.select(values);
  }
}

function assertOption(name: string, value: string, options: string[]): void {
  if (!options.includes(value)) {
    throw new PdfEngineError(
      `"${value}" is not a valid option for "${name}" (options: ${options
        .map((o) => `"${o}"`)
        .join(", ")}).`,
    );
  }
}

function widgetGeometryFromPdfLib(
  doc: PDFDocument,
  field: PDFField,
): WidgetGeometry {
  const widget = field.acroField.getWidgets()[0];
  if (!widget) return { page: 1, rect: [0, 0, 0, 0] };
  const { x, y, width, height } = widget.getRectangle();
  const rect: Rect = [x, y, x + width, y + height];
  const page = widgetPage(doc, widget);
  const index = page ? doc.getPages().indexOf(page) : -1;
  return { page: index >= 0 ? index + 1 : 1, rect };
}

function widgetPage(
  doc: PDFDocument,
  widget: PDFWidgetAnnotation,
): PDFPage | undefined {
  const pages = doc.getPages();
  const pageRef = widget.P();
  if (pageRef) {
    const byRef = pages.find((p) => p.ref === pageRef);
    if (byRef) return byRef;
  }
  const widgetRef = doc.context.getObjectRef(widget.dict);
  if (widgetRef) {
    const found = doc.findPageForAnnotationRef(widgetRef);
    if (found) return found;
  }
  return pages[0];
}

function widgetAppearanceRef(
  field: PDFField,
  widget: PDFWidgetAnnotation,
): PDFRef | undefined {
  let refOrDict = widget.getNormalAppearance();
  if (
    refOrDict instanceof PDFDict &&
    (field instanceof PDFCheckBox || field instanceof PDFRadioGroup)
  ) {
    const value = (
      field.acroField as unknown as { getValue(): PDFName }
    ).getValue();
    const ref = refOrDict.get(value) ?? refOrDict.get(PDFName.of("Off"));
    if (ref instanceof PDFRef) refOrDict = ref;
  }
  return refOrDict instanceof PDFRef ? refOrDict : undefined;
}
