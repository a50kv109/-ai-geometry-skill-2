// src/contracts/tests/testPublicContracts.ts
// Public Contracts & Pre-Migration Isolation Verification Suite:
// 1. Subpath resolution via `ai-geometry-skill/contracts`
// 2. Contract SemVer versioning & compatibility checks
// 3. Functional smoke tests through `ai-geometry-skill/contracts` (SSOT, PGS-2D, GCM-01, PlaneClone, ResearchPort)
// 4. Static import graph checks:
//    - 0 circular dependencies inside src/contracts/ or between src/contracts/ and Skill/Stand
//    - 0 imports from src/kernel/ or src/engines/giem/ reachable from src/contracts/ or src/main.tsx (Stand)
//    - 0 React / DOM / Vite / Node fs imports reachable from src/contracts/
//    - 0 React / DOM / Vite imports reachable from Skill entrypoints
//    - Decoupling invariants in src/types.ts and vite.config.ts

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as Contracts from 'ai-geometry-skill/contracts';
import {
  BrowserResearchFindingPort,
  evaluateUiAcpSignal,
} from '../../components/research/researchFindingBrowserAdapter';

const ROOT = process.cwd();

function normalizePosix(p: string): string {
  return p.split(path.sep).join('/');
}

function resolveRelativeImport(fromFileAbs: string, spec: string): string | null {
  if (spec === 'ai-geometry-skill/contracts') {
    return path.resolve(ROOT, 'src/contracts/index.ts');
  }
  if (spec.startsWith('@/')) {
    const base = path.resolve(ROOT, spec.slice(2));
    return resolveCandidateFile(base);
  }
  if (!spec.startsWith('.')) {
    return null;
  }
  const base = path.resolve(path.dirname(fromFileAbs), spec);
  return resolveCandidateFile(base);
}

function resolveCandidateFile(base: string): string | null {
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      return path.resolve(c);
    }
  }
  return null;
}

function extractModuleSpecifiers(fileAbs: string): string[] {
  const src = fs.readFileSync(fileAbs, 'utf-8');
  const specs: string[] = [];
  const staticRe = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicRe = /(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = staticRe.exec(src)) !== null) {
    specs.push(m[1]);
  }
  while ((m = dynamicRe.exec(src)) !== null) {
    specs.push(m[1]);
  }
  return specs;
}

function collectReachableGraph(entrypointsAbs: string[]): {
  files: Set<string>;
  externalPackages: Map<string, Set<string>>;
  edges: Map<string, string[]>;
} {
  const files = new Set<string>();
  const externalPackages = new Map<string, Set<string>>();
  const edges = new Map<string, string[]>();
  const queue = [...entrypointsAbs.map((p) => path.resolve(p))];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (files.has(current)) continue;
    files.add(current);

    const nextEdges: string[] = [];
    for (const spec of extractModuleSpecifiers(current)) {
      const resolved = resolveRelativeImport(current, spec);
      if (resolved) {
        nextEdges.push(resolved);
        if (!files.has(resolved)) {
          queue.push(resolved);
        }
      } else {
        const pkgSet = externalPackages.get(spec) ?? new Set<string>();
        pkgSet.add(normalizePosix(path.relative(ROOT, current)));
        externalPackages.set(spec, pkgSet);
      }
    }
    edges.set(current, nextEdges);
  }

  return { files, externalPackages, edges };
}

function findCyclesFrom(startFileAbs: string, edges: Map<string, string[]>): string[][] {
  const cycles: string[][] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];

  function dfs(node: string) {
    visiting.add(node);
    stack.push(node);

    for (const next of edges.get(node) ?? []) {
      if (visiting.has(next)) {
        const idx = stack.indexOf(next);
        if (idx >= 0) {
          cycles.push(
            stack.slice(idx).concat(next).map((p) => normalizePosix(path.relative(ROOT, p)))
          );
        }
      } else if (!visited.has(next)) {
        dfs(next);
      }
    }

    stack.pop();
    visiting.delete(node);
    visited.add(node);
  }

  dfs(path.resolve(startFileAbs));
  return cycles;
}

