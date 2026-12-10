import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Compass,
  Layers,
  RotateCcw,
  Ruler,
  Triangle,
} from 'lucide-react';
import { useI18n } from '../i18n';

export type SimilarityClassId = 'proportional' | 'hourglass' | 'orthogonal' | 'antiparallel';
export type S4Regime = 'secant' | 'tangent' | 'miss';

const S4_CENTER = { x: 222, y: 112 };
const S4_RADIUS = 74;
const S4_ORIGIN = { x: 34, y: 118 };
const S4_ANG1 = -0.22;
const S4_DISC_EPS = 1e-6;

/** Exact tilt value where ray 2 from O is tangent to the circle in S4 */
export const S4_TANGENT_TILT = (() => {
  const dxCenter = S4_CENTER.x - S4_ORIGIN.x;
  const dyCenter = S4_CENTER.y - S4_ORIGIN.y;
  const dist = Math.hypot(dxCenter, dyCenter);
  const centerAngle = Math.atan2(dyCenter, dxCenter);
  const tanAngle = centerAngle + Math.asin(S4_RADIUS / dist);
  return (tanAngle - 0.25) / 0.22;
})();

export function computeS1Geometry(s1Ratio: number, s1RightFactor: number) {
  const O = { x: 46, y: 175 };
  const C = { x: 296, y: 175 };
  const D = { x: 46 + 215 * s1RightFactor, y: 42 };
  const t = s1Ratio / (1 + s1Ratio); // OA / OC
  const A = {
    x: O.x + (C.x - O.x) * t,
    y: O.y + (C.y - O.y) * t,
  };
  const B = {
    x: O.x + (D.x - O.x) * t,
    y: O.y + (D.y - O.y) * t,
  };
  const len = (p: { x: number; y: number }, q: { x: number; y: number }) =>
    Math.hypot(q.x - p.x, q.y - p.y) / 25;
  const oa = len(O, A);
  const ac = len(A, C);
  const oc = len(O, C);
  const ob = len(O, B);
  const bd = len(B, D);
  const od = len(O, D);
  const ab = len(A, B);
  const cd = len(C, D);
  const isThalesEqual = Math.abs(s1Ratio - 1) < 0.03;
  return { O, A, B, C, D, t, oa, ac, oc, ob, bd, od, ab, cd, isThalesEqual };
}

export function computeS2Geometry(s2Scale: number, s2Skew: number) {
  const O = { x: 175, y: 112 };
  const halfBottom = 90;
  const dyBottom = 76;
  const dxSkew = s2Skew * 90;
  const C = { x: O.x - halfBottom + dxSkew, y: O.y + dyBottom };
  const D = { x: O.x + halfBottom + dxSkew, y: O.y + dyBottom };
  const A = {
    x: O.x - (C.x - O.x) * s2Scale,
    y: O.y - (C.y - O.y) * s2Scale,
  };
  const B = {
    x: O.x - (D.x - O.x) * s2Scale,
    y: O.y - (D.y - O.y) * s2Scale,
  };
  const len = (p: { x: number; y: number }, q: { x: number; y: number }) =>
    Math.hypot(q.x - p.x, q.y - p.y) / 20;
  const oa = len(O, A);
  const oc = len(O, C);
  const ob = len(O, B);
  const od = len(O, D);
  const ab = len(A, B);
  const cd = len(C, D);
  const isCongruent = Math.abs(s2Scale - 1) < 0.025;
  return { O, A, B, C, D, oa, oc, ob, od, ab, cd, isCongruent };
}

export function computeS3Geometry(s3Frac: number) {
  const A = { x: 42, y: 172 };
  const B = { x: 308, y: 172 };
  const R = (B.x - A.x) / 2;
  const center = { x: (A.x + B.x) / 2, y: A.y };
  const clampedFrac = Math.min(0.95, Math.max(0.05, s3Frac));
  const hx = A.x + (B.x - A.x) * clampedFrac;
  const ahPx = hx - A.x;
  const hbPx = B.x - hx;
  const chPx = Math.sqrt(Math.max(0, ahPx * hbPx));
  const H = { x: hx, y: A.y };
  const C = { x: hx, y: A.y - chPx };

  const scale = 1 / 26.6;
  const ah = ahPx * scale;
  const hb = hbPx * scale;
  const ab = (B.x - A.x) * scale;
  const ch = chPx * scale;
  const acPx = Math.hypot(C.x - A.x, C.y - A.y);
  const bcPx = Math.hypot(B.x - C.x, B.y - C.y);
  const ac = acPx * scale;
  const bc = bcPx * scale;

  // Right-angle marker at H: orient toward longer side of diameter so it stays strictly inside △ABC
  const hDir = clampedFrac > 0.5 ? -1 : 1;
  const hMarkerSize = Math.min(10, Math.max(4, chPx * 0.35), Math.max(ahPx, hbPx) * 0.35);

  // Right-angle marker at C (between CA and CB)
  const cMarkerSize = Math.min(9, Math.max(4, Math.min(acPx, bcPx) * 0.25));
  const uCA = acPx > 1e-6 ? { x: (A.x - C.x) / acPx, y: (A.y - C.y) / acPx } : { x: 0, y: 0 };
  const uCB = bcPx > 1e-6 ? { x: (B.x - C.x) / bcPx, y: (B.y - C.y) / bcPx } : { x: 0, y: 0 };
  const cCorner1 = { x: C.x + uCA.x * cMarkerSize, y: C.y + uCA.y * cMarkerSize };
  const cCorner2 = {
    x: C.x + (uCA.x + uCB.x) * cMarkerSize,
    y: C.y + (uCA.y + uCB.y) * cMarkerSize,
  };
  const cCorner3 = { x: C.x + uCB.x * cMarkerSize, y: C.y + uCB.y * cMarkerSize };

  return {
    A,
    B,
    C,
    H,
    center,
    R,
    ah,
    hb,
    ab,
    ch,
    ac,
    bc,
    hDir,
    hMarkerSize,
    cCorner1,
    cCorner2,
    cCorner3,
  };
}

