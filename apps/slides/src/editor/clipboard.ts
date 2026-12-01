import type { Clip } from "../engine/edits";

let clip: { clip: Clip; part: string; pastes: number } | null = null;

export function setClip(next: Clip | null, part: string): void {
  clip = next ? { clip: next, part, pastes: 0 } : null;
}

export function takeClip(deck: object, part: string): { clip: Clip; offset: number } | null {
  if (!clip) return null;
  const sameSlide = clip.clip.deckKey === deck && clip.part === part;
  if (sameSlide) clip.pastes++;
  return { clip: clip.clip, offset: sameSlide ? clip.pastes * 182880 : 0 };
}

export function hasClip(): boolean {
  return clip !== null;
}
