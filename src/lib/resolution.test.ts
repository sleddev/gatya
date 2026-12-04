/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clauseStr, groundModel, isHornClause, isTautology, litStr, parseClause, parseLiteral, resolve, substStr, unify } from './resolution.ts';

const L = (s: string) => parseLiteral(s);
const C = (s: string) => parseClause(s);

test('literals and clauses round-trip', () => {
  assert.equal(litStr(L('¬p(f(z, g(a,y)), h(z))')), '¬p(f(z, g(a, y)), h(z))');
  assert.equal(clauseStr(C('¬p ∨ q ∨ ¬p')), '{¬p, q}');
  assert.equal(clauseStr(C('{}')), '□');
  assert.deepEqual(L('u').args, []);
});

test('2.72. Példa: the mgu, step by step', () => {
  const u = unify([L('¬p(f(z, g(a,y)), h(z))'), L('¬p(f(f(u,v), w), h(f(a,b)))')]);
  assert.ok(u.ok);
  assert.equal(substStr(u.s), '[z/f(u, v)][w/g(a, y)][u/a][v/b]');
  assert.equal(litStr(u.result), '¬p(f(f(a, b), g(a, y)), h(f(a, b)))');
  assert.equal(u.steps.length, 4);
});

test('lecture 9 unifier example {p(g(x), y), p(y, g(a))}', () => {
  const u = unify([L('p(g(x), y)'), L('p(y, g(a))')]);
  assert.ok(u.ok);
  assert.equal(litStr(u.result), 'p(g(a), g(a))');
});

test('symbol clash and occurs check', () => {
  const a = unify([L('p(f(x), y)'), L('p(g(x), y)')]);
  assert.ok(!a.ok && a.fail.kind === 'clash');
  const b = unify([L('p(x)'), L('p(f(x))')]);
  assert.ok(!b.ok && b.fail.kind === 'occurs');
});

test('lecture 9 resolvent: rename, select two literals, mgu', () => {
  const c1 = C('p(f(x)), ¬q(z), p(z)');
  const c2 = C('¬p(x), r(g(x), a)');
  const r = resolve(c1, [0, 2], c2, [0]);
  assert.ok(r.ok);
  assert.equal(substStr(r.renaming), '[x/y]');
  assert.equal(clauseStr(r.resolvent), '{¬q(f(x)), r(g(f(x)), a)}');
});

test('the 15-step derivation of lecture 9 reaches □', () => {
  const S = [
    C('¬p(v), q(v), r(v, f(v))'),
    C('¬p(x), q(x), s(f(x))'),
    C('p(a)'),
    C('t(a)'),
    C('¬r(a, z), t(z)'),
    C('¬t(w), ¬q(w)'),
    C('¬t(y), ¬s(y)'),
  ];
  const step = (i: number, a: number, j: number, b: number) => {
    const r = resolve(S[i - 1], [a], S[j - 1], [b]);
    assert.ok(r.ok, `Res(${i}, ${j})`);
    S.push(r.resolvent);
    return clauseStr(r.resolvent);
  };
  assert.equal(step(1, 0, 3, 0), '{q(a), r(a, f(a))}'); // 8
  assert.equal(step(4, 0, 6, 0), '{¬q(a)}'); // 9
  assert.equal(step(8, 0, 9, 0), '{r(a, f(a))}'); // 10
  assert.equal(step(2, 2, 7, 1), '{¬p(x), q(x), ¬t(f(x))}'); // 11
  assert.equal(step(3, 0, 11, 0), '{q(a), ¬t(f(a))}'); // 12
  assert.equal(step(9, 0, 12, 0), '{¬t(f(a))}'); // 13
  assert.equal(step(5, 1, 13, 0), '{¬r(a, f(a))}'); // 14
  assert.equal(step(10, 0, 14, 0), '□'); // 15
});

test('propositional: resolving on one pair of two leaves a tautology', () => {
  const r = resolve(C('p, q'), [0], C('¬p, ¬q'), [0]);
  assert.ok(r.ok && isTautology(r.resolvent));
});

test('wrong selections are explained', () => {
  const r = resolve(C('p, q'), [0], C('p, ¬q'), [0]);
  assert.ok(!r.ok);
});

