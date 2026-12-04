// Clauses, unification and resolution as in lectures 7–9 of "Az informatika logikai alapjai".
// Literals have their own small parser here (not logic.ts) because the slides use u as a variable too.
//
// Conventions (lecture 9): a substitution s = [x1/t1][x2/t2]… is applied left to right; the
// unification algorithm repeatedly takes the first position where two literals differ, binds the
// variable there to the other term (occurs check), and fails on a symbol clash.

export type Term = { k: 'v'; n: string } | { k: 'f'; n: string; args: Term[] };
export interface Literal {
  neg: boolean;
  p: string;
  args: Term[];
}
export type Clause = Literal[];
export type Subst = [string, Term][];

export const DEFAULT_VARS = /^[uvwxyz][0-9]*$/;

// ---------- parsing and printing ----------

export class LiteralError extends Error {}

function tokenize(src: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < src.length) {
    if (/\s/.test(src[i])) {
      i++;
      continue;
    }
    const m = /^[\p{L}_][\p{L}\p{N}_']*/u.exec(src.slice(i));
    const tok = m ? m[0] : src[i];
    out.push(tok);
    i += tok.length;
  }
  return out;
}

/** Parse "¬p(x, f(a))", "q", "~r(a,b)". Identifiers matching `vars` are variables. */
export function parseLiteral(src: string, vars: RegExp = DEFAULT_VARS): Literal {
  const t = tokenize(src);
  let i = 0;
  const term = (): Term => {
    const n = t[i++];
    if (!n || !/^[\p{L}_]/u.test(n)) throw new LiteralError(`Itt egy term kellene: „${src}”`);
    if (t[i] === '(') return { k: 'f', n, args: list() };
    return vars.test(n) ? { k: 'v', n } : { k: 'f', n, args: [] };
  };
  const list = (): Term[] => {
    i++; // (
    const a = [term()];
    while (t[i] === ',') {
      i++;
      a.push(term());
    }
    if (t[i++] !== ')') throw new LiteralError(`Hiányzik egy „)”: „${src}”`);
    return a;
  };
  let neg = false;
  while (t[i] === '¬' || t[i] === '~' || t[i] === '!') {
    neg = !neg;
    i++;
  }
  const p = t[i++];
  if (!p || !/^[\p{L}_]/u.test(p)) throw new LiteralError(`Nem literál: „${src}”`);
  const args = t[i] === '(' ? list() : [];
  if (i < t.length) throw new LiteralError(`Fölösleges „${t[i]}”: „${src}”`);
  return { neg, p, args };
}

/** Split at top-level commas or ∨ signs. */
function splitTop(src: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of src) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth === 0 && (ch === ',' || ch === '∨' || ch === '|')) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((s) => s.trim()).filter(Boolean);
}

/** Parse "{¬p(x), q(f(x))}", "¬p ∨ q", "p, ¬q" or "□" / "{}" (the empty clause). */
export function parseClause(src: string, vars: RegExp = DEFAULT_VARS): Clause {
  const s = src.trim().replace(/^\{/, '').replace(/\}$/, '').trim();
  if (s === '' || s === '□') return [];
  return dedupe(splitTop(s).map((x) => parseLiteral(x, vars)));
}

export const termStr = (t: Term): string => (t.k === 'v' || !t.args.length ? t.n : `${t.n}(${t.args.map(termStr).join(', ')})`);
export const litStr = (l: Literal): string => (l.neg ? '¬' : '') + l.p + (l.args.length ? `(${l.args.map(termStr).join(', ')})` : '');
export const clauseStr = (c: Clause): string => (c.length ? `{${c.map(litStr).join(', ')}}` : '□');
export const substStr = (s: Subst): string => (s.length ? s.map(([x, t]) => `[${x}/${termStr(t)}]`).join('') : '[ ]');

