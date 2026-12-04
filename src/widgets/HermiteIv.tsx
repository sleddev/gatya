// The lab's "Hermite-ív": a polynomial curve through given points at given parameter values, with
// optional tangent vectors at given parameters. Points and vector tips can be dragged. Optionally a
// second arc is joined to the end with C¹ continuity (same point, same tangent vector).
import { useState } from 'react';

import { fitCurve, type CurveCondition, type P2 } from '@/lib/curves';
import { fmt, MINUS } from '@/lib/numbers';
import type { Plane } from '@/lib/plane';
import { derivative, horner, polyString } from '@/lib/poly';

import { Bench, Kv, PlaneCanvas } from './ui';

const s = (x: number) => fmt(x).replace('-', MINUS);
const pt = ([x, y]: P2) => `(${s(x)}, ${s(y)})`;
const snap = (v: number) => Math.round(v * 2) / 2;

type Cond = { t: number; p?: P2; v?: P2 };

export function HermiteIv({
  feltetelek = [
    { t: 0, p: [2, 2] },
    { t: 1, p: [8, 1] },
    { t: 0, v: [2, 4] },
    { t: 1, v: [2, -6] },
  ],
  masodik,
  nezet = [-1, 13, -3, 6],
}: {
  /** conditions: {t, p: [x, y]} the curve passes through p at t; {t, v: [x, y]} its tangent vector at t is v */
  feltetelek?: Cond[];
  /** a second arc joined with C¹ continuity: parameter range [0, t1], end point and end tangent */
  masodik?: { t1: number; veg: P2; vegV: P2 };
  nezet?: [number, number, number, number];
}) {
  const [conds, setConds] = useState<Cond[]>(feltetelek);
  const [arc2, setArc2] = useState(masodik);
  const ts = conds.map((c) => c.t);
  const [t0, t1] = [Math.min(...ts), Math.max(...ts)];
  const [t, setT] = useState(t0);
  const curve = fitCurve(conds.map((c) => (c.p ? { t: c.t, p: c.p } : { t: c.t, v: c.v! })) as CurveCondition[]);
  const at = (x: number[], y: number[], u: number): P2 => [horner(x, u), horner(y, u)];
  const dAt = (x: number[], y: number[], u: number): P2 => [horner(derivative(x), u), horner(derivative(y), u)];
  const end = curve ? at(curve.x, curve.y, t1) : ([0, 0] as P2);
  const endV = curve ? dAt(curve.x, curve.y, t1) : ([0, 0] as P2);
  const second =
    curve && arc2
      ? fitCurve([
          { t: 0, p: end },
          { t: arc2.t1, p: arc2.veg },
          { t: 0, v: endV },
          { t: arc2.t1, v: arc2.vegV },
        ])
      : null;

  const draw = (p: Plane) => {
    const C = p.col;
    if (!curve) return;
    const pts: P2[] = [];
    for (let i = 0; i <= 200; i++) pts.push(at(curve.x, curve.y, t0 + ((t1 - t0) * i) / 200));
    p.polygon(pts, C.acc, 2.8, false);
    if (second && arc2) {
      const q: P2[] = [];
      for (let i = 0; i <= 160; i++) q.push(at(second.x, second.y, (arc2.t1 * i) / 160));
      p.polygon(q, C.q4, 2.8, false);
      p.dot(arc2.veg[0], arc2.veg[1], C.q4, 5);
      p.arrow(arc2.veg[0], arc2.veg[1], arc2.veg[0] + arc2.vegV[0], arc2.veg[1] + arc2.vegV[1], C.q4, 2);
    }
    conds.forEach((c) => {
      if (c.v) {
        const [x, y] = at(curve.x, curve.y, c.t);
        p.arrow(x, y, x + c.v[0], y + c.v[1], C.q3, 2.2);
      }
    });
    conds.forEach((c) => {
      if (c.p) {
        p.dot(c.p[0], c.p[1], C.ink, 5);
        p.text(c.p[0], c.p[1], `t = ${s(c.t)}`, C.ink, 8, -8);
      }
    });
    const P = at(curve.x, curve.y, t);
    const D = dAt(curve.x, curve.y, t);
    p.arrow(P[0], P[1], P[0] + D[0], P[1] + D[1], C.q1, 2);
    p.dot(P[0], P[1], C.q1, 6);
  };

  const drag = conds.flatMap((c, i) => {
    if (c.p) return [{ get: () => c.p!, set: (x: number, y: number) => setConds(conds.map((d, j) => (j === i ? { ...d, p: [snap(x), snap(y)] as P2 } : d))) }];
    if (!curve) return [];
    const base = () => at(curve.x, curve.y, c.t);
    return [
      {
        get: () => [base()[0] + c.v![0], base()[1] + c.v![1]] as P2,
        set: (x: number, y: number) => setConds(conds.map((d, j) => (j === i ? { ...d, v: [snap(x - base()[0]), snap(y - base()[1])] as P2 } : d))),
      },
    ];
  });
  if (arc2) drag.push({ get: () => arc2.veg, set: (x: number, y: number) => setArc2({ ...arc2, veg: [snap(x), snap(y)] }) });

  const P = curve ? at(curve.x, curve.y, t) : ([0, 0] as P2);
  const D = curve ? dAt(curve.x, curve.y, t) : ([0, 0] as P2);
  const deg = conds.length - 1;

  return (
    <Bench
      title={arc2 ? 'Hermite-ívek C¹ csatlakozással' : 'Hermite-ív'}
      hint="A pontokat és a lila érintővektorok végét egérrel mozgathatod. Minden feltétel egy egyenlet; ahány feltétel, annyi együttható kell, ezért a fokszám a feltételek száma mínusz egy.">
      <div className="cols">
        <PlaneCanvas label="Hermite-ív" options={{ xmin: nezet[0], xmax: nezet[1], ymin: nezet[2], ymax: nezet[3], equal: true, aspect: 0.75 }} points={drag} draw={draw} />
        <div className="stack">
          <label className="f">
            t = {fmt(t, 2)}
            <input type="range" min={t0} max={t1} step={0.01} value={t} onChange={(e) => setT(Number(e.target.value))} />
          </label>
          {curve ? (
            <Kv
              rows={[
                ['feltételek', conds.map((c) => (c.p ? `P(${s(c.t)}) = ${pt(c.p)}` : `P′(${s(c.t)}) = ${pt(c.v!)}`)).join(';  ')],
                ['fokszám', `${conds.length} feltétel → ${deg}. fokú polinomok`],
                ['x(t)', polyString(curve.x, 't')],
                ['y(t)', polyString(curve.y, 't')],
                [`P(${fmt(t, 2)})`, pt(P)],
                [`P′(${fmt(t, 2)})`, pt(D)],
                ...(second && arc2
                  ? ([
                      ['2. ív x(t)', polyString(second.x, 't')],
                      ['2. ív y(t)', polyString(second.y, 't')],
                      ['C¹: kezdő érintő', `${pt(dAt(second.x, second.y, 0))} = az 1. ív végérintője`],
                    ] as [string, string][])
                  : []),
              ]}
            />
          ) : (
            <p className="err">Ezek a feltételek nem határoznak meg egyértelműen görbét.</p>
          )}
          <div className="legend">
            <span style={{ ['--c' as string]: 'var(--acc)' }}>{arc2 ? '1. ív' : 'Hermite-ív'}</span>
            <span style={{ ['--c' as string]: 'var(--q3)' }}>előírt érintővektor</span>
            <span style={{ ['--c' as string]: 'var(--q1)' }}>P(t), P′(t)</span>
            {arc2 ? <span style={{ ['--c' as string]: 'var(--q4)' }}>2. ív</span> : null}
          </div>
        </div>
      </div>
    </Bench>
  );
}
