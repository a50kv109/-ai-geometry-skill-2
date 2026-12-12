// src/engines/research/standSessionController.ts
// Centralized pure controller for Plane 1 / Plane 2 state synchronization,
// per-plane Undo history, per-plane temporal baseline, and non-blocking notices.

import {
  FullGeometryState,
  GeometryCommand,
  createDefaultGeometryState,
  dispatchGeometryCommand,
} from '../constructionCore';
import {
  GeometryHistory,
  createInitialHistory,
  pushHistoryState,
  popHistoryState,
  canUndo as canUndoHistory,
} from '../geometryHistory';
import { createGeometrySnapshot } from '../temporalObserver';
import { GeometrySnapshot } from '../../types';
import { TriangleResearchSession, PlaneId } from './types';
import { clonePlane1ToPlane2 } from './planeClone';
import { importPgsToPlane2 } from './pgsPlane2Adapter';
import {
  getActiveGeometryState,
  replaceActivePlaneState,
  dispatchSessionCommand,
  setActivePlane,
  setPlane2Lifecycle,
  resetPlane2,
  setOverlayEnabled,
  setOverlayMix,
} from './sessionDispatcher';

export interface StandNotice {
  type: 'error' | 'warning' | 'info';
  message: string;
}

export interface StandSessionState {
  researchSession: TriangleResearchSession;
  plane1History: GeometryHistory;
  plane2History: GeometryHistory | null;
  plane1Baseline: GeometrySnapshot;
  plane2Baseline: GeometrySnapshot | null;
  notice: StandNotice | null;
}

const PLANE_2_FIXED_WARNING =
  'Plane 2 зафиксирована в режиме FIXED (только чтение). Разблокируйте режим на панели или в паспорте Plane 2 для внесения изменений.';

function pointsUDiffer(
  a: { A: number; B: number; C: number },
  b: { A: number; B: number; C: number }
): boolean {
  return a.A !== b.A || a.B !== b.B || a.C !== b.C;
}

export function isStandActivePlaneReadOnly(state: StandSessionState): boolean {
  return (
    state.researchSession.activePlane === 'PLANE_2' &&
    state.researchSession.plane2Lifecycle === 'FIXED'
  );
}

export function getStandActiveGeometryState(state: StandSessionState): FullGeometryState {
  return getActiveGeometryState(state.researchSession);
}

export function getStandActiveHistory(state: StandSessionState): GeometryHistory {
  if (state.researchSession.activePlane === 'PLANE_2' && state.plane2History) {
    return state.plane2History;
  }
  return state.plane1History;
}

export function getStandActiveBaseline(state: StandSessionState): GeometrySnapshot {
  if (state.researchSession.activePlane === 'PLANE_2' && state.plane2Baseline) {
    return state.plane2Baseline;
  }
  return state.plane1Baseline;
}

export function canUndoStandActivePlane(state: StandSessionState): boolean {
  if (isStandActivePlaneReadOnly(state)) {
    return false;
  }
  return canUndoHistory(getStandActiveHistory(state));
}

export function createInitialStandSessionState(
  initialPointsU: { A: number; B: number; C: number },
  R: number,
  scale: number
): StandSessionState {
  const plane1 = createDefaultGeometryState(initialPointsU, R);
  return {
    researchSession: {
      plane1,
      plane2: null,
      activePlane: 'PLANE_1',
      plane2Lifecycle: 'BUILDING',
      overlay: { enabled: false, mix: 0.5 },
    },
    plane1History: createInitialHistory(plane1),
    plane2History: null,
    plane1Baseline: createGeometrySnapshot({ pointsU: plane1.pointsU, R: plane1.R, scale }),
    plane2Baseline: null,
    notice: null,
  };
}

export function dismissStandNotice(state: StandSessionState): StandSessionState {
  if (!state.notice) return state;
  return {
    ...state,
    notice: null,
  };
}

