/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bezier, bezierPolynomial, bezierTangent, deCasteljau, fitConditions, fitCurve } from './curves.ts';
import { horner } from './poly.ts';

const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;
const nearAll = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => near(x, b[i]));

test('two points and two tangents (hermite2p2e.m)', () => {
  // P(0) = (2, 2), P(1) = (8, 1), P′(0) = (2, 4), P′(1) = (2, −6)
  const c = fitCurve([
    { t: 0, p: [2, 2] },
    { t: 1, p: [8, 1] },
    { t: 0, v: [2, 4] },
    { t: 1, v: [2, -6] },
  ]);
  assert.ok(c);
  assert.ok(nearAll(c.x, [-8, 12, 2, 2]));
  assert.ok(nearAll(c.y, [0, -5, 4, 2]));
});

test('four points at t = −1, 0, 2, 3 (practice sheet 6.)', () => {
  const ts = [-1, 0, 2, 3];
  const xs = [-2, 4, 6, 10];
  const x = fitConditions(ts.map((t, i) => ({ t, d: 0, v: xs[i] })));
  assert.ok(x);
  assert.ok(nearAll(x, [2 / 3, -7 / 3, 3, 4]));
});

test('three points and a start tangent (practice sheet 7.)', () => {
  const c = fitCurve([
    { t: 0, p: [-2, -2] },
    { t: 1, p: [6, -2] },
    { t: 1.5, p: [10, 2] },
    { t: 0, v: [6, -4] },
  ]);
  assert.ok(c);
  assert.ok(nearAll(c.x, [-4 / 3, 10 / 3, 6, -2]));
  assert.ok(nearAll(c.y, [8 / 9, 28 / 9, -4, -2]));
});

test('a repeated condition is singular', () => {
  assert.equal(
    fitConditions([
      { t: 0, d: 0, v: 1 },
      { t: 0, d: 0, v: 1 },
    ]),
    null
  );
});

const P10: [number, number][] = [
  [10, 20],
  [20, 40],
  [40, 40],
  [50, 20],
  [20, 10],
];

test('Bézier curve starts and ends at the end control points', () => {
  assert.deepEqual(bezier(P10, 0), [10, 20]);
  assert.deepEqual(bezier(P10, 1), [20, 10]);
});

test('Bézier end tangents are n(P₁ − P₀) and n(Pₙ − Pₙ₋₁)', () => {
  assert.deepEqual(bezierTangent(P10, 0), [40, 80]);
  assert.deepEqual(bezierTangent(P10, 1), [-120, -40]);
});

test('Bézier polynomial matches the Bernstein form (practice sheet 10.)', () => {
  const x = bezierPolynomial(P10.map((p) => p[0]));
  const y = bezierPolynomial(P10.map((p) => p[1]));
  assert.ok(nearAll(x, [-10, -80, 60, 40, 10]));
  assert.ok(nearAll(y, [30, 0, -120, 80, 20]));
  for (const t of [0.2, 0.5, 0.9]) {
    const [bx, by] = bezier(P10, t);
    assert.ok(near(horner(x, t), bx) && near(horner(y, t), by));
  }
});

test('de Casteljau ends in the curve point', () => {
  const L = deCasteljau(P10, 0.3);
  assert.equal(L.length, 5);
  const [p] = L[4];
  const q = bezier(P10, 0.3);
  assert.ok(near(p[0], q[0]) && near(p[1], q[1]));
});
