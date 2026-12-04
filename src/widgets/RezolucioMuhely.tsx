// Resolution by hand (lectures 7–9): a numbered list of clauses; select literals in two clauses and
// resolve them. Ground clauses work as in propositional logic; with variables the widget renames
// apart and unifies (and shows the mgu). Optional rules: linear resolution, Horn (unit) resolution.
import { useMemo, useState, type ReactNode } from 'react';

import {
  groundModel,
  groundRefutation,
  isGround,
  isTautology,
  litStr,
  parseClause,
  resolve,
  sameClause,
  substStr,
  type Clause,
  type DerivationStep,
} from '@/lib/resolution';

import { DoneNote, Feedback, useExercise } from './lesson';

interface Row {
  c: Clause;
  why: string;
  extra?: string;
}

export function RezolucioMuhely({
  klozok,
  cimkek,
  linearis = false,
  horn = false,
  dontes = false,
  megoldas,
  valtozok,
  children,
  magyarazat,
}: {
  /** the clause set, e.g. ["¬p, q", "p", "¬q"] or ["¬P(x), Q(x, b)"] */
  klozok: string[];
  /** optional notes after the clauses (e.g. "negált konklúzió") */
  cimkek?: string[];
  /** linear resolution: every step uses the clause derived in the previous step */
  linearis?: boolean;
  /** Horn strategy: one of the two clauses must be a positive unit clause */
  horn?: boolean;
  /** ground sets only: the answer may also be "□ nem vezethető le" */
  dontes?: boolean;
  /** first-order sets: a derivation to show, as [i, [literals], j, [literals]] (1-based clause numbers, 0-based literals) */
  megoldas?: [number, number[], number, number[]][];
  /** variables (regular expression source), default u v w x y z */
  valtozok?: string;
  children?: ReactNode;
  magyarazat?: ReactNode;
}) {
  const ex = useExercise();
  const vars = useMemo(() => (valtozok ? new RegExp(valtozok) : undefined), [valtozok]);
  const base = useMemo(() => klozok.map((s) => parseClause(s, vars)), [klozok, vars]);
  const ground = base.every(isGround);
  const sat = useMemo(() => (ground ? groundModel(base) : null), [ground, base]);
  const [rows, setRows] = useState<Row[]>(() => base.map((c, i) => ({ c, why: cimkek?.[i] ?? '∈ Σ' })));
  const [sel, setSel] = useState<Record<number, number[]>>({});
  const [msg, setMsg] = useState<ReactNode>(null);
  const [claimed, setClaimed] = useState(false);

  const picked = Object.entries(sel)
    .filter(([, l]) => l.length)
    .map(([i]) => Number(i));
  const last = rows.length - 1;
  const derived = rows.length > base.length;

  const toggle = (i: number, j: number) => {
    if (ex.done) return;
    setMsg(null);
    setSel((s) => {
      const cur = s[i] ?? [];
      const next = { ...s, [i]: cur.includes(j) ? cur.filter((x) => x !== j) : [...cur, j] };
      const active = Object.entries(next).filter(([, l]) => l.length);
      // at most two clauses: dropping the oldest selection keeps clicking simple
      if (active.length > 2) delete next[Number(active[0][0])];
      return next;
    });
  };

  const add = (r: Row) => {
    setRows((rs) => [...rs, r]);
    setSel({});
  };

  const doResolve = () => {
    if (picked.length !== 2) {
      setMsg(<Feedback kind="info">Válassz literált két különböző klózból (egy klózon belül többet is választhatsz, ha egyesíthetők).</Feedback>);
      return;
    }
    const [i, j] = picked;
    if (linearis && derived && i !== last && j !== last) {
      ex.miss();
      setMsg(<Feedback kind="no">Lineáris rezolúció: az egyik klóz mindig az előző lépésben kapott ({last + 1}.) klóz legyen.</Feedback>);
      return;
    }
    const unit = (k: number) => rows[k].c.length === 1 && !rows[k].c[0].neg;
    if (horn && !unit(i) && !unit(j)) {
      ex.miss();
      setMsg(<Feedback kind="no">A Horn-stratégiában az egyik klóz pozitív egységklóz legyen (egyetlen, nem tagadott literál).</Feedback>);
      return;
    }
    const r = resolve(rows[i].c, sel[i], rows[j].c, sel[j]);
    if (!r.ok) {
      ex.miss();
      setMsg(<Feedback kind="no">{r.reason}</Feedback>);
      return;
    }
    const dup = rows.findIndex((row) => sameClause(row.c, r.resolvent));
    if (dup >= 0) {
      setMsg(<Feedback kind="info">Ez a rezolvens már szerepel a listán ({dup + 1}.). Próbálj másik párt.</Feedback>);
      setSel({});
      return;
    }
    const extra = ground ? undefined : `${r.renaming.length ? `átnevezés ${substStr(r.renaming)}, ` : ''}mgu ${substStr(r.mgu)}`;
    add({ c: r.resolvent, why: `Res(${i + 1}, ${j + 1})`, extra });
    if (isTautology(r.resolvent))
      setMsg(<Feedback kind="info">Ez a klóz érvényes (egy literál és a tagadása is benne van): nem visz közelebb az üres klózhoz. Egyszerre csak egy komplemens pár mentén rezolválunk.</Feedback>);
    if (!r.resolvent.length) ex.solve();
  };

  const claim = () => {
    setClaimed(true);
    if (sat) ex.solve();
    else {
      ex.miss();
      setMsg(<Feedback kind="no">Pedig levezethető az üres klóz. Keresd az egységklózokat (egyetlen literál), azokkal érdemes kezdeni.</Feedback>);
    }
  };

  const showSolution = () => {
    let steps: DerivationStep[] | null = null;
    if (ground) steps = groundRefutation(base);
    else if (megoldas) steps = megoldas.map(([i, a, j, b]) => ({ from: [i - 1, j - 1], sel: [a, b], clause: [] }));
    const out: Row[] = base.map((c, i) => ({ c, why: cimkek?.[i] ?? '∈ Σ' }));
    for (const s of steps ?? []) {
      const r = resolve(out[s.from[0]].c, s.sel[0], out[s.from[1]].c, s.sel[1]);
      if (!r.ok) break;
      out.push({ c: r.resolvent, why: `Res(${s.from[0] + 1}, ${s.from[1] + 1})`, extra: ground ? undefined : `mgu ${substStr(r.mgu)}` });
    }
    setRows(out);
    setSel({});
    setMsg(null);
    ex.reveal();
  };

  return (
    <div className="ex rezolucio">
      {children ? <div className="ex-q">{children}</div> : null}
      <ol className="clauses">
        {rows.map((row, i) => (
          <li key={i} className={`${!row.c.length ? 'empty' : ''}${linearis && derived && i === last ? ' cur' : ''}${row.why === '∈ Σ' ? ' base' : ''}`}>
            <span className="cno">{i + 1}.</span>
            <span className="clause">
              {row.c.length ? (
                <>
                  {'{'}
                  {row.c.map((l, j) => (
                    <span key={j}>
                      {j ? ', ' : ''}
                      <button
                        type="button"
                        className={`lit${sel[i]?.includes(j) ? ' sel' : ''}`}
                        disabled={ex.done}
                        onClick={() => toggle(i, j)}>
                        {litStr(l)}
                      </button>
                    </span>
                  ))}
                  {'}'}
                </>
              ) : (
                '□'
              )}
            </span>
            <span className="why">
              {row.why}
              {row.extra ? <small>{row.extra}</small> : null}
            </span>
          </li>
        ))}
      </ol>
      {!ex.done ? (
        <div className="row">
          <button type="button" className="btn on" onClick={doResolve} disabled={picked.length !== 2}>
            Rezolválás
          </button>
          {dontes && ground ? (
            <button type="button" className="btn" onClick={claim}>
              □ nem vezethető le
            </button>
          ) : null}
          {derived ? (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setRows((rs) => rs.slice(0, -1));
                setMsg(null);
              }}>
              Visszavonás
            </button>
          ) : null}
          {ex.wrong > 0 && (ground || megoldas) ? (
            <button type="button" className="btn ghost" onClick={showSolution}>
              Megmutatom a megoldást
            </button>
          ) : null}
        </div>
      ) : null}
      {!ex.done ? msg : null}
      <DoneNote ex={ex}>
        {sat
          ? `${claimed ? 'Valóban' : 'Itt nem jön ki az üres klóz'}: a klózhalmaz kielégíthető, például ${Object.entries(sat)
              .map(([k, v]) => `${k} = ${v ? 1 : 0}`)
              .join(', ')}. Ezért az üres klóz nem vezethető le (a rezolúció helyes), és ez az interpretáció egy ellenpélda. `
          : 'Megvan az üres klóz: a klózhalmaz kielégíthetetlen. '}
        {magyarazat}
      </DoneNote>
    </div>
  );
}