export function selectStandActivePlane(
  state: StandSessionState,
  planeId: PlaneId
): StandSessionState {
  if (planeId === 'PLANE_2' && !state.researchSession.plane2) {
    return {
      ...state,
      notice: {
        type: 'warning',
        message: 'Plane 2 ещё не инициализирована. Сначала клонируйте Plane 1 или импортируйте PGS Passport.',
      },
    };
  }
  return {
    ...state,
    researchSession: setActivePlane(state.researchSession, planeId),
    notice: null,
  };
}

export function cloneStandPlane1ToPlane2(
  state: StandSessionState,
  scale: number
): StandSessionState {
  const nextSession = clonePlane1ToPlane2(state.researchSession);
  const p2Geo = nextSession.plane2!.geometryState;
  return {
    ...state,
    researchSession: nextSession,
    plane2History: createInitialHistory(p2Geo),
    plane2Baseline: createGeometrySnapshot({ pointsU: p2Geo.pointsU, R: p2Geo.R, scale }),
    notice: null,
  };
}

export function importStandPgsToPlane2(
  state: StandSessionState,
  jsonStr: string,
  scale: number
): StandSessionState {
  const res = importPgsToPlane2(state.researchSession, jsonStr);
  if (!res.success || !res.session.plane2) {
    return {
      ...state,
      notice: {
        type: 'error',
        message: res.error || 'Ошибка импорта PGS Passport на Plane 2',
      },
    };
  }

  const p2Geo = res.session.plane2.geometryState;
  return {
    ...state,
    researchSession: res.session,
    plane2History: createInitialHistory(p2Geo),
    plane2Baseline: createGeometrySnapshot({ pointsU: p2Geo.pointsU, R: p2Geo.R, scale }),
    notice: {
      type: 'info',
      message: 'PGS Passport успешно импортирован на Plane 2.',
    },
  };
}

export function toggleStandPlane2Lifecycle(state: StandSessionState): StandSessionState {
  const nextLifecycle =
    state.researchSession.plane2Lifecycle === 'BUILDING' ? 'FIXED' : 'BUILDING';
  return {
    ...state,
    researchSession: setPlane2Lifecycle(state.researchSession, nextLifecycle),
    notice: null,
  };
}

export function resetStandPlane2(state: StandSessionState): StandSessionState {
  return {
    ...state,
    researchSession: resetPlane2(state.researchSession),
    plane2History: null,
    plane2Baseline: null,
    notice: null,
  };
}

export function toggleStandOverlay(state: StandSessionState): StandSessionState {
  return {
    ...state,
    researchSession: setOverlayEnabled(
      state.researchSession,
      !state.researchSession.overlay.enabled
    ),
  };
}

export function changeStandOverlayMix(
  state: StandSessionState,
  mix: number
): StandSessionState {
  return {
    ...state,
    researchSession: setOverlayMix(state.researchSession, mix),
  };
}

function withActivePlaneUpdate(
  state: StandSessionState,
  nextSession: TriangleResearchSession,
  prevGeoState: FullGeometryState,
  nextGeoState: FullGeometryState,
  scale: number,
  options: {
    recordHistory?: boolean;
    resetBaseline?: boolean;
    clearNotice?: boolean;
  } = {}
): StandSessionState {
  const { recordHistory = true, resetBaseline = true, clearNotice = true } = options;
  const activePlane = nextSession.activePlane;
  const changed = nextGeoState !== prevGeoState;
  const uChanged = pointsUDiffer(prevGeoState.pointsU, nextGeoState.pointsU);
  const geometryChanged = uChanged || prevGeoState.R !== nextGeoState.R;

  if (activePlane === 'PLANE_1') {
    const nextHistory =
      recordHistory && changed
        ? pushHistoryState(state.plane1History, nextGeoState)
        : state.plane1History;
    const nextBaseline =
      resetBaseline && geometryChanged
        ? createGeometrySnapshot({ pointsU: nextGeoState.pointsU, R: nextGeoState.R, scale })
        : state.plane1Baseline;
    return {
      ...state,
      researchSession: nextSession,
      plane1History: nextHistory,
      plane1Baseline: nextBaseline,
      notice: clearNotice ? null : state.notice,
    };
  }

  const baseP2History = state.plane2History ?? createInitialHistory(prevGeoState);
  const nextHistory =
    recordHistory && changed
      ? pushHistoryState(baseP2History, nextGeoState)
      : baseP2History;
  const nextBaseline =
    resetBaseline && geometryChanged
      ? createGeometrySnapshot({ pointsU: nextGeoState.pointsU, R: nextGeoState.R, scale })
      : state.plane2Baseline ??
        createGeometrySnapshot({ pointsU: nextGeoState.pointsU, R: nextGeoState.R, scale });

  return {
    ...state,
    researchSession: nextSession,
    plane2History: nextHistory,
    plane2Baseline: nextBaseline,
    notice: clearNotice ? null : state.notice,
  };
}

