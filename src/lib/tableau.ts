// Semantic tableaux (szemantikus tábla) as in lectures 5–6 of "Az informatika logikai alapjai".
//
// A node carries U(l), a set of formulas, and C(l), the constants introduced so far.
//   α: ¬¬A, A ∧ B, ¬(A ∨ B), ¬(A ⊃ B)      → one child with both parts
//   β: ¬(A ∧ B), A ∨ B, A ⊃ B              → two children
//   γ: ∀x A, ¬∃x A                         → A(c) added for a constant c; the γ formula stays
//   δ: ∃x A, ¬∀x A                         → A(a') with a new constant a'; the δ formula is removed
// ≡ is not in the lecture's tables; it is handled as A ≡ B: β with (A ∧ B) and (¬A ∧ ¬B).
import { minimal } from './course.ts';
import type { Formula, Term } from './logic.ts';
import { show } from './logic.ts';

export type RuleKind = 'alfa' | 'beta' | 'gamma' | 'delta' | 'literal';

export interface Analysis {
  kind: RuleKind;
  parts: Formula[];
  /** γ/δ: the variable and the body to instantiate */
  q?: { x: string; body: Formula; neg: boolean };
}

const not = (a: Formula): Formula => ({ t: 'not', a });
const bin = (op: '∧' | '∨' | '⊃', a: Formula, b: Formula): Formula => ({ t: 'bin', op, a, b });

export function analyse(f: Formula): Analysis {
  if (f.t === 'bin') {
    if (f.op === '∧') return { kind: 'alfa', parts: [f.a, f.b] };
    if (f.op === '∨') return { kind: 'beta', parts: [f.a, f.b] };
    if (f.op === '⊃') return { kind: 'beta', parts: [not(f.a), f.b] };
    return { kind: 'beta', parts: [bin('∧', f.a, f.b), bin('∧', not(f.a), not(f.b))] };
  }
  if (f.t === 'q') return { kind: f.q === '∀' ? 'gamma' : 'delta', parts: [], q: { x: f.x, body: f.a, neg: false } };
  if (f.t === 'not') {
    const g = f.a;
    if (g.t === 'not') return { kind: 'alfa', parts: [g.a] };
    if (g.t === 'bin') {
      if (g.op === '∧') return { kind: 'beta', parts: [not(g.a), not(g.b)] };
      if (g.op === '∨') return { kind: 'alfa', parts: [not(g.a), not(g.b)] };
      if (g.op === '⊃') return { kind: 'alfa', parts: [g.a, not(g.b)] };
      return { kind: 'beta', parts: [bin('∧', g.a, not(g.b)), bin('∧', not(g.a), g.b)] };
    }
    if (g.t === 'q') return { kind: g.q === '∃' ? 'gamma' : 'delta', parts: [], q: { x: g.x, body: g.a, neg: true } };
  }
  return { kind: 'literal', parts: [] };
}

const subTerm = (t: Term, x: string, c: string): Term =>
  t.t === 'v' ? (t.n === x ? { t: 'c', n: c } : t) : t.t === 'f' ? { ...t, args: t.args.map((a) => subTerm(a, x, c)) } : t;

/** A with the free occurrences of x replaced by the constant c. */
export function instantiate(f: Formula, x: string, c: string): Formula {
  switch (f.t) {
    case 'var':
      return f;
    case 'atom':
      return { ...f, args: f.args.map((a) => subTerm(a, x, c)) };
    case 'not':
      return { t: 'not', a: instantiate(f.a, x, c) };
    case 'bin':
      return { t: 'bin', op: f.op, a: instantiate(f.a, x, c), b: instantiate(f.b, x, c) };
    case 'q':
      return f.x === x ? f : { ...f, a: instantiate(f.a, x, c) };
  }
}

/** γ(c) or δ(c) of a quantified (or negated quantified) formula. */
export function quantInstance(a: Analysis, c: string): Formula {
  const body = instantiate(a.q!.body, a.q!.x, c);
  return a.q!.neg ? not(body) : body;
}

export const key = (f: Formula) => show(f);
export const pretty = (f: Formula) => minimal(f);

function termConsts(t: Term, out: Set<string>) {
  if (t.t === 'c') out.add(t.n);
  if (t.t === 'f') t.args.forEach((a) => termConsts(a, out));
}
export function constantsOf(f: Formula, out = new Set<string>()): Set<string> {
  if (f.t === 'atom') f.args.forEach((a) => termConsts(a, out));
  else if (f.t === 'not' || f.t === 'q') constantsOf(f.a, out);
  else if (f.t === 'bin') {
    constantsOf(f.a, out);
    constantsOf(f.b, out);
  }
  return out;
}

/** A complementary pair A, ¬A in the set, if any. */
export function complementPair(U: Formula[]): [Formula, Formula] | null {
  const keys = new Map(U.map((f) => [key(f), f]));
  for (const f of U) if (f.t === 'not' && keys.has(key(f.a))) return [f.a, f];
  return null;
}

