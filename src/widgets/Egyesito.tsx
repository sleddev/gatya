// The unification algorithm of lecture 9, one step at a time: the first position where the two
// literals differ is highlighted, and the reader decides what happens there ([x/t] or "not unifiable").
import { useMemo, useState, type ReactNode } from 'react';

import { applyLit, failText, litStr, parseLiteral, substStr, termStr, unify, type Literal, type Subst, type Term } from '@/lib/resolution';

import { DoneNote, Feedback, useExercise } from './lesson';

/** A literal with the subterm `mark` highlighted (matched by identity). */
function LitView({ l, mark }: { l: Literal; mark?: Term }) {
  const term = (t: Term, k: number): ReactNode => {
    const inner =
      t.k === 'f' && t.args.length ? (
        <>
          {t.n}(
          {t.args.map((a, i) => (
            <span key={i}>
              {i ? ', ' : ''}
              {term(a, i)}
            </span>
          ))}
          )
        </>
      ) : (
        t.n
      );
    return t === mark ? (
      <mark key={k} className="diff">
        {inner}
      </mark>
    ) : (
      <span key={k}>{inner}</span>
    );
  };
  return (
    <span className="line">
      {l.neg ? '¬' : ''}
      {l.p}
      {l.args.length ? (
        <>
          (
          {l.args.map((a, i) => (
            <span key={i}>
              {i ? ', ' : ''}
              {term(a, i)}
            </span>
          ))}
          )
        </>
      ) : null}
    </span>
  );
}

export function Egyesito({
  literalok,
  valtozok,
  kviz = true,
  children,
  magyarazat,
}: {
  /** two (or more) literals, e.g. ["p(x, f(x))", "p(a, z)"] */
  literalok: string[];
  valtozok?: string;
  /** false: just step through with a „Következő lépés” button */
  kviz?: boolean;
  children?: ReactNode;
  magyarazat?: ReactNode;
}) {
  const ex = useExercise();
  const vars = useMemo(() => (valtozok ? new RegExp(valtozok) : undefined), [valtozok]);
  const lits = useMemo(() => literalok.map((s) => parseLiteral(s, vars)), [literalok, vars]);
  const res = useMemo(() => unify(lits), [lits]);
  const [k, setK] = useState(0); // steps done
  const [msg, setMsg] = useState<ReactNode>(null);

  const total = res.steps.length;
  const atEnd = k >= total;
  const s: Subst = res.steps.slice(0, k).map((st) => [st.x, st.t]);
  const cur = atEnd ? null : res.steps[k];
  const current = lits.map((l) => applyLit(l, s));
  // the pair to show: the step's literals (identity needed for highlighting), or at the end the failure
  const shown: [Literal, Literal] | null = cur ? [cur.a, cur.b] : !res.ok ? [res.fail.a, res.fail.b] : null;
  const marks: [Term?, Term?] = cur ? [cur.da, cur.db] : !res.ok && res.fail.kind === 'clash' ? [res.fail.da, res.fail.db] : [];
  const occursPair = !res.ok && res.fail.kind === 'occurs' && atEnd ? res.fail : null;

  // options at this point: the right binding, the reversed one if it is also a variable, "not unifiable"
  const options: { label: string; right: boolean }[] = [];
  if (cur) {
    options.push({ label: `[${cur.x}/${termStr(cur.t)}]`, right: true });
    const other = cur.da.k === 'v' && cur.x !== cur.da.n ? cur.da : cur.db.k === 'v' && cur.x !== cur.db.n ? cur.db : null;
    const otherT = other === cur.da ? cur.db : cur.da;
    if (other && otherT.k === 'v') options.push({ label: `[${other.n}/${termStr(otherT)}]`, right: true });
    options.push({ label: 'Nem egyesíthető', right: false });
  } else if (!res.ok && atEnd) {
    if (res.fail.kind === 'occurs') options.push({ label: `[${res.fail.x}/${termStr(res.fail.t)}]`, right: false });
    if (res.fail.kind === 'clash') options.push({ label: `[${termStr(res.fail.da)}/${termStr(res.fail.db)}]`, right: false });
    options.push({ label: 'Nem egyesíthető', right: true });
  }

  const answer = (o: { label: string; right: boolean }) => {
    if (!o.right) {
      ex.miss();
      setMsg(
        <Feedback kind="no">
          {cur
            ? `Itt még lehet helyettesíteni: ${cur.x} változó, és nem szerepel ${termStr(cur.t)}-ben.`
            : !res.ok
              ? failText(res.fail)
              : ''}
        </Feedback>
      );
      return;
    }
    setMsg(null);
    if (cur) {
      if (k + 1 >= total && res.ok) ex.solve();
      setK(k + 1);
    } else ex.solve();
  };

  const done = !kviz && atEnd;
  const summary = res.ok ? (
    <>
      Egyesíthető. A legáltalánosabb egyesítő <span className="line">{substStr(res.s)}</span>, és mindkét literálból{' '}
      <span className="line">{litStr(res.result)}</span> lesz. {magyarazat}
    </>
  ) : (
    <>
      {failText(res.fail)} {magyarazat}
    </>
  );

  return (
    <div className="ex egyesito">
      {children ? <div className="ex-q">{children}</div> : null}
      <div className="unify-set">
        {(shown ?? current.slice(0, 1)).map((l, i) => (
          <div key={i}>
            <span className="note">ℓ{i + 1}</span> <LitView l={l} mark={marks[i]} />
          </div>
        ))}
      </div>
      <div className="note">
        s = <span className="line">{substStr(s)}</span>
      </div>
      {cur ? (
        <p className="note">
          Az első eltérés: <b>{termStr(cur.da)}</b> és <b>{termStr(cur.db)}</b>. Mi következik?
        </p>
      ) : occursPair ? (
        <p className="note">
          Az első eltérés: <b>{occursPair.x}</b> és <b>{termStr(occursPair.t)}</b>. Mi következik?
        </p>
      ) : !res.ok && atEnd && res.fail.kind === 'clash' ? (
        <p className="note">
          Az első eltérés: <b>{termStr(res.fail.da)}</b> és <b>{termStr(res.fail.db)}</b>. Mi következik?
        </p>
      ) : !res.ok && atEnd ? (
        <p className="note">A két literál előjele vagy predikátumjele más. Mi következik?</p>
      ) : null}
      {!ex.done && kviz && options.length ? (
        <div className="row">
          {options.map((o) => (
            <button key={o.label} type="button" className="btn sym" onClick={() => answer(o)}>
              {o.label}
            </button>
          ))}
          {ex.wrong > 0 ? (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setK(total);
                setMsg(null);
                ex.reveal();
              }}>
              Megmutatom a megoldást
            </button>
          ) : null}
        </div>
      ) : null}
      {!kviz && !atEnd ? (
        <div className="row">
          <button type="button" className="btn on" onClick={() => setK(k + 1)}>
            Következő lépés: [{cur!.x}/{termStr(cur!.t)}]
          </button>
        </div>
      ) : null}
      {!kviz && k > 0 ? (
        <div className="row">
          <button type="button" className="btn ghost" onClick={() => setK(0)}>
            Elölről
          </button>
        </div>
      ) : null}
      {msg}
      {kviz ? <DoneNote ex={ex}>{summary}</DoneNote> : done ? <Feedback kind="info">{summary}</Feedback> : null}
    </div>
  );
}