export function dispatchStandCommand(
  state: StandSessionState,
  cmd: GeometryCommand,
  scale: number
): StandSessionState {
  if (isStandActivePlaneReadOnly(state)) {
    return {
      ...state,
      notice: { type: 'warning', message: PLANE_2_FIXED_WARNING },
    };
  }

  const prevGeoState = getStandActiveGeometryState(state);
  const res = dispatchSessionCommand(state.researchSession, cmd);
  if (!res.success) {
    return {
      ...state,
      notice: { type: 'warning', message: res.error || 'Операция отклонена' },
    };
  }

  const nextGeoState = getActiveGeometryState(res.session);
  const recordHistory = cmd.type !== 'MOVE_POINT';
  const resetBaseline = cmd.type !== 'MOVE_POINT';

  return withActivePlaneUpdate(state, res.session, prevGeoState, nextGeoState, scale, {
    recordHistory,
    resetBaseline,
  });
}

export function syncStandPointsU(
  state: StandSessionState,
  nextPointsU: { A: number; B: number; C: number },
  scale: number,
  options: { recordHistory?: boolean; resetBaseline?: boolean } = {}
): StandSessionState {
  if (isStandActivePlaneReadOnly(state)) {
    return {
      ...state,
      notice: { type: 'warning', message: PLANE_2_FIXED_WARNING },
    };
  }

  const prevGeoState = getStandActiveGeometryState(state);
  const res = dispatchSessionCommand(state.researchSession, {
    type: 'SYNC_BASE_POINTS',
    pointsU: nextPointsU,
    R: prevGeoState.R,
  });

  if (!res.success) {
    return {
      ...state,
      notice: { type: 'warning', message: res.error || 'Операция отклонена' },
    };
  }

  const nextGeoState = getActiveGeometryState(res.session);
  return withActivePlaneUpdate(state, res.session, prevGeoState, nextGeoState, scale, {
    recordHistory: options.recordHistory ?? false,
    resetBaseline: options.resetBaseline ?? false,
  });
}

export function commitStandDrag(
  state: StandSessionState,
  prevGeoState: FullGeometryState,
  hadAuxChanges: boolean
): StandSessionState {
  if (isStandActivePlaneReadOnly(state)) {
    return state;
  }

  const currentGeoState = getStandActiveGeometryState(state);
  const geoChanged =
    hadAuxChanges ||
    currentGeoState !== prevGeoState ||
    currentGeoState.R !== prevGeoState.R ||
    pointsUDiffer(currentGeoState.pointsU, prevGeoState.pointsU);

  if (!geoChanged) {
    return state;
  }

  if (state.researchSession.activePlane === 'PLANE_1') {
    return {
      ...state,
      plane1History: pushHistoryState(state.plane1History, currentGeoState),
    };
  }

  const baseP2History = state.plane2History ?? createInitialHistory(prevGeoState);
  return {
    ...state,
    plane2History: pushHistoryState(baseP2History, currentGeoState),
  };
}

