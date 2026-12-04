// Bézier curve from draggable control points: the curve via Bernstein polynomials, the de Casteljau
// construction at t, the end tangents n(P₁ − P₀) and n(Pₙ − Pₙ₋₁), and optionally a Hermite arc joined
// to the end with C¹ continuity (as in the lab's MATLAB files).
import { useState } from 'react';

import { bezier, bezierPolynomial, bezierTangent, deCasteljau, fitCurve, type P2 } from '@/lib/curves';
import { fmt, MINUS } from '@/lib/numbers';
import type { Plane } from '@/lib/plane';
import { derivative, horner, polyString } from '@/lib/poly';

import { Bench, Kv, PlaneCanvas } from './ui';

const s = (x: number) => fmt(x).replace('-', MINUS);
const pt = ([x, y]: P2) => `(${s(x)}, ${s(y)})`;
const snap = (v: number) => Math.round(v * 2) / 2;

export function BezierGorbe({
  pontok = [
    [2, 2],
    [4, 5],
    [9, 4],
    [8, 1],
    [5, 0],
  ],
  decasteljau = true,
  csatlakozas = false,
  nezet = [-1, 12, -2, 7],
}: {
  /** control points P₀ … Pₙ */
  pontok?: P2[];
  /** show the de Casteljau construction at t */
  decasteljau?: boolean;
  /** join a Hermite arc to the end of the curve with C¹ continuity */
  csatlakozas?: boolean;
  /** view: [xmin, xmax, ymin, ymax] */
  nezet?: [number, number, number, number];
}) {
  const [P, setP] = useState<P2[]>(pontok);
  const [t, setT] = useState(0.5);
  const [E, setE] = useState<P2>([0, 2]);
  const [V, setV] = useState<P2>([0, 5]);
  const n = P.length - 1;
  const T0 = bezierTangent(P, 0);
  const T1 = bezierTangent(P, 1);
  const end = P[n];
  const arc = csatlakozas
    ? fitCurve([
        { t: 0, p: end },
        { t: 1, p: E },
        { t: 0, v: T1 },
        { t: 1, v: V },
      ])
    : null;

  const draw = (p: Plane) => {
    const C = p.col;
    p.polygon(P, C.muted, 1.2, false, [5, 5]);
    const pts: P2[] = [];
    for (let i = 0; i <= 200; i++) pts.push(bezier(P, i / 200));
    p.polygon(pts, C.acc, 2.8, false);
    if (arc) {
      const a: P2[] = [];
      for (let i = 0; i <= 120; i++) a.push([horner(arc.x, i / 120), horner(arc.y, i / 120)]);
      p.polygon(a, C.q4, 2.8, false);
      p.arrow(E[0], E[1], E[0] + V[0], E[1] + V[1], C.q4, 2);
      p.dot(E[0], E[1], C.q4, 5);
      p.text(E[0], E[1], 'végpont', C.q4, 8, 16);
    }
    if (decasteljau) {
      const L = deCasteljau(P, t);
      L.slice(1, -1).forEach((lev) => {
        p.polygon(lev, C.q3, 1.2, false);
        lev.forEach((q) => p.dot(q[0], q[1], C.q3, 3, false));
      });
    }
    p.arrow(P[0][0], P[0][1], P[0][0] + T0[0], P[0][1] + T0[1], C.q1, 2);
    p.arrow(end[0], end[1], end[0] + T1[0], end[1] + T1[1], C.q1, 2);
    P.forEach((q, i) => {
      p.dot(q[0], q[1], C.ink, 5);
      p.text(q[0], q[1], `P${i}`, C.ink, 8, -8);
    });
    const B = bezier(P, t);
    p.dot(B[0], B[1], C.q1, 6);
  };

  const drag = P.map((_, i) => ({ get: () => P[i], set: (x: number, y: number) => setP(P.map((q, j) => (j === i ? [snap(x), snap(y)] : q))) }));
  if (csatlakozas)
    drag.push(
      { get: () => E, set: (x: number, y: number) => setE([snap(x), snap(y)]) },
      { get: () => [E[0] + V[0], E[1] + V[1]] as P2, set: (x: number, y: number) => setV([snap(x - E[0]), snap(y - E[1])]) }
    );

  const bx = bezierPolynomial(P.map((q) => q[0]));
  const by = bezierPolynomial(P.map((q) => q[1]));
  const B = bezier(P, t);

  return (
    <Bench
      title={csatlakozas ? 'Bézier-görbe és csatlakozó Hermite-ív' : 'Bézier-görbe'}
      hint="A fekete kontrollpontokat egérrel mozgathatod. A görbe csak az első és az utolsó ponton megy át; a többi pont „húzza” maga felé. A kék nyilak a kezdő- és végpontbeli érintővektorok.">
      <div className="cols">
        <PlaneCanvas key={P.length} label="Bézier-görbe" options={{ xmin: nezet[0], xmax: nezet[1], ymin: nezet[2], ymax: nezet[3], equal: true, aspect: 0.75 }} points={drag} draw={draw} />
        <div className="stack">
          <label className="f">
            t = {fmt(t, 2)}
            <input type="range" min={0} max={1} step={0.01} value={t} onChange={(e) => setT(Number(e.target.value))} />
          </label>
          <div className="row">
            <button type="button" className="btn" disabled={n >= 6} onClick={() => setP([...P, [snap((P[n][0] + 9) / 2), snap(P[n][1] + 1)]])}>
              + pont
            </button>
            <button type="button" className="btn" disabled={n <= 1} onClick={() => setP(P.slice(0, -1))}>
              − pont
            </button>
          </div>
          <Kv
            rows={[
              ['fokszám', `n = ${n} (${n + 1} kontrollpont)`],
              ['x(t)', polyString(bx, 't')],
              ['y(t)', polyString(by, 't')],
              [`P(${fmt(t, 2)})`, pt(B)],
              [`kezdő érintő ${n}(P1 − P0)`, pt(T0)],
              [`végpontbeli ${n}(P${n} − P${n - 1})`, pt(T1)],
              ...(arc
                ? ([
                    ['Hermite x(t)', polyString(arc.x, 't')],
                    ['Hermite y(t)', polyString(arc.y, 't')],
                    ["kezdő érintő = Bézier végérintő", pt([horner(derivative(arc.x), 0), horner(derivative(arc.y), 0)])],
                  ] as [string, string][])
                : []),
            ]}
          />
          <div className="legend">
            <span style={{ ['--c' as string]: 'var(--acc)' }}>Bézier-görbe</span>
            {decasteljau ? <span style={{ ['--c' as string]: 'var(--q3)' }}>de Casteljau</span> : null}
            <span style={{ ['--c' as string]: 'var(--q1)' }}>érintővektor</span>
            {arc ? <span style={{ ['--c' as string]: 'var(--q4)' }}>Hermite-ív (C¹)</span> : null}
          </div>
        </div>
      </div>
    </Bench>
  );
}
