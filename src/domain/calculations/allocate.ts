/**
 * Splits `total` into integer parts proportional to `weights` using the largest-remainder method.
 *
 * - Each part is floor(total * weight / sum). The leftover minor units go to the parts with
 *   the largest fractional remainder. Ties go to the lower index, so the result depends only
 *   on the input order (selection order), never on chance.
 * - The parts always sum to `total` exactly.
 *
 * Equal split is the special case where every weight is 1: the remainder then goes to the
 * first participants in selection order.
 *
 * Requires: total >= 0, every weight >= 0, and at least one weight > 0.
 */
export function distributeByWeights(total: bigint, weights: readonly bigint[]): bigint[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0n);
  if (weightSum <= 0n) {
    throw new Error('distributeByWeights requires a positive total weight');
  }

  const parts = weights.map((weight) => (total * weight) / weightSum);
  const remainders = weights.map((weight) => (total * weight) % weightSum);
  const leftover = total - parts.reduce((sum, part) => sum + part, 0n);

  const order = weights
    .map((_, index) => index)
    .sort((a, b) => {
      if (remainders[a] !== remainders[b]) {
        return remainders[a]! > remainders[b]! ? -1 : 1;
      }
      return a - b;
    });

  for (let i = 0n; i < leftover; i++) {
    parts[order[Number(i)]!]! += 1n;
  }
  return parts;
}