console.log('======================================================================');
console.log('RUNNING PUBLIC CONTRACTS & PRE-MIGRATION ISOLATION TESTS');
console.log('======================================================================');

// ----------------------------------------------------------------------------
// 1. Subpath Export & Contract Versioning Checks
// ----------------------------------------------------------------------------
{
  assert.equal(Contracts.CONTRACTS_PACKAGE_NAME, 'ai-geometry-skill/contracts', 'C1.1 package subpath name');
  assert.equal(Contracts.CONTRACTS_VERSION, '1.0.0', 'C1.2 contract version 1.0.0');
  assert.equal(Contracts.CONTRACTS_MAJOR, 1, 'C1.3 major version 1');
  assert.equal(Contracts.STAND_SUPPORTED_CONTRACTS_RANGE, '^1.0.0', 'C1.4 stand supported range');

  const okExact = Contracts.isContractVersionCompatible('1.0.0', '1.0.0');
  assert.equal(okExact.compatible, true, 'C1.5 exact match passes');

  const okCaret = Contracts.isContractVersionCompatible('1.3.2', Contracts.STAND_SUPPORTED_CONTRACTS_RANGE);
  assert.equal(okCaret.compatible, true, 'C1.6 caret minor bump 1.3.2 satisfies ^1.0.0');

  const badMajor = Contracts.isContractVersionCompatible('2.0.0', Contracts.STAND_SUPPORTED_CONTRACTS_RANGE);
  assert.equal(badMajor.compatible, false, 'C1.7 breaking major 2.0.0 rejected by ^1.0.0');

  const badPre = Contracts.isContractVersionCompatible('0.9.0', '^1.0.0');
  assert.equal(badPre.compatible, false, 'C1.8 pre-1.0 version rejected by ^1.0.0');

  const badTilde = Contracts.isContractVersionCompatible('1.1.0', '~1.0.0');
  assert.equal(badTilde.compatible, false, 'C1.9 minor bump rejected by ~1.0.0');

  console.log('✓ Test 1 PASS: ai-geometry-skill/contracts subpath & SemVer checks');
}

