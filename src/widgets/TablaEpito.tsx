// Build a semantic tableau (szemantikus tábla) by hand: pick a formula on an open leaf, say whether
// it is α, β, γ or δ, and the widget applies the rule. Leaves with a complementary pair close by
// themselves; at the end the reader decides: closed tableau (unsatisfiable) or open (satisfiable).
import { useMemo, useState, type ReactNode } from 'react';

import { parse, type Formula } from '@/lib/logic';
import {
  analyse,
  autoTableau,
  complementPair,
  expand,
  gammaIsNew,
  key,
  leafStatus,
  makeRoot,
  pretty,
  type RuleKind,
  type TNode,
} from '@/lib/tableau';

import { DoneNote, Feedback, useExercise } from './lesson';

const KIND_LABEL: Record<RuleKind, string> = { alfa: 'α', beta: 'β', gamma: 'γ', delta: 'δ', literal: 'literál' };
const KIND_WHY: Record<RuleKind, string> = {
  alfa: 'α („és” típus): mindkét rész ugyanarra az ágra kerül.',
  beta: 'β („vagy” típus): az ág kettéágazik.',
  gamma: 'γ (univerzális): bármelyik konstanssal felírható, és a formula megmarad.',
  delta: 'δ (egzisztenciális): egy új konstanssal írjuk fel, a formula törlődik.',
  literal: 'Ez literál, nincs mit felbontani.',
};

type Verdict = 'zart' | 'nyitott';

