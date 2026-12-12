import { EngineResult, TriangleClass, VertexId } from '../types';
import { computeGeometryBase } from './geometryState';
import { GEOMETRY_MIN_ABSOLUTE_TOLERANCE } from './geometryIntersections';

const CYCLIC_DEGENERACY_EPS = 1e-6;

export class ClassicalEngine {
  compute(pointsU: { A: number; B: number; C: number }, R: number): EngineResult {
    const inputsValid =
      Boolean(pointsU) &&
      Number.isFinite(pointsU.A) &&
      Number.isFinite(pointsU.B) &&
      Number.isFinite(pointsU.C) &&
      Number.isFinite(R) &&
      R > GEOMETRY_MIN_ABSOLUTE_TOLERANCE;

    if (!inputsValid) {
      return {
        engineName: 'classical',
        engineDisplayName: 'CLASSICAL (Trigonometric)',
        arcs: { AB: 0, BC: 0, CA: 0 },
        angles: { A: 0, B: 0, C: 0 },
        chords: { AB: 0, BC: 0, CA: 0 },
        perimeter: 0,
        area: 0,
        classification: 'degenerate',
        classificationName: 'Вырожденный',
        centerPositionDesc: 'Невалидные параметры окружности или координат вершин',
        isDegenerate: true,
        anglesValid: false,
        degeneracyReason: 'Невалидные координаты вершин или радиус R <= 0',
        ops: { addSub: 0, mulDiv: 0, sqrt: 0, trig: 0, total: 0 },
        computationSteps: [
          '1. Проверка входных параметров выявила невалидные координаты или радиус R ≤ 0',
          '2. Конфигурация классифицирована как вырожденная (без деления на ноль и NaN)',
        ],
      };
    }

    const geo = computeGeometryBase(pointsU, R);
    const vMap: Record<VertexId, { x: number; y: number }> = {
      A: geo.vertices.find((v) => v.id === 'A')!,
      B: geo.vertices.find((v) => v.id === 'B')!,
      C: geo.vertices.find((v) => v.id === 'C')!,
    };

    let addSub = 0;
    let mulDiv = 0;
    let sqrt = 0;
    let trig = 0;

    // Cartesian Coordinates (cos, sin)
    trig += 6;
    mulDiv += 6;

    // Euclidean Distance for chords: sqrt( (x1-x2)^2 + (y1-y2)^2 )
    addSub += 9;
    mulDiv += 6;
    sqrt += 3;

    const L_AB = Math.hypot(vMap.A.x - vMap.B.x, vMap.A.y - vMap.B.y);
    const L_BC = Math.hypot(vMap.B.x - vMap.C.x, vMap.B.y - vMap.C.y);
    const L_CA = Math.hypot(vMap.C.x - vMap.A.x, vMap.C.y - vMap.A.y);

    const arcAB = geo.arcs.AB.fraction;
    const arcBC = geo.arcs.BC.fraction;
    const arcCA = geo.arcs.CA.fraction;

    const perimeter = L_AB + L_BC + L_CA;
    const chordTol = Math.max(GEOMETRY_MIN_ABSOLUTE_TOLERANCE, R * 1e-8);
    const hasCoincidentVertices =
      arcAB < CYCLIC_DEGENERACY_EPS ||
      arcBC < CYCLIC_DEGENERACY_EPS ||
      arcCA < CYCLIC_DEGENERACY_EPS ||
      L_AB <= chordTol ||
      L_BC <= chordTol ||
      L_CA <= chordTol;

    if (hasCoincidentVertices) {
      return {
        engineName: 'classical',
        engineDisplayName: 'CLASSICAL (Trigonometric)',
        arcs: { AB: arcAB, BC: arcBC, CA: arcCA },
        angles: { A: 0, B: 0, C: 0 },
        chords: { AB: L_AB, BC: L_BC, CA: L_CA },
        perimeter,
        area: 0,
        classification: 'degenerate',
        classificationName: 'Вырожденный',
        centerPositionDesc: 'Вырожденная конфигурация: совпадающие вершины (углы не определены)',
        isDegenerate: true,
        anglesValid: false,
        degeneracyReason: 'Совпадающие вершины треугольника (нулевая длина стороны)',
        ops: { addSub, mulDiv, sqrt, trig, total: addSub + mulDiv + sqrt + trig },
        computationSteps: [
          '1. Координаты вершин: (x, y) = (R·cos θ, R·sin θ)',
          '2. Обнаружено совпадение вершин (длина хорды ≤ допуска)',
          '3. Конфигурация классифицирована как вырожденная; теорема косинусов не применяется (исключено деление 0/0)',
        ],
      };
    }

    // Scale-normalized Law of Cosines for angles (prevents overflow/underflow and 0/0 division)
    addSub += 6;
    mulDiv += 9;
    trig += 3;

    function safeAcos(cosVal: number): number {
      if (!Number.isFinite(cosVal)) return 0;
      const clamped = Math.max(-1, Math.min(1, cosVal));
      return Math.acos(clamped) * (180 / Math.PI);
    }

    const scaleMax = Math.max(L_AB, L_BC, L_CA);
    const a = L_BC / scaleMax;
    const b = L_CA / scaleMax;
    const c = L_AB / scaleMax;

    const angleA = safeAcos((b * b + c * c - a * a) / (2 * b * c));
    const angleB = safeAcos((c * c + a * a - b * b) / (2 * c * a));
    const angleC = Math.max(0, 180 - angleA - angleB);
    addSub += 2;

    // Scale-normalized Heron's formula for area
    addSub += 5;
    mulDiv += 4;
    sqrt += 1;

    const sNorm = (a + b + c) / 2;
    const areaNorm = Math.sqrt(Math.max(0, sNorm * (sNorm - a) * (sNorm - b) * (sNorm - c)));
    const rawArea = areaNorm * scaleMax * scaleMax;
    const area = Number.isFinite(rawArea) ? rawArea : 0;

    // Classical classification: based on angles (evaluated from acos)
    let classification: TriangleClass = 'acute';
    let classificationName = 'Остроугольный';
    let centerPositionDesc = 'Центр O находится внутри треугольника (все углы < 90°)';
    let isRightAngleVertex: VertexId | undefined = undefined;
    let diameterSide: string | undefined = undefined;

    const maxAngle = Math.max(angleA, angleB, angleC);
    if (Math.abs(maxAngle - 90) < 1.5) {
      classification = 'right';
      classificationName = 'Прямоугольный';
      centerPositionDesc = 'Центр O лежит на гипотенузе (диаметре окружности)';
      if (Math.abs(angleA - 90) < 1.5) {
        isRightAngleVertex = 'A';
        diameterSide = 'BC';
      } else if (Math.abs(angleB - 90) < 1.5) {
        isRightAngleVertex = 'B';
        diameterSide = 'CA';
      } else {
        isRightAngleVertex = 'C';
        diameterSide = 'AB';
      }
    } else if (maxAngle > 90) {
      classification = 'obtuse';
      classificationName = 'Тупоугольный';
      centerPositionDesc = 'Центр O находится вне треугольника (наибольший угол > 90°)';
    }

    const total = addSub + mulDiv + sqrt + trig;

    return {
      engineName: 'classical',
      engineDisplayName: 'CLASSICAL (Trigonometric)',
      arcs: {
        AB: arcAB,
        BC: arcBC,
        CA: arcCA,
      },
      angles: {
        A: angleA,
        B: angleB,
        C: angleC,
      },
      chords: {
        AB: L_AB,
        BC: L_BC,
        CA: L_CA,
      },
      perimeter,
      area,
      classification,
      classificationName,
      centerPositionDesc,
      isDegenerate: false,
      anglesValid: true,
      isRightAngleVertex,
      diameterSide,
      ops: {
        addSub,
        mulDiv,
        sqrt,
        trig,
        total,
      },
      computationSteps: [
        '1. Координаты вершин: (x, y) = (R·cos θ, R·sin θ)',
        '2. Длины хорд через Евклидово расстояние: d = √((Δx)² + (Δy)²)',
        '3. Углы по масштабно-нормированной теореме косинусов: cos(∠A) = (b² + c² - a²) / (2bc) → acos',
        '4. Площадь по масштабно-нормированной формуле Герона: S = √(s(s-a)(s-b)(s-c))',
        '5. Классификация по максимальному вычисленному углу',
      ],
    };
  }
}
