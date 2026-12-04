/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parse } from './logic.ts';
import { analyse, autoTableau, expand, leafStatus, makeRoot, pretty } from './tableau.ts';

const P = (s: string, fo = false) => parse(s, fo).ast;
const run = (s: string, fo = false) => autoTableau(makeRoot(P(s, fo))).result;
/** Γ ⊨ A  ⇔  the tableau of Γ ∪ {¬A} is closed */
const follows = (prem: string[], concl: string, fo = false) => {
  const fs = [...prem.map((p) => P(p, fo)), P(`¬(${concl})`, fo)];
  return autoTableau(makeRoot(fs[0], fs.slice(1))).result;
};

test('α/β/γ/δ classification', () => {
  assert.equal(analyse(P('¬(p ⊃ q)')).kind, 'alfa');
  assert.equal(analyse(P('¬(p ∧ q)')).kind, 'beta');
  assert.equal(analyse(P('¬∃x P(x)', true)).kind, 'gamma');
  assert.equal(analyse(P('¬∀x P(x)', true)).kind, 'delta');
  assert.deepEqual(analyse(P('p ⊃ q')).parts.map(pretty), ['¬p', 'q']);
});

test('lecture 5 propositional examples', () => {
  assert.equal(run('p ∧ (¬q ∨ ¬p)'), 'nyitott');
  assert.equal(run('(p ∨ q) ∧ (¬p ∧ ¬q)'), 'zart');
  assert.equal(run('¬(X ∨ (Y ∧ Z) ⊃ (X ∨ Y) ∧ (X ∨ Z))'), 'zart');
});

test('lecture 5 first-order examples', () => {
  assert.equal(run('¬(∀x(P(x) ⊃ Q(x)) ⊃ (∀x P(x) ⊃ ∀x Q(x)))', true), 'zart');
  assert.equal(run('¬(∀x(P(x) ∨ Q(x)) ⊃ ∀x P(x) ∨ ∀x Q(x))', true), 'nyitott');
  assert.equal(run('∀x ∃y p(x, y)', true), 'ismeretlen');
  assert.equal(run('∀x p(a, x)', true), 'nyitott');
});

test('δ uses a new constant, γ keeps the formula', () => {
  const r = makeRoot(P('∃x ¬P(x) ∧ ∀x P(x)', true));
  const [k] = expand(r, 0);
  const [d] = expand(k, k.U.findIndex((f) => analyse(f).kind === 'delta'));
  assert.deepEqual(d.C, ['a1']);
  const [g] = expand(d, d.U.findIndex((f) => analyse(f).kind === 'gamma'), 'a1');
  assert.equal(g.U.length, 3);
  assert.equal(leafStatus(g), 'zart');
});

// The practice sheet (gyak05) answers that the content pages state.
test('7.I.21', () => {
  assert.equal(follows(['X ⊃ ¬Y'], 'X ⊃ (Y ⊃ Z)'), 'zart');
  assert.equal(follows(['¬X ∨ Y', 'Z ⊃ ¬Y'], 'X ⊃ ¬Z'), 'zart');
  assert.equal(follows(['(X ∨ Y) ⊃ (Z ∧ U)', '(U ∨ V) ⊃ W'], 'X ⊃ W'), 'zart');
  assert.equal(follows(['X ⊃ Y', '¬Z ⊃ ¬Y', '¬Z ∨ ¬U'], 'U ⊃ ¬X'), 'zart');
});

test('2.7, 2.9, 8.I.6 (c)', () => {
  assert.equal(run('¬((A ⊃ B) ∨ (B ⊃ C))'), 'zart');
  assert.equal(follows(['(A ∧ B) ⊃ C'], '(A ⊃ C) ∨ (B ⊃ C)'), 'zart');
  assert.equal(run('¬(((X ⊃ Y) ⊃ X) ⊃ (X ∨ Y))'), 'zart');
});

test('7.I.23 (b): affirming the consequent is not valid', () => {
  // p: a 2 prím, q: a 2 a legkisebb prím, r: az 1 nem prím
  assert.equal(follows(['p ⊃ q', 'q ⊃ r', 'r'], 'p'), 'nyitott');
});

test('7.P.5 (c) and (e)', () => {
  assert.equal(run('¬(∃x ∀y Q(x, y) ⊃ ∀y ∃x Q(x, y))', true), 'zart');
  assert.equal(run('¬(∀x P(x) ∨ ∃x R(x) ⊃ ∀x (P(x) ∨ R(x)))', true), 'nyitott');
});

test('7.P.17 (m) and (g)', () => {
  assert.equal(follows(['∀x (B(x) ⊃ G(x) ∧ R(x))', '∃x (B(x) ∧ O(x))'], '∃x (O(x) ∧ R(x))', true), 'zart');
  assert.equal(follows(['∀x (L(x) ⊃ M(x) ∨ I(x))', '∃x (¬M(x) ∧ L(x))'], '∃x (I(x) ∧ ¬M(x))', true), 'zart');
});

test('7.P.17: the test/subtest argument', () => {
  assert.equal(follows(['∀x (S(x) ⊃ K(x) ∧ ∀y (A(y, x) ⊃ S(y)))'], 'A(t1, t) ∧ S(t) ⊃ S(t1)', true), 'zart');
});