export function TablaEpito({
  formula,
  formulak,
  elsorendu = false,
  kviz = true,
  children,
  magyarazat,
}: {
  /** the root formula */
  formula?: string;
  /** or several root formulas (e.g. the premises and the negated conclusion) */
  formulak?: string[];
  elsorendu?: boolean;
  /** ask the rule type before each step (default); false: just click to expand */
  kviz?: boolean;
  children?: ReactNode;
  magyarazat?: ReactNode;
}) {
  const ex = useExercise();
  const sources = useMemo(() => (formulak?.length ? formulak : [formula ?? 'p ∧ (¬q ∨ ¬p)']), [formula, formulak]);
  const fresh = () => {
    const fs: Formula[] = sources.map((s) => parse(s, elsorendu).ast);
    return makeRoot(fs[0], fs.slice(1));
  };
  // The tree is mutated by expand(); a new root object per step keeps React (and its compiler) in sync.
  const [root, setRoot] = useState<TNode>(fresh);
  const [pick, setPick] = useState<{ node: number; i: number; kind?: RuleKind } | null>(null);
  const [msg, setMsg] = useState<ReactNode>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const answer = useMemo(() => autoTableau(fresh()).result, [sources, elsorendu]); // eslint-disable-line react-hooks/exhaustive-deps

  const leaves: TNode[] = [];
  const walk = (n: TNode) => (n.children.length ? n.children.forEach(walk) : leaves.push(n));
  walk(root);
  const status = new Map(leaves.map((l) => [l.id, leafStatus(l)]));
  const finished = leaves.every((l) => status.get(l.id) === 'zart') || leaves.some((l) => status.get(l.id) === 'nyitott');
  const find = (id: number, n: TNode = root): TNode | null => (n.id === id ? n : (n.children.map((c) => find(id, c)).find(Boolean) ?? null));

  const apply = (node: TNode, i: number, c?: string) => {
    expand(node, i, c);
    setRoot({ ...root });
    setPick(null);
    setMsg(null);
  };

  const choose = (node: TNode, i: number) => {
    if (ex.done || status.get(node.id)) return;
    const a = analyse(node.U[i]);
    if (a.kind === 'literal') {
      setMsg(<Feedback kind="info">{KIND_WHY.literal}</Feedback>);
      return;
    }
    if (!kviz) {
      if (a.kind === 'gamma') setPick({ node: node.id, i, kind: 'gamma' });
      else apply(node, i);
      return;
    }
    setPick({ node: node.id, i });
    setMsg(null);
  };

  const guess = (k: RuleKind) => {
    if (!pick) return;
    const node = find(pick.node)!;
    const real = analyse(node.U[pick.i]).kind;
    if (k !== real) {
      ex.miss();
      setMsg(
        <Feedback kind="no">
          Nem {KIND_LABEL[k]}. Nézd meg a fő logikai jelet (és hogy tagadás áll-e előtte). {KIND_WHY[real]}
        </Feedback>
      );
      return;
    }
    if (real === 'gamma') setPick({ ...pick, kind: 'gamma' });
    else apply(node, pick.i);
  };

  const decide = (v: Verdict) => {
    setVerdict(v);
    if (v === (leaves.every((l) => status.get(l.id) === 'zart') ? 'zart' : 'nyitott')) ex.solve();
    else ex.miss();
  };

  const showSolution = () => {
    const r = fresh();
    autoTableau(r);
    setRoot(r);
    setPick(null);
    setMsg(null);
    ex.reveal();
  };

  const pickNode = pick ? find(pick.node) : null;

  const renderNode = (n: TNode, label?: string): ReactNode => {
    const leaf = !n.children.length;
    const st = leaf ? status.get(n.id) : null;
    const pair = st === 'zart' ? complementPair(n.U) : null;
    const pairKeys = pair ? pair.map(key) : [];
    return (
      <li key={n.id} className={`tnode${leaf ? ' leaf' : ''}${st ? ' ' + st : ''}`}>
        {label ? <span className="tbranch">{label}</span> : null}
        <div className="tset">
          {n.U.map((f, i) => {
            const used = n.step && key(n.step.formula) === key(f);
            const sel = pick?.node === n.id && pick.i === i;
            const cls = `fchip${used ? (n.step!.kind === 'gamma' ? ' kept' : ' used') : ''}${sel ? ' sel' : ''}${pairKeys.includes(key(f)) ? ' pair' : ''}`;
            return leaf && !st && !ex.done ? (
              <button key={i} type="button" className={cls} onClick={() => choose(n, i)}>
                {pretty(f)}
              </button>
            ) : (
              <span key={i} className={cls}>
                {pretty(f)}
              </span>
            );
          })}
          {elsorendu ? <span className="tconst">C = {`{${n.C.join(', ')}}`}</span> : null}
        </div>
        {n.step ? (
          <div className="trule">
            {KIND_LABEL[n.step.kind]}: {pretty(n.step.formula)}
            {n.step.constant ? ` (${n.step.constant})` : ''}
          </div>
        ) : null}
        {pair ? <div className="tmark zart">× zárt: {pair.map(pretty).join(' és ')}</div> : null}
        {st === 'nyitott' ? <div className="tmark nyitott">○ nyitott ág</div> : null}
        {n.children.length ? (
          <ul className="ttree">{n.children.map((c, j) => renderNode(c, n.children.length > 1 ? `${j + 1}. ág` : undefined))}</ul>
        ) : null}
      </li>
    );
  };

  const gammaConsts = pickNode && pick?.kind === 'gamma' ? (pickNode.C.length ? pickNode.C : ['a1']) : [];

  return (
    <div className="ex tabla">
      {children ? <div className="ex-q">{children}</div> : null}
      <ul className="ttree root">{renderNode(root)}</ul>
      {pickNode && !ex.done ? (
        <div className="tpick">
          <div className="line">{pretty(pickNode.U[pick!.i])}</div>
          {pick!.kind === 'gamma' ? (
            <div className="row">
              <span className="note">Melyik konstanssal?</span>
              {gammaConsts.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="btn sym"
                  disabled={pickNode.C.length > 0 && !gammaIsNew(pickNode, pick!.i, c)}
                  onClick={() => apply(pickNode, pick!.i, c)}>
                  {c}
                </button>
              ))}
            </div>
          ) : (
            <div className="row">
              <span className="note">Milyen típusú?</span>
              {(elsorendu ? (['alfa', 'beta', 'gamma', 'delta'] as RuleKind[]) : (['alfa', 'beta'] as RuleKind[])).map((k) => (
                <button key={k} type="button" className="btn sym" onClick={() => guess(k)}>
                  {KIND_LABEL[k]}
                </button>
              ))}
              <button type="button" className="btn ghost" onClick={() => setPick(null)}>
                Mégse
              </button>
            </div>
          )}
        </div>
      ) : !ex.done && !finished ? (
        <p className="note">Kattints egy nem literál formulára egy még nyitott levélben.</p>
      ) : null}
      {msg}
      {finished && !ex.done ? (
        <div className="row">
          <span className="note">A tábla…</span>
          <button type="button" className={`btn${verdict === 'zart' ? ' on' : ''}`} onClick={() => decide('zart')}>
            zárt: kielégíthetetlen
          </button>
          <button type="button" className={`btn${verdict === 'nyitott' ? ' on' : ''}`} onClick={() => decide('nyitott')}>
            nyitott: kielégíthető
          </button>
        </div>
      ) : null}
      {!ex.done && verdict && finished ? <Feedback kind="no">Nézd meg újra a leveleket: zárt a tábla, ha minden levele zárt.</Feedback> : null}
      {!ex.done && ex.wrong > 0 ? (
        <div className="row">
          <button type="button" className="btn ghost" onClick={showSolution}>
            Megmutatom a megoldást
          </button>
        </div>
      ) : null}
      <DoneNote ex={ex}>
        {answer === 'zart'
          ? 'A tábla zárt, a gyökérben lévő formulahalmaz kielégíthetetlen. '
          : answer === 'nyitott'
            ? 'A tábla nyitott: a nyitott levél literáljai megadnak egy modellt (ami ott ponált, legyen igaz, ami negált, hamis). '
            : ''}
        {magyarazat}
      </DoneNote>
    </div>
  );
}
