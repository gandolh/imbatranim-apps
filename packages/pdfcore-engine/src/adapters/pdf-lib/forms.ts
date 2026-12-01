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
import {
  readFormGeometry,
  type WidgetGeometry,
} from "../pdfjs/form-geometry.js";

export class PdfLibForms implements Forms {
  #geometry: Map<string, WidgetGeometry[]> | undefined;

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
      throw new PdfEngineError(`Forms.set: unknown field "${name}".`);
    }
    const type = classify(field);
    this.#validate(name, type, value, field);
    this.model.set(name, value);
  }

  flatten(names?: string[]): void {
    this.model.queueFlatten(names);
  }

  async primeGeometry(): Promise<void> {
    const bytes = await this.doc.pdfLibDocument.save();
    this.#geometry = await readFormGeometry(bytes);
  }

  async commit(): Promise<void> {
    if (!this.model.hasWork()) return;
    const form = this.#form();

    const staged: PDFField[] = [];
    for (const [name, value] of this.model.entries()) {
      const field = form.getFieldMaybe(name);
      if (field) {
        applyValue(field, value);
        staged.push(field);
      }
    }

    const font = form.getDefaultFont();
    for (const field of staged) {
      try {
        field.defaultUpdateAppearances(font);
      } catch (err) {
        throw new PdfEngineError(
          `Forms.commit: could not render appearance for field "${field.getName()}" with the default font (value may contain characters outside WinAnsi): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    if (this.model.flattenAll) {
      form.flatten();
    } else {
      const subset = form
        .getFields()
        .filter((f) => this.model.shouldFlatten(f.getName()));
      if (subset.length > 0) this.#flattenSubset(form, subset);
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
          throw new PdfEngineError(
            `Forms.set: text field "${name}" expects a string.`,
          );
        }
        const maxLength = maxLengthOf(field);
        if (maxLength !== undefined && value.length > maxLength) {
          throw new PdfEngineError(
            `Forms.set: text field "${name}" holds at most ${maxLength} character${maxLength === 1 ? "" : "s"}.`,
          );
        }
        return;
      }
      case "checkbox": {
        if (typeof value !== "boolean") {
          throw new PdfEngineError(
            `Forms.set: checkbox "${name}" expects a boolean.`,
          );
        }
        return;
      }
      case "radio": {
        if (typeof value !== "string") {
          throw new PdfEngineError(
            `Forms.set: radio group "${name}" expects a string option (or "" to clear).`,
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
            `Forms.set: dropdown "${name}" expects a string option (or "" to clear).`,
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
            `Forms.set: listbox "${name}" expects an array of string options.`,
          );
        }
        const options = (field as PDFOptionList).getOptions();
        for (const v of value) assertOption(name, v, options);
        return;
      }
      case "signature": {
        throw new PdfEngineError(
          `Forms.set: cannot set a value on signature field "${name}" (use Sign instead).`,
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
      `Forms.set: "${value}" is not a valid option for "${name}" (options: ${options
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
