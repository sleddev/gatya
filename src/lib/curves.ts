// Parametric curves from the SzMV labs: polynomial curves fitted to point and tangent conditions
// (the lab's "Hermite-ív") and Bézier curves. Polynomials use the poly.ts convention: highest degree first.
import { solveLinear } from './poly.ts';

export type P2 = [number, number];

/** One condition on a coordinate polynomial: its value (d = 0) or its derivative (d = 1) at t. */
export interface Condition {
  t: number;
  d: 0 | 1;
  v: number;
}

/**
 * The unique polynomial of degree n − 1 meeting n conditions, like the lab's MATLAB `solve(eqs, …)`.
 * Returns null when the system is singular (e.g. the same condition twice).
 */
export function fitConditions(conds: Condition[]): number[] | null {
  const n = conds.length;
  const row = ({ t, d }: Condition) =>
    Array.from({ length: n }, (_, i) => {
      const p = n - 1 - i;
      if (d === 0) return t ** p;
      return p === 0 ? 0 : p * t ** (p - 1);
    });
  return solveLinear(
    conds.map(row),
    conds.map((c) => c.v)
  );
}

/** A point the curve passes through at parameter t, or a tangent vector it has at t. */
export type CurveCondition = { t: number; p: P2 } | { t: number; v: P2 };

/** x(t) and y(t) for a list of point/tangent conditions, fitted separately per coordinate. */
export function fitCurve(conds: CurveCondition[]): { x: number[]; y: number[] } | null {
  const per = (k: 0 | 1) => conds.map((c): Condition => ('p' in c ? { t: c.t, d: 0, v: c.p[k] } : { t: c.t, d: 1, v: c.v[k] }));
  const x = fitConditions(per(0));
  const y = fitConditions(per(1));
  return x && y ? { x, y } : null;
}

export const binomial = (n: number, k: number) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};

/** Bernstein polynomial B_{i,n}(t) = C(n, i) tⁱ (1 − t)ⁿ⁻ⁱ. */
export const bernstein = (n: number, i: number, t: number) => binomial(n, i) * t ** i * (1 - t) ** (n - i);

/** Point of the Bézier curve with control points P₀ … Pₙ at t ∈ [0, 1]. */
export function bezier(P: P2[], t: number): P2 {
  const n = P.length - 1;
  return P.reduce<P2>(
    (s, p, i) => {
      const b = bernstein(n, i, t);
      return [s[0] + b * p[0], s[1] + b * p[1]];
    },
    [0, 0]
  );
}

/** Tangent vector of the Bézier curve: n · Σ B_{i,n−1}(t) (Pᵢ₊₁ − Pᵢ). */
export function bezierTangent(P: P2[], t: number): P2 {
  const n = P.length - 1;
  if (n < 1) return [0, 0];
  const D = P.slice(1).map((p, i): P2 => [n * (p[0] - P[i][0]), n * (p[1] - P[i][1])]);
  return bezier(D, t);
}

/** The de Casteljau levels at t: level 0 is the control polygon, the last level is the curve point. */
export function deCasteljau(P: P2[], t: number): P2[][] {
  const levels = [P];
  while (levels[levels.length - 1].length > 1) {
    const L = levels[levels.length - 1];
    levels.push(L.slice(1).map((q, i): P2 => [(1 - t) * L[i][0] + t * q[0], (1 - t) * L[i][1] + t * q[1]]));
  }
  return levels;
}

/** Expanded power-basis coefficients (highest first) of one coordinate of a Bézier curve. */
export function bezierPolynomial(values: number[]): number[] {
  const n = values.length - 1;
  const c = new Array<number>(n + 1).fill(0); // c[k] = coefficient of t^k
  values.forEach((v, i) => {
    // C(n,i) tⁱ (1 − t)ⁿ⁻ⁱ = C(n,i) Σ_j C(n−i, j) (−1)^j t^(i+j)
    for (let j = 0; j <= n - i; j++) c[i + j] += v * binomial(n, i) * binomial(n - i, j) * (-1) ** j;
  });
  return c.reverse();
}
