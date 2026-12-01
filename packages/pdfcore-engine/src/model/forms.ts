import type { FieldValue } from "../capabilities/Forms.js";

export class FormModel {
  readonly #pending = new Map<string, FieldValue>();
  readonly #flatten = new Set<string>();
  #flattenAll = false;

  set(name: string, value: FieldValue): void {
    this.#pending.set(name, value);
  }

  pending(name: string): FieldValue | undefined {
    return this.#pending.get(name);
  }

  entries(): [string, FieldValue][] {
    return [...this.#pending.entries()];
  }

  queueFlatten(names?: string[]): void {
    if (!names || names.length === 0) {
      this.#flattenAll = true;
      return;
    }
    for (const n of names) this.#flatten.add(n);
  }

  shouldFlatten(name: string): boolean {
    return this.#flattenAll || this.#flatten.has(name);
  }

  get flattenAll(): boolean {
    return this.#flattenAll;
  }

  hasWork(): boolean {
    return this.#pending.size > 0 || this.#flattenAll || this.#flatten.size > 0;
  }
}
