import { GeometrySnapshot, EngineResult } from '../types.js';

export interface InvariantCheckResult {
  readonly name: string;
  readonly passed: boolean;
  readonly actual: string;
  readonly expected: string;
  readonly details?: string;
}

/**
 * Validates canonical geometric invariants (SOL Constraints).
 */
export function checkGeometryInvariants(
  snapshot: GeometrySnapshot,
  engineResult?: EngineResult
): InvariantCheckResult[] {
  const results: InvariantCheckResult[] = [];
  const eps = 1e-4;

  // 1. Three distinct vertices (cyclic distance handles u=0 vs u=1 wraparound)
  const uA = snapshot.source.pointsU.A;
  const uB = snapshot.source.pointsU.B;
  const uC = snapshot.source.pointsU.C;
  const cyclicDist = (a: number, b: number) => {
    const na = ((a % 1) + 1) % 1;
    const nb = ((b % 1) + 1) % 1;
    const diff = Math.abs(na - nb);
    return Math.min(diff, 1 - diff);
  };
  const finiteCoords =
    Number.isFinite(uA) &&
    Number.isFinite(uB) &&
    Number.isFinite(uC) &&
    Number.isFinite(snapshot.source.R) &&
    snapshot.source.R > 0;
  const dAB = finiteCoords ? cyclicDist(uA, uB) : 0;
  const dBC = finiteCoords ? cyclicDist(uB, uC) : 0;
  const dCA = finiteCoords ? cyclicDist(uC, uA) : 0;
  const distinct = finiteCoords && dAB > eps && dBC > eps && dCA > eps;
  results.push({
    name: 'Вершины не совпадают (distinct vertices)',
    passed: distinct,
    actual: !finiteCoords ? 'невалидные данные' : distinct ? '3 различные точки' : 'слияние точек',
    expected: '3 различные точки',
  });

  // 2. Arc fractions sum to 1.0
  const arcSum = snapshot.arcs.AB + snapshot.arcs.BC + snapshot.arcs.CA;
  const arcSumPassed = Number.isFinite(arcSum) && Math.abs(arcSum - 1.0) < eps;
  results.push({
    name: 'Сумма долей дуг равна 1.0 (полный круг)',
    passed: arcSumPassed,
    actual: Number.isFinite(arcSum) ? arcSum.toFixed(4) : 'invalid',
    expected: '1.0000',
  });

  // 3. Central angles sum to 360°
  const centralSum = (snapshot.arcs.AB + snapshot.arcs.BC + snapshot.arcs.CA) * 360;
  const centralSumPassed = Number.isFinite(centralSum) && Math.abs(centralSum - 360) < 0.1;
  results.push({
    name: 'Сумма центральных углов равна 360°',
    passed: centralSumPassed,
    actual: Number.isFinite(centralSum) ? `${centralSum.toFixed(1)}°` : 'invalid',
    expected: '360.0°',
  });

  // 4. Inscribed angles sum to 180° (only valid for non-degenerate triangles)
  const anglesValid = snapshot.anglesValid !== false && snapshot.classification !== 'degenerate';
  const angleSum = snapshot.angles.A + snapshot.angles.B + snapshot.angles.C;
  const angleSumPassed = anglesValid && Number.isFinite(angleSum) && Math.abs(angleSum - 180) < 0.2;
  results.push({
    name: 'Сумма вписанных углов треугольника равна 180°',
    passed: angleSumPassed,
    actual: !anglesValid ? 'вырожд. (не определены)' : `${angleSum.toFixed(1)}°`,
    expected: '180.0°',
  });

  // 5. Area >= 0
  const areaPassed = Number.isFinite(snapshot.area) && snapshot.area >= 0;
  results.push({
    name: 'Площадь неотрицательна',
    passed: areaPassed,
    actual: Number.isFinite(snapshot.area) ? snapshot.area.toFixed(1) : 'invalid',
    expected: '>= 0',
  });

  // 6. Perimeter >= 0
  const perimeterPassed = Number.isFinite(snapshot.perimeter) && snapshot.perimeter > 0;
  results.push({
    name: 'Периметр положителен',
    passed: perimeterPassed,
    actual: Number.isFinite(snapshot.perimeter) ? snapshot.perimeter.toFixed(1) : 'invalid',
    expected: '> 0',
  });

  // 7. Consistency with active EngineResult (if provided)
  if (engineResult) {
    const bothDegenerate =
      (snapshot.isDegenerate || snapshot.classification === 'degenerate') &&
      (engineResult.isDegenerate || engineResult.classification === 'degenerate');
    const angleMatch =
      bothDegenerate ||
      (anglesValid &&
        engineResult.anglesValid !== false &&
        Math.abs(engineResult.angles.A - snapshot.angles.A) < 0.2 &&
        Math.abs(engineResult.angles.B - snapshot.angles.B) < 0.2 &&
        Math.abs(engineResult.angles.C - snapshot.angles.C) < 0.2);
    results.push({
      name: 'Согласованность с результатами расчётного движка',
      passed: angleMatch,
      actual: angleMatch ? 'Идентичны' : 'Расхождение',
      expected: 'Идентичны',
    });
  }

  return results;
}