type RayCircleResult =
  | {
      regime: 'secant';
      disc: number;
      near: { x: number; y: number; t: number };
      far: { x: number; y: number; t: number };
    }
  | {
      regime: 'tangent';
      disc: number;
      tangent: { x: number; y: number; t: number };
    }
  | {
      regime: 'miss';
      disc: number;
      missEnd: { x: number; y: number };
    };

function intersectRayCircleExact(
  origin: { x: number; y: number },
  center: { x: number; y: number },
  radius: number,
  angle: number
): RayCircleResult {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const fx = origin.x - center.x;
  const fy = origin.y - center.y;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const disc = b * b - 4 * c;

  if (disc > S4_DISC_EPS) {
    const sqrtDisc = Math.sqrt(disc);
    const tNear = (-b - sqrtDisc) / 2;
    const tFar = (-b + sqrtDisc) / 2;
    if (tNear > 0 && tFar > tNear) {
      return {
        regime: 'secant',
        disc,
        near: { x: origin.x + tNear * dx, y: origin.y + tNear * dy, t: tNear },
        far: { x: origin.x + tFar * dx, y: origin.y + tFar * dy, t: tFar },
      };
    }
  }

  if (Math.abs(disc) <= S4_DISC_EPS) {
    const tTan = -b / 2;
    if (tTan > 0) {
      return {
        regime: 'tangent',
        disc,
        tangent: { x: origin.x + tTan * dx, y: origin.y + tTan * dy, t: tTan },
      };
    }
  }

  const tMaxX = dx > 1e-4 ? (335 - origin.x) / dx : 280;
  const tMaxY = dy > 1e-4 ? (205 - origin.y) / dy : 280;
  const tMiss = Math.min(280, tMaxX, tMaxY);

  return {
    regime: 'miss',
    disc,
    missEnd: { x: origin.x + tMiss * dx, y: origin.y + tMiss * dy },
  };
}

export function computeS4Geometry(s4Tilt: number) {
  const ang2 = 0.25 + s4Tilt * 0.22;
  const ray1 = intersectRayCircleExact(S4_ORIGIN, S4_CENTER, S4_RADIUS, S4_ANG1);
  const ray2 = intersectRayCircleExact(S4_ORIGIN, S4_CENTER, S4_RADIUS, ang2);

  // Ray 1 is fixed as a strict secant
  const A = ray1.regime === 'secant' ? ray1.near : S4_ORIGIN;
  const C = ray1.regime === 'secant' ? ray1.far : S4_ORIGIN;
  const s = 1 / 25;
  const oa = ray1.regime === 'secant' ? ray1.near.t * s : 0;
  const oc = ray1.regime === 'secant' ? ray1.far.t * s : 0;
  const ac = ray1.regime === 'secant' ? (ray1.far.t - ray1.near.t) * s : 0;

  if (ray2.regime === 'secant') {
    const B = ray2.near;
    const D = ray2.far;
    const ob = ray2.near.t * s;
    const od = ray2.far.t * s;
    const bd = (ray2.far.t - ray2.near.t) * s;
    return {
      regime: 'secant' as S4Regime,
      disc: ray2.disc,
      O: S4_ORIGIN,
      center: S4_CENTER,
      r: S4_RADIUS,
      A,
      C,
      B,
      D,
      T: null,
      missEnd: null,
      oa,
      oc,
      ac,
      ob,
      od,
      bd,
      ot: null,
    };
  }

  if (ray2.regime === 'tangent') {
    const T = ray2.tangent;
    const ot = ray2.tangent.t * s;
    return {
      regime: 'tangent' as S4Regime,
      disc: ray2.disc,
      O: S4_ORIGIN,
      center: S4_CENTER,
      r: S4_RADIUS,
      A,
      C,
      B: null,
      D: null,
      T,
      missEnd: null,
      oa,
      oc,
      ac,
      ob: null,
      od: null,
      bd: 0,
      ot,
    };
  }

  return {
    regime: 'miss' as S4Regime,
    disc: ray2.disc,
    O: S4_ORIGIN,
    center: S4_CENTER,
    r: S4_RADIUS,
    A,
    C,
    B: null,
    D: null,
    T: null,
    missEnd: ray2.missEnd,
    oa,
    oc,
    ac,
    ob: null,
    od: null,
    bd: null,
    ot: null,
  };
}