export function applyStandExternalState(
  state: StandSessionState,
  nextState: FullGeometryState,
  scale: number,
  options: { recordHistory?: boolean; resetBaseline?: boolean } = {}
): StandSessionState {
  if (isStandActivePlaneReadOnly(state)) {
    return {
      ...state,
      notice: { type: 'warning', message: PLANE_2_FIXED_WARNING },
    };
  }

  const prevGeoState = getStandActiveGeometryState(state);
  const res = replaceActivePlaneState(state.researchSession, nextState);
  if (!res.success) {
    return {
      ...state,
      notice: { type: 'warning', message: res.error || 'Операция отклонена' },
    };
  }

  return withActivePlaneUpdate(state, res.session, prevGeoState, nextState, scale, {
    recordHistory: options.recordHistory ?? true,
    resetBaseline: options.resetBaseline ?? true,
  });
}

export function applyStandPreset(
  state: StandSessionState,
  presetPointsU: { A: number; B: number; C: number },
  scale: number
): StandSessionState {
  if (isStandActivePlaneReadOnly(state)) {
    return {
      ...state,
      notice: { type: 'warning', message: PLANE_2_FIXED_WARNING },
    };
  }

  const prevGeoState = getStandActiveGeometryState(state);
  const nextGeoState = dispatchGeometryCommand(prevGeoState, {
    type: 'SYNC_BASE_POINTS',
    pointsU: presetPointsU,
    R: prevGeoState.R,
  });
  const res = replaceActivePlaneState(state.researchSession, nextGeoState);
  if (!res.success) {
    return {
      ...state,
      notice: { type: 'warning', message: res.error || 'Операция отклонена' },
    };
  }

  return withActivePlaneUpdate(state, res.session, prevGeoState, nextGeoState, scale, {
    recordHistory: true,
    resetBaseline: true,
  });
}

export function undoStandActivePlane(
  state: StandSessionState,
  scale: number
): { nextState: StandSessionState; restoredState: FullGeometryState | null } {
  if (isStandActivePlaneReadOnly(state)) {
    return {
      nextState: {
        ...state,
        notice: { type: 'warning', message: PLANE_2_FIXED_WARNING },
      },
      restoredState: null,
    };
  }

  const activePlane = state.researchSession.activePlane;
  const activeHistory = getStandActiveHistory(state);
  const popped = popHistoryState(activeHistory);
  if (!popped) {
    return { nextState: state, restoredState: null };
  }

  const restored = popped.restoredState;
  const res = replaceActivePlaneState(state.researchSession, restored);
  if (!res.success) {
    return { nextState: state, restoredState: null };
  }

  const baseline = createGeometrySnapshot({
    pointsU: restored.pointsU,
    R: restored.R,
    scale,
  });

  if (activePlane === 'PLANE_1') {
    return {
      nextState: {
        ...state,
        researchSession: res.session,
        plane1History: popped.newHistory,
        plane1Baseline: baseline,
        notice: null,
      },
      restoredState: restored,
    };
  }

  return {
    nextState: {
      ...state,
      researchSession: res.session,
      plane2History: popped.newHistory,
      plane2Baseline: baseline,
      notice: null,
    },
    restoredState: restored,
  };
}

export function resetStandActiveBaseline(
  state: StandSessionState,
  snapshot: GeometrySnapshot
): StandSessionState {
  if (state.researchSession.activePlane === 'PLANE_2') {
    return {
      ...state,
      plane2Baseline: snapshot,
    };
  }
  return {
    ...state,
    plane1Baseline: snapshot,
  };
}

export function loadProjectIntoStand(
  state: StandSessionState,
  nextState: FullGeometryState,
  scale: number
): StandSessionState {
  return {
    ...state,
    researchSession: {
      ...state.researchSession,
      plane1: nextState,
      activePlane: 'PLANE_1',
    },
    plane1History: createInitialHistory(nextState),
    plane1Baseline: createGeometrySnapshot({
      pointsU: nextState.pointsU,
      R: nextState.R,
      scale,
    }),
    notice: null,
  };
}
