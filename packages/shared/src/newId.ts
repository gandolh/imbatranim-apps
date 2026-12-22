const HIGH_BITS = 2 ** 20;
const LOW_WORD = 2 ** 32;

export function newId(): number {
  const [high, low] = crypto.getRandomValues(new Uint32Array(2));
  return (high % HIGH_BITS) * LOW_WORD + low + 1;
}