export function dedupe(c: Clause): Clause {
  const seen = new Set<string>();
  return c.filter((l) => {
    const k = litStr(l);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Same clause as a set of literals. */
export const sameClause = (a: Clause, b: Clause) => {
  const A = new Set(a.map(litStr));
  const B = new Set(b.map(litStr));
  return A.size === B.size && [...A].every((x) => B.has(x));
};

// ---------- substitution ----------

export function termVars(t: Term, out = new Set<string>()): Set<string> {
  if (t.k === 'v') out.add(t.n);
  else t.args.forEach((a) => termVars(a, out));
  return out;
}
export const litVars = (l: Literal, out = new Set<string>()) => (l.args.forEach((a) => termVars(a, out)), out);
export const clauseVars = (c: Clause) => c.reduce((s, l) => litVars(l, s), new Set<string>());

const subTerm1 = (t: Term, x: string, r: Term): Term =>
  t.k === 'v' ? (t.n === x ? r : t) : { k: 'f', n: t.n, args: t.args.map((a) => subTerm1(a, x, r)) };

export const applyTerm = (t: Term, s: Subst): Term => s.reduce((acc, [x, r]) => subTerm1(acc, x, r), t);
export const applyLit = (l: Literal, s: Subst): Literal => ({ ...l, args: l.args.map((a) => applyTerm(a, s)) });
export const applyClause = (c: Clause, s: Subst): Clause => dedupe(c.map((l) => applyLit(l, s)));

const occurs = (x: string, t: Term): boolean => (t.k === 'v' ? t.n === x : t.args.some((a) => occurs(x, a)));
const termEq = (a: Term, b: Term) => termStr(a) === termStr(b);

// ---------- unification ----------

export interface UnifyStep {
  /** the two literals compared, before the binding */
  a: Literal;
  b: Literal;
  /** the first differing subterms */
  da: Term;
  db: Term;
  x: string;
  t: Term;
  /** the literal set after applying [x/t] */
  after: Clause;
}

export type UnifyFailure =
  | { kind: 'pred'; a: Literal; b: Literal }
  | { kind: 'clash'; a: Literal; b: Literal; da: Term; db: Term }
  | { kind: 'occurs'; a: Literal; b: Literal; x: string; t: Term };

export type UnifyResult = { ok: true; s: Subst; steps: UnifyStep[]; result: Literal } | { ok: false; steps: UnifyStep[]; fail: UnifyFailure; s: Subst };

/** First position (left to right, depth first) where two term lists differ. */
function firstDiff(a: Term[], b: Term[]): [Term, Term] | null {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (!x || !y) return null;
    if (termEq(x, y)) continue;
    if (x.k === 'f' && y.k === 'f' && x.n === y.n && x.args.length === y.args.length) {
      const d = firstDiff(x.args, y.args);
      if (d) return d;
      continue;
    }
    return [x, y];
  }
  return null;
}

/** The unification algorithm of lecture 9 on a set of literals (a clause). */
export function unify(lits: Literal[]): UnifyResult {
  let C = dedupe(lits);
  const s: Subst = [];
  const steps: UnifyStep[] = [];
  for (let guard = 0; guard < 200; guard++) {
    if (C.length <= 1) return { ok: true, s, steps, result: C[0] };
    const [a, b] = C;
    if (a.neg !== b.neg || a.p !== b.p || a.args.length !== b.args.length) return { ok: false, steps, fail: { kind: 'pred', a, b }, s };
    const d = firstDiff(a.args, b.args)!;
    const [da, db] = d;
    let x: string;
    let t: Term;
    if (da.k === 'v') [x, t] = [da.n, db];
    else if (db.k === 'v') [x, t] = [db.n, da];
    else return { ok: false, steps, fail: { kind: 'clash', a, b, da, db }, s };
    if (occurs(x, t)) return { ok: false, steps, fail: { kind: 'occurs', a, b, x, t }, s };
    s.push([x, t]);
    C = applyClause(C, [[x, t]]);
    steps.push({ a, b, da, db, x, t, after: C });
  }
  throw new Error('unify: too many steps');
}

// ---------- resolution ----------

const VAR_POOL = ['x', 'y', 'z', 'u', 'v', 'w'];

/** Rename the variables of `c` so it shares none with `avoid`. Returns the renaming used. */
export function renameApart(c: Clause, avoid: Set<string>): { clause: Clause; s: Subst } {
  const mine = clauseVars(c);
  const used = new Set([...avoid, ...mine]);
  const s: Subst = [];
  for (const x of mine) {
    if (!avoid.has(x)) continue;
    let n = VAR_POOL.find((v) => !used.has(v));
    for (let i = 1; !n; i++) n = VAR_POOL.map((v) => v + i).find((v) => !used.has(v));
    used.add(n);
    s.push([x, { k: 'v', n }]);
  }
  // simultaneous renaming: every new name is fresh, so sequential application is safe
  return { clause: applyClause(c, s), s };
}

export type ResolveResult =
  | { ok: true; resolvent: Clause; renaming: Subst; renamed: Clause; mgu: Subst; unified: Literal[] }
  | { ok: false; reason: string };

/**
 * The first-order resolvent of lecture 9: rename apart, take the chosen literals of c1 and the
 * complements of the chosen literals of c2, unify them, apply the mgu to the rest. For ground
 * (propositional) clauses this is the ordinary resolution rule.
 */
export function resolve(c1: Clause, sel1: number[], c2: Clause, sel2: number[]): ResolveResult {
  if (!sel1.length || !sel2.length) return { ok: false, reason: 'Mindkét klózból válassz legalább egy literált.' };
  const { clause: r2, s: renaming } = renameApart(c2, clauseVars(c1));
  const L1 = sel1.map((i) => c1[i]);
  const L2 = sel2.map((i) => r2[i]);
  const sign = L1[0].neg;
  if (L1.some((l) => l.neg !== sign) || L2.some((l) => l.neg === sign))
    return { ok: false, reason: 'Az egyik klózból pozitív, a másikból negatív literál kell (komplemens pár).' };
  const p = L1[0].p;
  if ([...L1, ...L2].some((l) => l.p !== p)) return { ok: false, reason: 'A kiválasztott literáloknak ugyanaz legyen a predikátumjele.' };
  const unified = [...L1, ...L2.map((l) => ({ ...l, neg: !l.neg }))];
  const u = unify(unified);
  if (!u.ok) return { ok: false, reason: failText(u.fail) };
  const rest = [...c1.filter((_, i) => !sel1.includes(i)), ...r2.filter((_, i) => !sel2.includes(i))];
  return { ok: true, resolvent: applyClause(rest, u.s), renaming, renamed: r2, mgu: u.s, unified };
}

export function failText(f: UnifyFailure): string {
  if (f.kind === 'pred') return `${litStr(f.a)} és ${litStr(f.b)} nem egyesíthető: más a predikátumjel vagy az előjel.`;
  if (f.kind === 'clash') return `Nem egyesíthető: az első eltérésnél ${termStr(f.da)} és ${termStr(f.db)} áll, egyik sem változó (függvényjel-ütközés).`;
  return `Nem egyesíthető: ${f.x} helyére ${termStr(f.t)} kellene, de abban maga ${f.x} is szerepel (előfordulás-ellenőrzés).`;
}

const atomStr = (l: Literal) => litStr({ ...l, neg: false });
export const isTautology = (c: Clause) => c.some((l) => c.some((m) => m.neg !== l.neg && atomStr(m) === atomStr(l)));
export const isGround = (c: Clause) => clauseVars(c).size === 0;
export const isHornClause = (c: Clause) => c.filter((l) => !l.neg).length <= 1;

/** All resolvents of two ground clauses (one complementary pair at a time). */
export function groundResolvents(a: Clause, b: Clause): { lit: Literal; resolvent: Clause }[] {
  const out: { lit: Literal; resolvent: Clause }[] = [];
  a.forEach((l, i) => {
    b.forEach((m, j) => {
      if (l.neg !== m.neg && atomStr(l) === atomStr(m))
        out.push({ lit: l.neg ? m : l, resolvent: dedupe([...a.filter((_, k) => k !== i), ...b.filter((_, k) => k !== j)]) });
    });
  });
  return out;
}

/** Ground clause sets: satisfiable? Brute force over the atoms (fine for ≤ 16 atoms). Returns a model or null. */
export function groundModel(S: Clause[]): Record<string, boolean> | null {
  const atoms = [...new Set(S.flatMap((c) => c.map(atomStr)))].sort();
  if (atoms.length > 16) throw new Error('too many atoms');
  for (let m = 0; m < 1 << atoms.length; m++) {
    const v = Object.fromEntries(atoms.map((a, i) => [a, !!(m & (1 << i))]));
    if (S.every((c) => c.some((l) => v[atomStr(l)] !== l.neg))) return v;
  }
  return null;
}

export interface DerivationStep {
  /** 0-based indices of the parents in the list */
  from: [number, number];
  sel: [number[], number[]];
  clause: Clause;
}

/**
 * A resolution refutation of a ground clause set, found by saturation (shortest levels first),
 * trimmed to the steps that lead to □. Null if □ is not derivable (the set is satisfiable).
 */
export function groundRefutation(S: Clause[], limit = 4000): DerivationStep[] | null {
  const list: { c: Clause; step?: DerivationStep }[] = S.map((c) => ({ c }));
  const seen = new Set(S.map((c) => clauseStr(c)));
  for (let done = 0; done < list.length && list.length < limit; done++) {
    for (let j = 0; j < done; j++) {
      const a = list[done].c;
      const b = list[j].c;
      for (let x = 0; x < a.length; x++)
        for (let y = 0; y < b.length; y++) {
          if (a[x].neg === b[y].neg || atomStr(a[x]) !== atomStr(b[y])) continue;
          const r = dedupe([...a.filter((_, k) => k !== x), ...b.filter((_, k) => k !== y)]);
          const k = clauseStr(r);
          if (seen.has(k) || isTautology(r)) continue;
          seen.add(k);
          list.push({ c: r, step: { from: [done, j], sel: [[x], [y]], clause: r } });
          if (!r.length) return trim(list, list.length - 1, S.length);
        }
    }
  }
  return null;
}

function trim(list: { c: Clause; step?: DerivationStep }[], last: number, base: number): DerivationStep[] {
  const need = new Set<number>();
  const visit = (i: number) => {
    if (need.has(i) || i < base) return;
    need.add(i);
    list[i].step!.from.forEach(visit);
  };
  visit(last);
  const order = [...need].sort((a, b) => a - b);
  const index = new Map(order.map((i, k) => [i, base + k]));
  const re = (i: number) => (i < base ? i : index.get(i)!);
  return order.map((i) => {
    const s = list[i].step!;
    return { ...s, from: [re(s.from[0]), re(s.from[1])] as [number, number] };
  });
}