export interface TNode {
  id: number;
  U: Formula[];
  C: string[];
  /** γ instances already added on this branch ("formula|constant") */
  used: string[];
  children: TNode[];
  /** how the children were made */
  step?: { formula: Formula; kind: RuleKind; constant?: string };
  status?: 'zart' | 'nyitott';
  pair?: [Formula, Formula];
}

/** A new constant name: a1, a2, … not yet used. */
export function freshConstant(used: Iterable<string>): string {
  const u = new Set(used);
  for (let i = 1; ; i++) if (!u.has(`a${i}`)) return `a${i}`;
}

let nextId = 1;
export const makeRoot = (f: Formula, extra: Formula[] = []): TNode => ({
  id: nextId++,
  U: [f, ...extra],
  C: [...[f, ...extra].reduce((s, g) => constantsOf(g, s), new Set<string>())],
  used: [],
  children: [],
});

const usedKey = (f: Formula, c: string) => `${key(f)}|${c}`;

/** Apply a rule to formula `i` of a leaf. For γ, `c` is the constant (a new one is made if C(l) is empty). */
export function expand(node: TNode, i: number, c?: string): TNode[] {
  const A = node.U[i];
  const a = analyse(A);
  const rest = node.U.filter((_, j) => j !== i);
  const uniq = (fs: Formula[]) => fs.filter((f, j) => fs.findIndex((g) => key(g) === key(f)) === j);
  const child = (U: Formula[], C = node.C, used = node.used): TNode => ({ id: nextId++, U: uniq(U), C, used, children: [] });
  let kids: TNode[];
  if (a.kind === 'alfa') kids = [child([...rest, ...a.parts])];
  else if (a.kind === 'beta') kids = a.parts.map((p) => child([...rest, p]));
  else if (a.kind === 'delta') {
    const n = freshConstant(node.C);
    c = n;
    kids = [child([...rest, quantInstance(a, n)], [...node.C, n])];
  } else if (a.kind === 'gamma') {
    const C = node.C.length ? node.C : [freshConstant([])];
    const n = c ?? C[0];
    kids = [child([...node.U, quantInstance(a, n)], C.includes(n) ? C : [...C, n], [...node.used, usedKey(A, n)])];
    c = n;
  } else return [];
  node.children = kids;
  node.step = { formula: A, kind: a.kind, constant: c };
  return kids;
}

/** Leaf status: closed (complementary pair), open (nothing left to do), or undecided. */
export function leafStatus(n: TNode): 'zart' | 'nyitott' | null {
  const pair = complementPair(n.U);
  if (pair) return 'zart';
  for (const f of n.U) {
    const a = analyse(f);
    if (a.kind === 'alfa' || a.kind === 'beta' || a.kind === 'delta') return null;
    if (a.kind === 'gamma') {
      if (!n.C.length || n.C.some((c) => !n.used.includes(usedKey(f, c)))) return null;
    }
  }
  return 'nyitott';
}

/** Is applying γ to formula i with constant c still new on this leaf? */
export const gammaIsNew = (n: TNode, i: number, c: string) => !n.used.includes(usedKey(n.U[i], c));

/**
 * Build a whole tableau with the lecture's strategy: close if possible, else α, δ, β, and only
 * then γ with every constant. Stops after `limit` nodes (infinite branches): result 'ismeretlen'.
 */
export function autoTableau(root: TNode, limit = 400): { result: 'zart' | 'nyitott' | 'ismeretlen'; nodes: number } {
  let count = 1;
  const order: RuleKind[] = ['alfa', 'delta', 'beta'];
  const grow = (n: TNode): 'zart' | 'nyitott' | 'ismeretlen' => {
    const st = leafStatus(n);
    if (st) {
      n.status = st;
      if (st === 'zart') n.pair = complementPair(n.U)!;
      return st;
    }
    if (count > limit) return 'ismeretlen';
    let kids: TNode[] | null = null;
    for (const k of order) {
      const i = n.U.findIndex((f) => analyse(f).kind === k);
      if (i >= 0) {
        kids = expand(n, i);
        break;
      }
    }
    if (!kids) {
      // only γ formulas left: add every missing instance, one node per instance (as a chain)
      const gi = n.U.findIndex((f, i) => analyse(f).kind === 'gamma' && (n.C.length === 0 || n.C.some((c) => gammaIsNew(n, i, c))));
      const c = n.C.length ? n.C.find((c) => gammaIsNew(n, gi, c)) : undefined;
      kids = expand(n, gi, c);
    }
    count += kids.length;
    const res = kids.map(grow);
    if (res.every((r) => r === 'zart')) return 'zart';
    if (res.some((r) => r === 'nyitott')) return 'nyitott';
    return 'ismeretlen';
  };
  return { result: grow(root), nodes: count };
}
