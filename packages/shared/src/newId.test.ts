import { afterEach, describe, expect, it, vi } from "vitest";
import { newId } from "./newId";

const draws = (high: number, low: number) =>
  vi.spyOn(crypto, "getRandomValues").mockImplementation((into) => {
    (into as Uint32Array).set([high, low]);
    return into;
  });

describe("a new id", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is 1 at the least and 2^52 at the most", () => {
    draws(0, 0);
    expect(newId()).toBe(1);
    draws(0xffffffff, 0xffffffff);
    expect(newId()).toBe(4503599627370496);
  });

  it("takes all 52 bits it draws, so two windows don't meet on one", () => {
    draws(0, 1);
    expect(newId()).toBe(2);
    draws(1, 0);
    expect(newId()).toBe(4294967297);
    draws(0x80000, 0);
    expect(newId()).toBe(2251799813685249);
  });

  it("is another one each time", () => {
    const ids = Array.from({ length: 1000 }, newId);
    expect(new Set(ids).size).toBe(1000);
  });
});
