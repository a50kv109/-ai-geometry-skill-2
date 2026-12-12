import { EngineResult, TriangleClass, VertexId } from '../types';
import { computeGeometryBase } from './geometryState';
import { GEOMETRY_MIN_ABSOLUTE_TOLERANCE } from './geometryIntersections';

const CYCLIC_DEGENERACY_EPS = 1e-6;

export class MatrixEngine {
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
        engineName: 'matrix',
        engineDisplayName: 'RELATIONAL / MATRIX (Structural)',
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
          '2. Конфигурация классифицирована как вырожденная',
        ],
      };
    }

    const geo = computeGeometryBase(pointsU, R);

    let addSub = 0;
    let mulDiv = 0;
    let sqrt = 0;
    let trig = 0;

    // Step 1: Cyclic Arc Partitioning from points on circle (u_A, u_B, u_C)
    addSub += 4;

    const arcAB = geo.arcs.AB.fraction;
    const arcBC = geo.arcs.BC.fraction;
    const arcCA = geo.arcs.CA.fraction;

    // Step 4 (metric chords) also computed cleanly before checking degeneracy
    trig += 3;
    mulDiv += 6;
    const L_AB = 2 * R * Math.sin(arcAB * Math.PI);
    const L_BC = 2 * R * Math.sin(arcBC * Math.PI);
    const L_CA = 2 * R * Math.sin(arcCA * Math.PI);

    addSub += 2;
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
        engineName: 'matrix',
        engineDisplayName: 'RELATIONAL / MATRIX (Structural)',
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
        degeneracyReason: 'Совпадающие вершины треугольника (нулевая дуга)',
        ops: { addSub, mulDiv, sqrt, trig, total: addSub + mulDiv + sqrt + trig },
        computationSteps: [
          '1. Циклический порядок точек на окружности: (uA, uB, uC)',
          '2. Обнаружено совпадение вершин (минимальная дуга < 1e-6)',
          '3. Конфигурация классифицирована как вырожденная (без фиктивных углов)',
        ],
      };
    }

    // Step 2: Inscribed Angle Theorem (Relational opposite law)
    mulDiv += 3;
    const angleA = arcBC * 180;
    const angleB = arcCA * 180;
    const angleC = arcAB * 180;

    // Step 3: Pure Algebraic Classification from Arc Partition
    addSub += 2;
    const maxArc = Math.max(arcAB, arcBC, arcCA);

    let classification: TriangleClass = 'acute';
    let classificationName = 'Остроугольный';
    let centerPositionDesc = 'Центр O внутри треугольника (все дуги < 1/2 круга)';
    let isRightAngleVertex: VertexId | undefined = undefined;
    let diameterSide: string | undefined = undefined;

    if (Math.abs(maxArc - 0.5) < 0.008) {
      classification = 'right';
      classificationName = 'Прямоугольный';
      centerPositionDesc = 'Центр O лежит на стороне (дуга = 1/2 круга, теорема Фалеса)';
      if (Math.abs(arcBC - 0.5) < 0.008) {
        isRightAngleVertex = 'A';
        diameterSide = 'BC';
      } else if (Math.abs(arcCA - 0.5) < 0.008) {
        isRightAngleVertex = 'B';
        diameterSide = 'CA';
      } else {
        isRightAngleVertex = 'C';
        diameterSide = 'AB';
      }
    } else if (maxArc > 0.5) {
      classification = 'obtuse';
      classificationName = 'Тупоугольный';
      centerPositionDesc = 'Центр O вне треугольника (одна дуга > 1/2 круга)';
    }

    // Scale-normalized Heron area
    addSub += 4;
    mulDiv += 4;
    sqrt += 1;
    const scaleMax = Math.max(L_AB, L_BC, L_CA);
    const a = L_BC / scaleMax;
    const b = L_CA / scaleMax;
    const c = L_AB / scaleMax;
    const sNorm = (a + b + c) / 2;
    const areaNorm = Math.sqrt(Math.max(0, sNorm * (sNorm - a) * (sNorm - b) * (sNorm - c)));
    const rawArea = areaNorm * scaleMax * scaleMax;
    const area = Number.isFinite(rawArea) ? rawArea : 0;

    const total = addSub + mulDiv + sqrt + trig;

    return {
      engineName: 'matrix',
      engineDisplayName: 'RELATIONAL / MATRIX (Structural)',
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
        '1. Циклический порядок точек на окружности: (uA, uB, uC)',
        '2. Разбиение на 3 дуги: d(AB) + d(BC) + d(CA) = 1.0 круга',
        '3. Отношения противоположностей: ∠A = d(BC)·180°, ∠B = d(CA)·180°, ∠C = d(AB)·180°',
        '4. Чистая алгебраическая классификация: d_max ⋛ 0.5 (без тригонометрии)',
        '5. Метрический переход к хордам: L = 2R·sin(d·π) [требует функции хорды]',
      ],
    };
  }
}