export const SimilarityReferenceSection: React.FC = () => {
  const { t } = useI18n();
  const [activeClass, setActiveClass] = useState<SimilarityClassId>('proportional');

  // S1 state: OA : AC ratio and right-ray length factor
  const [s1Ratio, setS1Ratio] = useState<number>(0.6667);
  const [s1RightFactor, setS1RightFactor] = useState<number>(1.2);
  const [s1HideBases, setS1HideBases] = useState<boolean>(true);

  // S2 state: hourglass scale k = OA / OC and top-right skew
  const [s2Scale, setS2Scale] = useState<number>(0.6);
  const [s2Skew, setS2Skew] = useState<number>(0.18);

  // S3 state: projection position H along diameter AB
  const [s3Frac, setS3Frac] = useState<number>(0.28);

  // S4 state: tilt of second ray from O (covers secant, exact tangency, and outside circle)
  const [s4Tilt, setS4Tilt] = useState<number>(0.32);

  const classItems = useMemo(
    () => [
      {
        id: 'proportional' as SimilarityClassId,
        shortLabel: t('similarity.class.s1.short'),
        tag: t('similarity.class.s1.tag'),
        title: t('similarity.class.s1.title'),
        subtitle: t('similarity.class.s1.subtitle'),
      },
      {
        id: 'hourglass' as SimilarityClassId,
        shortLabel: t('similarity.class.s2.short'),
        tag: t('similarity.class.s2.tag'),
        title: t('similarity.class.s2.title'),
        subtitle: t('similarity.class.s2.subtitle'),
      },
      {
        id: 'orthogonal' as SimilarityClassId,
        shortLabel: t('similarity.class.s3.short'),
        tag: t('similarity.class.s3.tag'),
        title: t('similarity.class.s3.title'),
        subtitle: t('similarity.class.s3.subtitle'),
      },
      {
        id: 'antiparallel' as SimilarityClassId,
        shortLabel: t('similarity.class.s4.short'),
        tag: t('similarity.class.s4.tag'),
        title: t('similarity.class.s4.title'),
        subtitle: t('similarity.class.s4.subtitle'),
      },
    ],
    [t]
  );

  const s1Geom = useMemo(() => computeS1Geometry(s1Ratio, s1RightFactor), [s1Ratio, s1RightFactor]);
  const s2Geom = useMemo(() => computeS2Geometry(s2Scale, s2Skew), [s2Scale, s2Skew]);
  const s3Geom = useMemo(() => computeS3Geometry(s3Frac), [s3Frac]);
  const s4Geom = useMemo(() => computeS4Geometry(s4Tilt), [s4Tilt]);

  const activeMeta = classItems.find((c) => c.id === activeClass) || classItems[0];

  const handleResetCurrent = () => {
    if (activeClass === 'proportional') {
      setS1Ratio(0.6667);
      setS1RightFactor(1.2);
      setS1HideBases(true);
    } else if (activeClass === 'hourglass') {
      setS2Scale(0.6);
      setS2Skew(0.18);
    } else if (activeClass === 'orthogonal') {
      setS3Frac(0.28);
    } else {
      setS4Tilt(0.32);
    }
  };

  return (
    <div id="similarityReferenceSection" className="flex flex-col gap-5">
      {/* Section Heading */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200">
        <div>
          <div className="text-[11px] font-semibold text-indigo-700 tracking-wide">
            {t('similarity.sectionTag')}
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {t('similarity.sectionTitle')}
          </h3>
        </div>
        <button
          type="button"
          onClick={handleResetCurrent}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t('similarity.resetParams')}
        </button>
      </div>

      {/* Lead Comparison Strip: 3 Distinct Instruments */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-500">{t('similarity.lead.thalesTag')}</div>
          <div className="text-sm font-bold text-slate-900">{t('similarity.lead.thalesTitle')}</div>
          <p className="text-xs text-slate-600 leading-relaxed">{t('similarity.lead.thalesDesc')}</p>
        </div>

        <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-indigo-700">{t('similarity.lead.propTag')}</div>
          <div className="text-sm font-bold text-indigo-950">{t('similarity.lead.propTitle')}</div>
          <p className="text-xs text-slate-700 leading-relaxed">{t('similarity.lead.propDesc')}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-emerald-700">{t('similarity.lead.fullTag')}</div>
          <div className="text-sm font-bold text-slate-900">{t('similarity.lead.fullTitle')}</div>
          <p className="text-xs text-slate-600 leading-relaxed">{t('similarity.lead.fullDesc')}</p>
        </div>
      </div>

      {/* Interactive Class Selector Tabs */}
      <div className="bg-slate-100 p-1 rounded-xl border border-slate-200 flex flex-wrap gap-1">
        {classItems.map((item) => {
          const isSelected = activeClass === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveClass(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-white text-indigo-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Interactive Workspace Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {activeMeta.tag} · {t('similarity.modelLabel')}
            </div>
            <h4 className="text-sm md:text-base font-bold text-slate-900 mt-0.5">
              {activeMeta.title}
            </h4>
            <p className="text-xs text-slate-600 mt-0.5">{activeMeta.subtitle}</p>
          </div>
          {activeClass === 'antiparallel' ? (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 border ${
                s4Geom.regime === 'miss'
                  ? 'text-rose-800 bg-rose-50 border-rose-200'
                  : 'text-amber-800 bg-amber-50 border-amber-200'
              }`}
            >
              <AlertTriangle
                className={`w-3.5 h-3.5 ${
                  s4Geom.regime === 'miss' ? 'text-rose-600' : 'text-amber-600'
                }`}
              />
              {s4Geom.regime === 'secant' && t('similarity.badge.noParallel')}
              {s4Geom.regime === 'tangent' && t('similarity.badge.tangent')}
              {s4Geom.regime === 'miss' && t('similarity.badge.miss')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              {t('similarity.badge.invariantOk')}
            </span>
          )}
        </div>

        {/* Two-Column Interactive Stage + Controls */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Left: Interactive SVG Stage */}
          <div className="xl:col-span-6 bg-[#F8FAFC] border border-slate-200 rounded-xl p-3 flex flex-col justify-between">
            <svg
              viewBox="0 0 350 215"
              className="w-full h-auto max-h-[250px] select-none"
              role="img"
              aria-label={activeMeta.title}
            >
              <defs>
                <pattern id="simGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
                </pattern>
              </defs>
              <rect width="350" height="215" fill="url(#simGrid)" rx="8" />

              {activeClass === 'proportional' && (
                <>
                  <line x1={s1Geom.O.x} y1={s1Geom.O.y} x2={s1Geom.C.x} y2={s1Geom.C.y} stroke="#94A3B8" strokeWidth="1.5" />
                  <line x1={s1Geom.O.x} y1={s1Geom.O.y} x2={s1Geom.D.x} y2={s1Geom.D.y} stroke="#94A3B8" strokeWidth="1.5" />
                  <line x1={s1Geom.O.x} y1={s1Geom.O.y} x2={s1Geom.A.x} y2={s1Geom.A.y} stroke="#4F46E5" strokeWidth="3.2" strokeLinecap="round" />
                  <line x1={s1Geom.O.x} y1={s1Geom.O.y} x2={s1Geom.B.x} y2={s1Geom.B.y} stroke="#4F46E5" strokeWidth="3.2" strokeLinecap="round" />
                  <line x1={s1Geom.A.x} y1={s1Geom.A.y} x2={s1Geom.C.x} y2={s1Geom.C.y} stroke="#0284C7" strokeWidth="3.2" strokeLinecap="round" />
                  <line x1={s1Geom.B.x} y1={s1Geom.B.y} x2={s1Geom.D.x} y2={s1Geom.D.y} stroke="#0284C7" strokeWidth="3.2" strokeLinecap="round" />
                  <line
                    x1={s1Geom.A.x}
                    y1={s1Geom.A.y}
                    x2={s1Geom.B.x}
                    y2={s1Geom.B.y}
                    stroke={s1HideBases ? '#64748B' : '#059669'}
                    strokeWidth={s1HideBases ? '1.8' : '2.8'}
                    strokeDasharray={s1HideBases ? '5 4' : undefined}
                  />
                  <line
                    x1={s1Geom.C.x}
                    y1={s1Geom.C.y}
                    x2={s1Geom.D.x}
                    y2={s1Geom.D.y}
                    stroke={s1HideBases ? '#64748B' : '#059669'}
                    strokeWidth={s1HideBases ? '1.8' : '2.8'}
                    strokeDasharray={s1HideBases ? '5 4' : undefined}
                  />
                  <text
                    x={(s1Geom.A.x + s1Geom.B.x) / 2 - 14}
                    y={(s1Geom.A.y + s1Geom.B.y) / 2 - 8}
                    fontSize="10"
                    fontWeight="700"
                    fill={s1HideBases ? '#475569' : '#047857'}
                  >
                    AB ∥ CD
                  </text>
                  {[
                    { p: s1Geom.O, label: 'O', dx: -14, dy: 4 },
                    { p: s1Geom.A, label: 'A', dx: -4, dy: 15 },
                    { p: s1Geom.C, label: 'C', dx: 6, dy: 14 },
                    { p: s1Geom.B, label: 'B', dx: -10, dy: -10 },
                    { p: s1Geom.D, label: 'D', dx: 6, dy: -8 },
                  ].map((pt) => (
                    <g key={pt.label}>
                      <circle cx={pt.p.x} cy={pt.p.y} r="4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x={pt.p.x + pt.dx} y={pt.p.y + pt.dy} fontSize="12" fontWeight="700" fill="#0F172A">
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </>
              )}

              {activeClass === 'hourglass' && (
                <>
                  <line x1={s2Geom.A.x} y1={s2Geom.A.y} x2={s2Geom.D.x} y2={s2Geom.D.y} stroke="#CBD5E1" strokeWidth="1.2" strokeDasharray="4 4" />
                  <line x1={s2Geom.B.x} y1={s2Geom.B.y} x2={s2Geom.C.x} y2={s2Geom.C.y} stroke="#CBD5E1" strokeWidth="1.2" strokeDasharray="4 4" />
                  <polygon
                    points={`${s2Geom.O.x},${s2Geom.O.y} ${s2Geom.A.x},${s2Geom.A.y} ${s2Geom.B.x},${s2Geom.B.y}`}
                    fill="#4F46E5"
                    fillOpacity="0.1"
                  />
                  <polygon
                    points={`${s2Geom.O.x},${s2Geom.O.y} ${s2Geom.C.x},${s2Geom.C.y} ${s2Geom.D.x},${s2Geom.D.y}`}
                    fill="#0284C7"
                    fillOpacity="0.1"
                  />
                  <line x1={s2Geom.A.x} y1={s2Geom.A.y} x2={s2Geom.C.x} y2={s2Geom.C.y} stroke="#4F46E5" strokeWidth="2.4" />
                  <line x1={s2Geom.B.x} y1={s2Geom.B.y} x2={s2Geom.D.x} y2={s2Geom.D.y} stroke="#0284C7" strokeWidth="2.4" />
                  <line x1={s2Geom.A.x} y1={s2Geom.A.y} x2={s2Geom.B.x} y2={s2Geom.B.y} stroke="#059669" strokeWidth="2.8" />
                  <line x1={s2Geom.C.x} y1={s2Geom.C.y} x2={s2Geom.D.x} y2={s2Geom.D.y} stroke="#059669" strokeWidth="2.8" />
                  <text
                    x={(s2Geom.C.x + s2Geom.D.x) / 2 - 22}
                    y={s2Geom.C.y + 18}
                    fontSize="10"
                    fontWeight="700"
                    fill="#047857"
                  >
                    AB ∥ CD
                  </text>
                  {[
                    { p: s2Geom.O, label: 'O', dx: 8, dy: 4 },
                    { p: s2Geom.A, label: 'A', dx: 6, dy: -8 },
                    { p: s2Geom.B, label: 'B', dx: -14, dy: -8 },
                    { p: s2Geom.C, label: 'C', dx: -14, dy: 14 },
                    { p: s2Geom.D, label: 'D', dx: 6, dy: 14 },
                  ].map((pt) => (
                    <g key={pt.label}>
                      <circle cx={pt.p.x} cy={pt.p.y} r="4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x={pt.p.x + pt.dx} y={pt.p.y + pt.dy} fontSize="12" fontWeight="700" fill="#0F172A">
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </>
              )}

              {activeClass === 'orthogonal' && (
                <>
                  <path
                    d={`M ${s3Geom.A.x} ${s3Geom.A.y} A ${s3Geom.R} ${s3Geom.R} 0 0 1 ${s3Geom.B.x} ${s3Geom.B.y}`}
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  <polygon
                    points={`${s3Geom.A.x},${s3Geom.A.y} ${s3Geom.C.x},${s3Geom.C.y} ${s3Geom.H.x},${s3Geom.H.y}`}
                    fill="#4F46E5"
                    fillOpacity="0.1"
                  />
                  <polygon
                    points={`${s3Geom.H.x},${s3Geom.H.y} ${s3Geom.C.x},${s3Geom.C.y} ${s3Geom.B.x},${s3Geom.B.y}`}
                    fill="#0284C7"
                    fillOpacity="0.1"
                  />
                  <line x1={s3Geom.A.x} y1={s3Geom.A.y} x2={s3Geom.H.x} y2={s3Geom.H.y} stroke="#4F46E5" strokeWidth="3" />
                  <line x1={s3Geom.H.x} y1={s3Geom.H.y} x2={s3Geom.B.x} y2={s3Geom.B.y} stroke="#0284C7" strokeWidth="3" />
                  <line x1={s3Geom.A.x} y1={s3Geom.A.y} x2={s3Geom.C.x} y2={s3Geom.C.y} stroke="#0F172A" strokeWidth="2.2" />
                  <line x1={s3Geom.B.x} y1={s3Geom.B.y} x2={s3Geom.C.x} y2={s3Geom.C.y} stroke="#0F172A" strokeWidth="2.2" />
                  <line x1={s3Geom.C.x} y1={s3Geom.C.y} x2={s3Geom.H.x} y2={s3Geom.H.y} stroke="#059669" strokeWidth="2.8" />
                  {/* Right angle marker at H (strictly oriented inside △ABC) */}
                  <polyline
                    points={`${s3Geom.H.x + s3Geom.hDir * s3Geom.hMarkerSize},${s3Geom.H.y} ${
                      s3Geom.H.x + s3Geom.hDir * s3Geom.hMarkerSize
                    },${s3Geom.H.y - s3Geom.hMarkerSize} ${s3Geom.H.x},${s3Geom.H.y - s3Geom.hMarkerSize}`}
                    fill="none"
                    stroke="#059669"
                    strokeWidth="1.4"
                  />
                  {/* Right angle marker at C (∠ACB = 90°) */}
                  <polyline
                    points={`${s3Geom.cCorner1.x},${s3Geom.cCorner1.y} ${s3Geom.cCorner2.x},${s3Geom.cCorner2.y} ${s3Geom.cCorner3.x},${s3Geom.cCorner3.y}`}
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="1.4"
                  />
                  <circle cx={s3Geom.center.x} cy={s3Geom.center.y} r="2.5" fill="#64748B" />
                  <text x={s3Geom.center.x - 4} y={s3Geom.center.y + 15} fontSize="10" fill="#64748B" fontWeight="600">
                    O
                  </text>
                  {[
                    { p: s3Geom.A, label: 'A', dx: -14, dy: 4 },
                    { p: s3Geom.B, label: 'B', dx: 6, dy: 4 },
                    { p: s3Geom.C, label: 'C (90°)', dx: -16, dy: -11 },
                    { p: s3Geom.H, label: 'H', dx: -4, dy: 16 },
                  ].map((pt) => (
                    <g key={pt.label}>
                      <circle cx={pt.p.x} cy={pt.p.y} r="4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x={pt.p.x + pt.dx} y={pt.p.y + pt.dy} fontSize="11.5" fontWeight="700" fill="#0F172A">
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </>
              )}

              {activeClass === 'antiparallel' && (
                <>
                  <circle
                    cx={s4Geom.center.x}
                    cy={s4Geom.center.y}
                    r={s4Geom.r}
                    fill="#F8FAFC"
                    stroke="#94A3B8"
                    strokeWidth="1.5"
                  />
                  {/* Secant O-A-C */}
                  <line x1={s4Geom.O.x} y1={s4Geom.O.y} x2={s4Geom.C.x} y2={s4Geom.C.y} stroke="#4F46E5" strokeWidth="2.2" />

                  {s4Geom.regime === 'secant' && s4Geom.B && s4Geom.D && (
                    <>
                      <line x1={s4Geom.O.x} y1={s4Geom.O.y} x2={s4Geom.D.x} y2={s4Geom.D.y} stroke="#0284C7" strokeWidth="2.2" />
                      <line x1={s4Geom.A.x} y1={s4Geom.A.y} x2={s4Geom.B.x} y2={s4Geom.B.y} stroke="#D97706" strokeWidth="2.6" />
                      <line x1={s4Geom.C.x} y1={s4Geom.C.y} x2={s4Geom.D.x} y2={s4Geom.D.y} stroke="#D97706" strokeWidth="2.6" />
                      <text x={175} y={24} fontSize="10" fontWeight="700" fill="#B45309">
                        {t('similarity.s4.svgSecantLabel')}
                      </text>
                      {[
                        { p: s4Geom.O, label: 'O', dx: -14, dy: 4 },
                        { p: s4Geom.A, label: 'A', dx: -6, dy: -10 },
                        { p: s4Geom.B, label: 'B', dx: -8, dy: 15 },
                        { p: s4Geom.C, label: 'C', dx: 6, dy: -8 },
                        { p: s4Geom.D, label: 'D', dx: 6, dy: 14 },
                      ].map((pt) => (
                        <g key={pt.label}>
                          <circle cx={pt.p.x} cy={pt.p.y} r="4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
                          <text x={pt.p.x + pt.dx} y={pt.p.y + pt.dy} fontSize="11.5" fontWeight="700" fill="#0F172A">
                            {pt.label}
                          </text>
                        </g>
                      ))}
                    </>
                  )}

                  {s4Geom.regime === 'tangent' && s4Geom.T && (
                    <>
                      <line x1={s4Geom.O.x} y1={s4Geom.O.y} x2={s4Geom.T.x} y2={s4Geom.T.y} stroke="#0284C7" strokeWidth="2.4" />
                      <line x1={s4Geom.A.x} y1={s4Geom.A.y} x2={s4Geom.T.x} y2={s4Geom.T.y} stroke="#D97706" strokeWidth="2.2" strokeDasharray="4 3" />
                      <line x1={s4Geom.C.x} y1={s4Geom.C.y} x2={s4Geom.T.x} y2={s4Geom.T.y} stroke="#D97706" strokeWidth="2.2" strokeDasharray="4 3" />
                      <text x={165} y={24} fontSize="10" fontWeight="700" fill="#B45309">
                        {t('similarity.s4.svgTangentLabel')}
                      </text>
                      {[
                        { p: s4Geom.O, label: 'O', dx: -14, dy: 4 },
                        { p: s4Geom.A, label: 'A', dx: -6, dy: -10 },
                        { p: s4Geom.C, label: 'C', dx: 6, dy: -8 },
                        { p: s4Geom.T, label: 'T', dx: 4, dy: 15 },
                      ].map((pt) => (
                        <g key={pt.label}>
                          <circle cx={pt.p.x} cy={pt.p.y} r="4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
                          <text x={pt.p.x + pt.dx} y={pt.p.y + pt.dy} fontSize="11.5" fontWeight="700" fill="#0F172A">
                            {pt.label}
                          </text>
                        </g>
                      ))}
                    </>
                  )}

                  {s4Geom.regime === 'miss' && s4Geom.missEnd && (
                    <>
                      <line
                        x1={s4Geom.O.x}
                        y1={s4Geom.O.y}
                        x2={s4Geom.missEnd.x}
                        y2={s4Geom.missEnd.y}
                        stroke="#E11D48"
                        strokeWidth="2"
                        strokeDasharray="6 4"
                      />
                      <text x={175} y={24} fontSize="10" fontWeight="700" fill="#BE123C">
                        {t('similarity.s4.svgMissLabel')}
                      </text>
                      {[
                        { p: s4Geom.O, label: 'O', dx: -14, dy: 4 },
                        { p: s4Geom.A, label: 'A', dx: -6, dy: -10 },
                        { p: s4Geom.C, label: 'C', dx: 6, dy: -8 },
                      ].map((pt) => (
                        <g key={pt.label}>
                          <circle cx={pt.p.x} cy={pt.p.y} r="4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
                          <text x={pt.p.x + pt.dx} y={pt.p.y + pt.dy} fontSize="11.5" fontWeight="700" fill="#0F172A">
                            {pt.label}
                          </text>
                        </g>
                      ))}
                    </>
                  )}
                </>
              )}
            </svg>

            {/* Interactive Controls directly below diagram */}
            <div className="pt-3 mt-2 border-t border-slate-200 space-y-2.5">
              {activeClass === 'proportional' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {t('similarity.s1.presetsLabel')}
                    </span>
                    <div className="flex items-center gap-1">
                      {[
                        { label: t('similarity.s1.presetThales'), val: 1.0 },
                        { label: '1 : 2', val: 0.5 },
                        { label: '2 : 3', val: 0.6667 },
                        { label: '3 : 1', val: 3.0 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setS1Ratio(preset.val)}
                          className={`px-2 py-1 rounded text-[11px] font-mono font-semibold border transition cursor-pointer ${
                            Math.abs(s1Ratio - preset.val) < 0.04
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                      <span className="flex justify-between">
                        <span>{t('similarity.s1.ratioLabel')}</span>
                        <span className="font-mono font-bold tabular-nums">{s1Ratio.toFixed(2)}</span>
                      </span>
                      <input
                        type="range"
                        min="0.25"
                        max="3.0"
                        step="0.05"
                        value={s1Ratio}
                        onChange={(e) => setS1Ratio(Number(e.target.value))}
                        className="accent-indigo-600 cursor-pointer"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                      <span className="flex justify-between">
                        <span>{t('similarity.s1.secondSideLabel')}</span>
                        <span className="font-mono font-bold tabular-nums">{s1Geom.od.toFixed(1)}</span>
                      </span>
                      <input
                        type="range"
                        min="0.7"
                        max="1.35"
                        step="0.05"
                        value={s1RightFactor}
                        onChange={(e) => setS1RightFactor(Number(e.target.value))}
                        className="accent-sky-600 cursor-pointer"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setS1HideBases((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        s1HideBases
                          ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                          : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      }`}
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      {s1HideBases ? t('similarity.s1.modeTransfer') : t('similarity.s1.modeFull')}
                    </button>
                  </div>
                </>
              )}

              {activeClass === 'hourglass' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                    <span className="flex justify-between">
                      <span>{t('similarity.s2.scaleLabel')}</span>
                      <span className="font-mono font-bold tabular-nums">{s2Scale.toFixed(2)}</span>
                    </span>
                    <input
                      type="range"
                      min="0.35"
                      max="1.15"
                      step="0.05"
                      value={s2Scale}
                      onChange={(e) => setS2Scale(Number(e.target.value))}
                      className="accent-indigo-600 cursor-pointer"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                    <span className="flex justify-between">
                      <span>{t('similarity.s2.skewLabel')}</span>
                      <span className="font-mono font-bold tabular-nums">{s2Skew.toFixed(2)}</span>
                    </span>
                    <input
                      type="range"
                      min="-0.35"
                      max="0.35"
                      step="0.05"
                      value={s2Skew}
                      onChange={(e) => setS2Skew(Number(e.target.value))}
                      className="accent-sky-600 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {activeClass === 'orthogonal' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">{t('similarity.s3.projPresetsLabel')}</span>
                    <div className="flex items-center gap-1">
                      {[
                        { label: '1 : 4', val: 0.2 },
                        { label: '1 : 3', val: 0.25 },
                        { label: t('similarity.s3.presetIsosceles'), val: 0.5 },
                        { label: '3 : 1', val: 0.75 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setS3Frac(p.val)}
                          className={`px-2 py-1 rounded text-[11px] font-mono font-semibold border transition cursor-pointer ${
                            Math.abs(s3Frac - p.val) < 0.03
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                    <span className="flex justify-between">
                      <span>{t('similarity.s3.fracLabel')}</span>
                      <span className="font-mono font-bold tabular-nums">{(s3Frac * 100).toFixed(0)}%</span>
                    </span>
                    <input
                      type="range"
                      min="0.12"
                      max="0.88"
                      step="0.01"
                      value={s3Frac}
                      onChange={(e) => setS3Frac(Number(e.target.value))}
                      className="accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {activeClass === 'antiparallel' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    {[
                      { label: t('similarity.s4.presetSecant'), val: 0.32, active: s4Geom.regime === 'secant' },
                      { label: t('similarity.s4.presetTangent'), val: S4_TANGENT_TILT, active: s4Geom.regime === 'tangent' },
                      { label: t('similarity.s4.presetMiss'), val: 0.68, active: s4Geom.regime === 'miss' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setS4Tilt(preset.val)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold border transition cursor-pointer ${
                          preset.active
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                    <span className="flex justify-between">
                      <span>{t('similarity.s4.tiltLabel')}</span>
                      <span className="font-mono font-bold tabular-nums">{s4Tilt.toFixed(2)}</span>
                    </span>
                    <input
                      type="range"
                      min="0.05"
                      max="0.75"
                      step="0.01"
                      value={s4Tilt}
                      onChange={(e) => setS4Tilt(Number(e.target.value))}
                      className="accent-amber-600 cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Formulas, Proofs & Mistake Guards */}
          <div className="xl:col-span-6 flex flex-col justify-between gap-3">
            {activeClass === 'proportional' && (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{t('similarity.s1.card1Title')}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-2.5 font-mono text-xs tabular-nums space-y-1">
                    <div className="flex justify-between text-slate-700">
                      <span>{t('similarity.s1.sideOC')} = {s1Geom.oa.toFixed(2)} / {s1Geom.ac.toFixed(2)}</span>
                      <span className="font-bold text-indigo-700">= {(s1Geom.oa / s1Geom.ac).toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>{t('similarity.s1.sideOD')} = {s1Geom.ob.toFixed(2)} / {s1Geom.bd.toFixed(2)}</span>
                      <span className="font-bold text-indigo-700">= {(s1Geom.ob / s1Geom.bd).toFixed(3)}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {s1Geom.isThalesEqual ? t('similarity.s1.noteThales') : t('similarity.s1.noteProp')}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Triangle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t('similarity.s1.card2Title')}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-2.5 font-mono text-xs tabular-nums space-y-1">
                    <div className="flex justify-between text-slate-700">
                      <span>{t('similarity.s1.smallToWhole')} = {s1Geom.oa.toFixed(2)} / {s1Geom.oc.toFixed(2)}</span>
                      <span className="font-bold text-emerald-700">k = {(s1Geom.oa / s1Geom.oc).toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>{t('similarity.s1.basesRatio')} = {s1Geom.ab.toFixed(2)} / {s1Geom.cd.toFixed(2)}</span>
                      <span className="font-bold text-emerald-700">k = {(s1Geom.ab / s1Geom.cd).toFixed(3)}</span>
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>{t('similarity.s1.mistakePrefix')}</strong>{' '}
                      <span className="font-mono tabular-nums">
                        OA / AC = {(s1Geom.oa / s1Geom.ac).toFixed(3)} ≠ AB / CD = {(s1Geom.ab / s1Geom.cd).toFixed(3)}
                      </span>
                      . {t('similarity.s1.mistakeSuffix')}
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeClass === 'hourglass' && (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{t('similarity.s2.cardTitle')}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-2.5 font-mono text-xs tabular-nums space-y-1">
                    <div className="flex justify-between">
                      <span>OA / OC = {s2Geom.oa.toFixed(2)} / {s2Geom.oc.toFixed(2)}</span>
                      <span className="font-bold text-indigo-700">= {(s2Geom.oa / s2Geom.oc).toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>OB / OD = {s2Geom.ob.toFixed(2)} / {s2Geom.od.toFixed(2)}</span>
                      <span className="font-bold text-indigo-700">= {(s2Geom.ob / s2Geom.od).toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-1">
                      <span>AB / CD = {s2Geom.ab.toFixed(2)} / {s2Geom.cd.toFixed(2)}</span>
                      <span className="font-bold text-emerald-700">k = {(s2Geom.ab / s2Geom.cd).toFixed(3)}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {s2Geom.isCongruent ? t('similarity.s2.congruentNote') : t('similarity.s2.desc')}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-slate-900">{t('similarity.s2.trapTitle')}</div>
                  <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside leading-relaxed">
                    <li>{t('similarity.s2.trapItem1')}</li>
                    <li>
                      {t('similarity.s2.trapItem2')}{' '}
                      <span className="font-mono tabular-nums">
                        S(△OAB) / S(△OCD) = k² = {(s2Scale * s2Scale).toFixed(3)}
                      </span>
                      .
                    </li>
                    <li>{t('similarity.s2.trapItem3')}</li>
                  </ul>
                </div>
              </>
            )}

            {activeClass === 'orthogonal' && (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t('similarity.s3.cardTitle')}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{t('similarity.s3.desc')}</p>
                  <div className="bg-white border border-slate-200 rounded-lg p-2.5 font-mono text-xs tabular-nums space-y-1">
                    <div className="flex justify-between">
                      <span>CH² = {(s3Geom.ch * s3Geom.ch).toFixed(2)}</span>
                      <span className="font-bold text-emerald-700">AH · HB = {(s3Geom.ah * s3Geom.hb).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>AC² = {(s3Geom.ac * s3Geom.ac).toFixed(2)}</span>
                      <span className="font-bold text-indigo-700">AB · AH = {(s3Geom.ab * s3Geom.ah).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>BC² = {(s3Geom.bc * s3Geom.bc).toFixed(2)}</span>
                      <span className="font-bold text-sky-700">AB · HB = {(s3Geom.ab * s3Geom.hb).toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-600 leading-relaxed">
                  {t('similarity.s3.note', { value: s3Geom.ch.toFixed(2) })}
                </div>
              </>
            )}

            {activeClass === 'antiparallel' && (
              <>
                {s4Geom.regime === 'secant' && s4Geom.ob !== null && s4Geom.od !== null && s4Geom.bd !== null && (
                  <>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                      <div className="text-xs font-bold text-slate-900">{t('similarity.s4.cardTitle')}</div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2.5 font-mono text-xs tabular-nums space-y-1">
                        <div className="flex justify-between">
                          <span>{t('similarity.s4.prod1')} = {s4Geom.oa.toFixed(2)} · {s4Geom.oc.toFixed(2)}</span>
                          <span className="font-bold text-indigo-700">= {(s4Geom.oa * s4Geom.oc).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{t('similarity.s4.prod2')} = {s4Geom.ob.toFixed(2)} · {s4Geom.od.toFixed(2)}</span>
                          <span className="font-bold text-indigo-700">= {(s4Geom.ob * s4Geom.od).toFixed(2)}</span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{t('similarity.s4.desc')}</p>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-1.5 text-xs text-amber-950">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>{t('similarity.s4.trapTitle')}</span>
                      </div>
                      <div className="font-mono tabular-nums bg-white/80 border border-amber-200 rounded-lg p-2">
                        OA / AC = {(s4Geom.oa / s4Geom.ac).toFixed(3)} &nbsp;≠&nbsp; OB / BD = {(s4Geom.ob / s4Geom.bd).toFixed(3)}
                      </div>
                      <p className="text-amber-900 leading-relaxed">{t('similarity.s4.trapDesc')}</p>
                    </div>
                  </>
                )}

                {s4Geom.regime === 'tangent' && s4Geom.ot !== null && (
                  <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-2.5">
                    <div className="text-xs font-bold text-amber-950">{t('similarity.s4.tangentTitle')}</div>
                    <div className="bg-white border border-amber-200 rounded-lg p-2.5 font-mono text-xs tabular-nums space-y-1">
                      <div className="flex justify-between">
                        <span>{t('similarity.s4.prod1')} = {s4Geom.oa.toFixed(2)} · {s4Geom.oc.toFixed(2)}</span>
                        <span className="font-bold text-indigo-700">= {(s4Geom.oa * s4Geom.oc).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t('similarity.s4.tangentProd')} = {s4Geom.ot.toFixed(2)}²</span>
                        <span className="font-bold text-indigo-700">= {(s4Geom.ot * s4Geom.ot).toFixed(2)}</span>
                      </div>
                    </div>
                    <p className="text-xs text-amber-950 leading-relaxed">{t('similarity.s4.tangentNote')}</p>
                  </div>
                )}

                {s4Geom.regime === 'miss' && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-2">
                    <div className="text-xs font-bold text-rose-950 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{t('similarity.s4.missTitle')}</span>
                    </div>
                    <p className="text-xs text-rose-900 leading-relaxed">{t('similarity.s4.missDesc')}</p>
                    <div className="bg-white/90 border border-rose-200 rounded-lg p-2.5 font-mono text-xs tabular-nums text-rose-900">
                      OA · OC = {(s4Geom.oa * s4Geom.oc).toFixed(2)} (ray 1), &nbsp; Δ = {s4Geom.disc.toFixed(1)} &lt; 0 (ray 2)
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Decision Table: Tool Disambiguation + General Criteria */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="text-xs font-bold text-slate-900">{t('similarity.table.title')}</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 font-semibold">
                <th className="py-2 pr-3">{t('similarity.table.colConfig')}</th>
                <th className="py-2 px-3">{t('similarity.table.colCond')}</th>
                <th className="py-2 px-3">{t('similarity.table.colFormula')}</th>
                <th className="py-2 pl-3">{t('similarity.table.colVerify')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-900">{t('similarity.table.r1Name')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r1Cond')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r1Form')}</td>
                <td className="py-2.5 pl-3 font-mono text-[11px]">{t('similarity.table.r1Ver')}</td>
              </tr>
              <tr className="bg-indigo-50/30">
                <td className="py-2.5 pr-3 font-semibold text-indigo-950">{t('similarity.table.r2Name')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r2Cond')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px] font-bold">{t('similarity.table.r2Form')}</td>
                <td className="py-2.5 pl-3 font-mono text-[11px]">{t('similarity.table.r2Ver')}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-900">{t('similarity.table.r3Name')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r3Cond')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r3Form')}</td>
                <td className="py-2.5 pl-3 font-mono text-[11px]">{t('similarity.table.r3Ver')}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-900">{t('similarity.table.r4Name')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r4Cond')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r4Form')}</td>
                <td className="py-2.5 pl-3 font-mono text-[11px]">{t('similarity.table.r4Ver')}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-amber-900">{t('similarity.table.r5Name')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r5Cond')}</td>
                <td className="py-2.5 px-3 font-mono text-[11px]">{t('similarity.table.r5Form')}</td>
                <td className="py-2.5 pl-3 font-mono text-[11px]">{t('similarity.table.r5Ver')}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px] text-slate-600 leading-relaxed">
          <strong className="text-slate-800">{t('similarity.criteria.title')}</strong>{' '}
          {t('similarity.criteria.desc')}
        </div>
      </div>
    </div>
  );
};