test('ground satisfiability (lecture 8, 12.I.8 (b) is not a consequence)', () => {
  const S = ['X, Y', '¬X, Z, U', '¬Z, V', '¬Z, W', '¬W, S, ¬V', '¬U', '¬Y'].map(C);
  assert.ok(groundModel(S));
  assert.equal(groundModel(['p', '¬p, q', '¬r', '¬p, ¬q, r'].map(C)), null);
});

test('Horn clauses', () => {
  assert.ok(isHornClause(C('¬p, ¬r, s')));
  assert.ok(!isHornClause(C('p, q')));
});

// The scripted solutions of the RezolucioMuhely widgets on the logic pages must replay to □.
const replay = (src: string[], steps: [number, number[], number, number[]][]) => {
  const S = src.map(C);
  for (const [i, a, j, b] of steps) {
    const r = resolve(S[i - 1], a, S[j - 1], b);
    assert.ok(r.ok, `Res(${i}, ${j}): ${r.ok ? '' : r.reason}`);
    S.push(r.resolvent);
  }
  return S.map(clauseStr);
};

test('widget solutions replay to □', () => {
  const big = replay(
    ['¬p(v), q(v), r(v, f(v))', '¬p(x), q(x), s(f(x))', 'p(a)', 't(a)', '¬r(a, z), t(z)', '¬t(w), ¬q(w)', '¬t(y), ¬s(y)'],
    [[1, [0], 3, [0]], [4, [0], 6, [0]], [8, [0], 9, [0]], [2, [2], 7, [1]], [3, [0], 11, [0]], [9, [0], 12, [0]], [5, [1], 13, [0]], [10, [0], 14, [0]]]
  );
  assert.equal(big.at(-1), '□');
  const f1 = replay(['p(x)', '¬p(f(y)), r(y)', '¬r(g(x, y))'], [[1, [0], 2, [0]], [4, [0], 3, [0]]]);
  assert.deepEqual(f1.slice(3), ['{r(y)}', '□']);
  const f2 = replay(['¬p(z, a), ¬p(z, x), ¬p(x, z)', 'p(z, f(z)), p(z, a)', 'p(f(z), z), p(z, a)'], [[1, [0, 1], 3, [0]], [2, [0], 4, [0]], [1, [0, 1, 2], 5, [0]]]);
  assert.deepEqual(f2.slice(3), ['{¬p(a, f(a)), p(a, a)}', '{p(a, a)}', '□']);
  const p7 = replay(['¬T(x), Í(x)', '¬D(x), ¬Í(x)', 'D(a)', 'I(a)', '¬I(x), T(x)'], [[5, [0], 4, [0]], [6, [0], 1, [0]], [7, [0], 2, [1]], [8, [0], 3, [0]]]);
  assert.deepEqual(p7.slice(5), ['{T(a)}', '{Í(a)}', '{¬D(a)}', '□']);
  const p5 = replay(['R(x, y)', '¬R(y, f(x, y)), ¬R(f(x, y), f(x, y))'], [[1, [0], 2, [0]], [1, [0], 3, [0]]]);
  assert.deepEqual(p5.slice(2), ['{¬R(f(u, z), f(u, z))}', '□']);
});

test('R1 and R2 (gyak08)', () => {
  assert.equal(groundModel(['¬J, A', '¬B, ¬A', 'B', 'J'].map(C)), null);
  assert.ok(groundModel(['B, S', '¬J, S', '¬S, B', 'B', 'J'].map(C)));
});

test('2. ZH-gyakorló: tasks 5–7', () => {
  assert.ok(groundModel(['X, Y', '¬X, Z', '¬Y, Z', '¬Z, ¬X'].map(C)));
  const u = unify([L('q(x, f(a), x)'), L('q(g(y), f(y), z)')]);
  assert.ok(u.ok && substStr(u.s) === '[x/g(y)][y/a][z/g(a)]');
  const s7 = replay(['¬E(x), H(x)', '¬E(f(x)), E(x)', 'E(f(s))', '¬H(s)'], [[1, [1], 4, [0]], [2, [1], 5, [0]], [3, [0], 6, [0]]]);
  assert.deepEqual(s7.slice(4), ['{¬E(s)}', '{¬E(f(s))}', '□']);
});
