import type {
  Annotation,
  AnnotationPatch,
  AnnotationSpec,
} from "../capabilities/Annotate.js";

export class AnnotationModel {
  readonly #byId = new Map<string, Annotation>();
  readonly #seeded = new Set<string>();
  readonly #dirty = new Set<string>();
  readonly #removed = new Set<string>();
  #seq = 0;

  add(spec: AnnotationSpec): string {
    const id = `anno_${++this.#seq}`;
    this.#byId.set(id, { ...spec, id });
    return id;
  }

  seed(annotation: Annotation): void {
    this.#byId.set(annotation.id, annotation);
    this.#seeded.add(annotation.id);
  }

  update(id: string, patch: AnnotationPatch): void {
    const existing = this.#byId.get(id);
    if (!existing) return;
    this.#byId.set(id, { ...existing, ...patch });
    if (this.#seeded.has(id)) this.#dirty.add(id);
  }

  delete(id: string): void {
    if (!this.#byId.has(id)) return;
    this.#byId.delete(id);
    if (this.#seeded.has(id)) {
      this.#removed.add(id);
      this.#dirty.delete(id);
    }
  }

  list(page?: number): Annotation[] {
    const all = [...this.#byId.values()];
    return page === undefined ? all : all.filter((a) => a.page === page);
  }

  get size(): number {
    return this.#byId.size;
  }

  isSeeded(id: string): boolean {
    return this.#seeded.has(id);
  }

  toWrite(): Annotation[] {
    return [...this.#byId.values()].filter(
      (a) => !this.#seeded.has(a.id) || this.#dirty.has(a.id),
    );
  }

  toRemove(): string[] {
    return [...this.#removed, ...this.#dirty];
  }

  markCommitted(): void {
    for (const id of this.#byId.keys()) this.#seeded.add(id);
    this.#dirty.clear();
    this.#removed.clear();
  }
}