// ----------------------------------------------------------------------------
// 2. End-to-End Contract Functional Compatibility
// ----------------------------------------------------------------------------
{
  let state = Contracts.createDefaultGeometryState({ A: 0, B: 0.25, C: 0.5 }, 100);
  state = Contracts.dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { x: 25, y: 35, name: 'P_CONTRACT' },
  });
  assert.ok(Object.keys(state.points).length >= 5, 'C2.1 SSOT geometry command executes via contracts');

  const passport = Contracts.projectStateToPgsPassport(state, { standId: 'contracts-smoke' });
  const verified = Contracts.verifyPgsPassportAsReceiver(passport);
  assert.equal(verified.verified, true, 'C2.2 PGS-2D projection & receiver verification succeed');

  const imported = Contracts.importPgsPassport(passport);
  assert.equal(imported.success, true, 'C2.3 PGS-2D import succeeds');

  const configView = Contracts.buildConfigurationView(state, { scale: 1 });
  assert.ok(configView.records.length > 0, 'C2.4 GCM-01 buildConfigurationView works via contracts');

  const clonedSession = Contracts.clonePlane1ToPlane2({
    plane1: state,
    plane2: null,
    activePlane: 'PLANE_1',
    plane2Lifecycle: 'BUILDING',
    overlay: { enabled: false, mix: 0.5 },
  });
  assert.ok(clonedSession.plane2, 'C2.5 Plane 1 -> Plane 2 clone works via contracts');
  assert.notEqual(clonedSession.plane2!.geometryState, state, 'C2.6 Plane 2 clone is isolated');

  // SharedResearchFindingPort via Stand Browser adapter (0 fs, 0 kernel)
  const port = new BrowserResearchFindingPort('test_contracts_isolation_key');
  port.clear();
  port.saveFinding({
    findingId: 'F-VERIFIED',
    schemaVersion: '1.0.0',
    findingType: 'ANOMALY',
    status: 'VERIFIED',
    patternId: 'PAT-1',
    fingerprintSnapshot: '{}',
    fingerprintVersion: 'V1',
    noveltyScore: 0.8,
    impact: 'HIGH',
    maxWearRecorded: 0.1,
    recurrenceCount: 2,
    firstObservedAt: '2026-12-12T00:00:00Z',
    lastObservedAt: '2026-12-12T00:00:01Z',
    sourceExperiments: ['exp1'],
    involvedLayers: ['L1'],
  });
  port.saveFinding({
    findingId: 'F-ARCHIVED',
    schemaVersion: '1.0.0',
    findingType: 'ANOMALY',
    status: 'ARCHIVED',
    patternId: 'PAT-2',
    fingerprintSnapshot: '{}',
    fingerprintVersion: 'V1',
    noveltyScore: 1.0,
    impact: 'HIGH',
    maxWearRecorded: 0.9,
    recurrenceCount: 10,
    firstObservedAt: '2026-12-12T00:00:00Z',
    lastObservedAt: '2026-12-12T00:00:02Z',
    sourceExperiments: ['exp2'],
    involvedLayers: ['L2'],
  });
  const top = port.getTopAttention(5);
  assert.equal(top.length, 1, 'C2.7 BrowserResearchFindingPort excludes ARCHIVED findings');
  assert.equal(top[0].findingId, 'F-VERIFIED', 'C2.8 BrowserResearchFindingPort returns VERIFIED finding');
  assert.equal(
    evaluateUiAcpSignal({ novelty: 0.5, impact: 'LOW', researchWear: 0.9, stability: 0.5 }),
    'DEGRADE_TRUST',
    'C2.9 Stand UI ACP evaluator produces deterministic signal without kernel'
  );
  assert.equal(Contracts.ACP_CONTRACT_STATUS, 'NOT_CONNECTED', 'C2.10 ACP contract status constant');

  console.log('✓ Test 2 PASS: Functional compatibility through ai-geometry-skill/contracts');
}

// ----------------------------------------------------------------------------
// 3. Static Import Graph, Decoupling & Isolation Audit
// ----------------------------------------------------------------------------
{
  const contractsEntry = path.resolve(ROOT, 'src/contracts/index.ts');
  const contractsGraph = collectReachableGraph([contractsEntry]);
  const contractsRel = Array.from(contractsGraph.files).map((f) =>
    normalizePosix(path.relative(ROOT, f))
  );

  // Contracts must never touch kernel, GIEM, UI components, or viewport
  const forbiddenInContracts = contractsRel.filter(
    (rel) =>
      rel.startsWith('src/kernel/') ||
      rel.startsWith('src/engines/giem/') ||
      rel.startsWith('src/components/') ||
      rel.startsWith('src/engines/viewport/') ||
      rel.startsWith('src/headless/') ||
      rel.startsWith('src/environment/') ||
      rel === 'src/App.tsx' ||
      rel === 'src/main.tsx'
  );
  assert.deepEqual(
    forbiddenInContracts,
    [],
    `C3.1 src/contracts must not reach kernel/giem/stand/headless files: ${forbiddenInContracts.join(', ')}`
  );

  const contractsExternals = Array.from(contractsGraph.externalPackages.keys());
  const forbiddenExternalsInContracts = contractsExternals.filter((pkg) =>
    /^(react|react-dom|vite|lucide-react|express|dotenv|motion|@google\/genai|(node:)?fs|path|process)/.test(
      pkg
    )
  );
  assert.deepEqual(
    forbiddenExternalsInContracts,
    [],
    `C3.2 src/contracts must have 0 UI/Vite/Node-fs dependencies: ${forbiddenExternalsInContracts.join(', ')}`
  );

  // Zero cycles involving src/contracts/* files
  const contractCycles = findCyclesFrom(contractsEntry, contractsGraph.edges).filter((cycle) =>
    cycle.some((node) => node.startsWith('src/contracts/'))
  );
  assert.deepEqual(
    contractCycles,
    [],
    `C3.3 Zero circular dependencies involving src/contracts/: ${JSON.stringify(contractCycles)}`
  );

  // Stand entrypoint src/main.tsx reachability: 0 src/kernel/*, 0 src/engines/giem/*, 0 src/headless/*, 0 fs
  const standEntry = path.resolve(ROOT, 'src/main.tsx');
  const standGraph = collectReachableGraph([standEntry]);
  const standRel = Array.from(standGraph.files).map((f) => normalizePosix(path.relative(ROOT, f)));

  const standKernelLeaks = standRel.filter(
    (rel) =>
      rel.startsWith('src/kernel/') ||
      rel.startsWith('src/engines/giem/') ||
      rel.startsWith('src/headless/') ||
      rel.startsWith('src/environment/')
  );
  assert.deepEqual(
    standKernelLeaks,
    [],
    `C3.4 Stand (src/main.tsx) must have 0 kernel/giem/headless/environment leaks: ${standKernelLeaks.join(', ')}`
  );

  const standNodeFs = Array.from(standGraph.externalPackages.keys()).filter((pkg) =>
    /^(node:)?fs(\/promises)?$/.test(pkg)
  );
  assert.deepEqual(
    standNodeFs,
    [],
    `C3.5 Stand (src/main.tsx) must have 0 Node fs imports: ${standNodeFs.join(', ')}`
  );

  // Skill entrypoints reachability: 0 React / DOM / Vite / Stand UI
  const skillEntries = [
    path.resolve(ROOT, 'src/headless/index.ts'),
    path.resolve(ROOT, 'src/environment/GeometryEnvironment.ts'),
    path.resolve(ROOT, 'src/kernel/canonicalPaths.ts'),
    path.resolve(ROOT, 'src/kernel/navigator.ts'),
  ];
  const skillGraph = collectReachableGraph(skillEntries);
  const skillRel = Array.from(skillGraph.files).map((f) => normalizePosix(path.relative(ROOT, f)));
  const skillStandLeaks = skillRel.filter(
    (rel) =>
      rel.startsWith('src/components/') ||
      rel.startsWith('src/engines/viewport/') ||
      rel.startsWith('src/presentation/') ||
      rel === 'src/App.tsx' ||
      rel === 'src/main.tsx'
  );
  assert.deepEqual(
    skillStandLeaks,
    [],
    `C3.6 Skill must not import Stand UI modules: ${skillStandLeaks.join(', ')}`
  );

  const skillUiPackages = Array.from(skillGraph.externalPackages.keys()).filter((pkg) =>
    /^(react|react-dom|vite|lucide-react|tailwindcss|@tailwindcss\/vite|@vitejs\/plugin-react)/.test(pkg)
  );
  assert.deepEqual(
    skillUiPackages,
    [],
    `C3.7 Skill must have 0 React/DOM/Vite dependencies: ${skillUiPackages.join(', ')}`
  );

  // Verify vite.config.ts alias hack removal and src/types.ts kernel re-export removal
  const viteConfigSrc = fs.readFileSync(path.resolve(ROOT, 'vite.config.ts'), 'utf-8');
  assert.equal(
    viteConfigSrc.includes('researchFindingPersistence'),
    false,
    'C3.8 vite.config.ts regex researchFindingPersistence alias removed'
  );

  const typesSrc = fs.readFileSync(path.resolve(ROOT, 'src/types.ts'), 'utf-8');
  assert.equal(
    typesSrc.includes('./kernel/types'),
    false,
    'C3.9 src/types.ts no longer re-exports from ./kernel/types'
  );

  console.log(
    `✓ Test 3 PASS: Graph verified (Contracts=${contractsRel.length} files, Stand=${standRel.length} files, Skill=${skillRel.length} files, 0 leaks)`
  );
}

console.log('======================================================================');
console.log('ALL PUBLIC CONTRACTS & ISOLATION TESTS PASSED');
console.log('======================================================================');
