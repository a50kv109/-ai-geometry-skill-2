import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { ActiveHighlight, FrozenSnapshot, ScaleMode } from './types';
import { ClassicalEngine } from './engines/classicalEngine';
import { MatrixEngine } from './engines/matrixEngine';
import {
  computeGeometryBase,
  FullGeometryState,
  createDefaultGeometryState,
  dispatchGeometryCommand,
  GeometryCommand,
  solveTargetAngle,
  solveTriangleConfiguration,
  TriangleAngleInputSpec,
  VertexId,
} from './engines/geometryState';
import {
  createInitialHistory,
  pushHistoryState,
  popHistoryState,
  canUndo,
  GeometryHistory,
} from './engines/geometryHistory';
import { createGeometrySnapshot, computeTransition } from './engines/temporalObserver';
import { CanvasStage } from './components/CanvasStage';
import { RelationMap } from './components/RelationMap';
import { TriangleStateTable } from './components/TriangleStateTable';
import { ArcChordTable } from './components/ArcChordTable';
import { TopologicalClassCard } from './components/TopologicalClassCard';
import { FreezeCard } from './components/FreezeCard';
import { EngineBenchmarkPanel } from './components/EngineBenchmarkPanel';
import { LearningGuide } from './components/LearningGuide';
import { InteractiveTextbook } from './components/InteractiveTextbook';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceSplitter } from './components/layout/WorkspaceSplitter';
import {
  CircleDot,
  Sparkles,
  RefreshCw,
  Activity,
  GraduationCap,
  PencilRuler,
  Microscope,
  Undo2,
  AlertCircle,
} from 'lucide-react';
import { SchoolTool } from './components/school/schoolTypes';
import { SchoolModeWrapper } from './components/school/SchoolModeWrapper';
import { SchoolObjectInventory } from './components/school/SchoolObjectInventory';
import { ResearchObservationPanel } from './components/research/ResearchObservationPanel';
import { GeometryConfigurationPanel } from './components/configuration/GeometryConfigurationPanel';
import { ResearchPlaneBar } from './components/research/ResearchPlaneBar';
import { Plane2WorkspacePanel } from './components/research/Plane2WorkspacePanel';
import { PlaneOverlaySlider } from './components/research/PlaneOverlaySlider';
import {
  TriangleResearchSession,
  PlaneId,
  exportPlane2ToPgs,
  StandSessionState,
  createInitialStandSessionState,
  dismissStandNotice,
  selectStandActivePlane,
  cloneStandPlane1ToPlane2,
  importStandPgsToPlane2,
  toggleStandPlane2Lifecycle,
  resetStandPlane2,
  toggleStandOverlay,
  changeStandOverlayMix,
  dispatchStandCommand,
  syncStandPointsU,
  commitStandDrag,
  applyStandExternalState,
  applyStandPreset,
  undoStandActivePlane,
  loadProjectIntoStand,
  canUndoStandActivePlane,
  getStandActiveGeometryState,
  getStandActiveBaseline,
  resetStandActiveBaseline,
} from './engines/research';
import { AAMGatewayPanel } from './components/aam/AAMGatewayPanel';
import { Table } from 'lucide-react';
import { I18nProvider, useI18n } from './i18n';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ProjectMenu } from './components/project/ProjectMenu';
import { GeometryProjectSettings } from './engines/project';
import { ViewportState, DEFAULT_VIEWPORT_STATE } from './engines/viewport/viewportTransform';
import { CartesianGridState, DEFAULT_CARTESIAN_GRID_STATE } from './engines/viewport/cartesianGrid';
import {
  SemanticLayerVisibilityState,
  DEFAULT_SEMANTIC_LAYER_STATE,
  SemanticLayerGroupKey,
  toggleSemanticLayer,
} from './engines/viewport/semanticLayers';
import { CircularGridState, DEFAULT_CIRCULAR_GRID_STATE } from './engines/viewport/circularGrid';
import {
  SemanticInteractionState,
  SemanticId,
  ViewSource,
  DEFAULT_SEMANTIC_INTERACTION_STATE,
  setHoverEntity,
  selectSemanticEntity,
  clearSelectionAndFocus,
  getEffectiveInspectionId,
  resolveSemanticIdFromHighlight,
  resolveSemanticIdFromGeometryId,
  toActiveHighlight,
  toGeometryEntityId,
  projectSemanticEntity,
} from './engines/viewport/semanticIdentity';
import { EntityInspectorCard } from './components/EntityInspectorCard';

function StandAppContent() {
  const { t } = useI18n();
  const [standMode, setStandMode] = useState<'research' | 'school'>('research');
  const [activeSchoolTool, setActiveSchoolTool] = useState<SchoolTool>('select');
  const DEFAULT_R = 100;
  const [scale, setScale] = useState<number>(1.0);

  const [standState, setStandState] = useState<StandSessionState>(() =>
    createInitialStandSessionState({ A: 0.12, B: 0.45, C: 0.78 }, DEFAULT_R, scale)
  );

  const researchSession = standState.researchSession;
  const geometryState = getStandActiveGeometryState(standState);
  const activeGeometryState = geometryState;
  const R =
    Number.isFinite(geometryState.R) && geometryState.R > 1e-12
      ? geometryState.R
      : DEFAULT_R;
  const pointsU = geometryState.pointsU;
  const canUndoAction = canUndoStandActivePlane(standState);
  const baselineSnapshot = getStandActiveBaseline(standState);
  const activePlane = researchSession.activePlane;

  const handleSelectActivePlane = useCallback((planeId: PlaneId) => {
    setActiveHighlight(null);
    setInteractionState((curr) => setHoverEntity(curr, null, null));
    setStandState((curr) => selectStandActivePlane(curr, planeId));
  }, []);

  const handleClonePlane1ToPlane2 = useCallback(() => {
    setStandState((curr) => cloneStandPlane1ToPlane2(curr, scale));
  }, [scale]);

  const handleImportPgsToPlane2 = useCallback((jsonStr: string) => {
    setStandState((curr) => importStandPgsToPlane2(curr, jsonStr, scale));
  }, [scale]);

  const handleExportPlane2Pgs = useCallback(() => {
    if (!researchSession.plane2) return;
    const passport = exportPlane2ToPgs(researchSession.plane2);
    const jsonStr = JSON.stringify(passport, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plane2-${passport.sourceClaim.standId}.pgs.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [researchSession.plane2]);

  const handleTogglePlane2Lifecycle = useCallback(() => {
    setStandState((curr) => toggleStandPlane2Lifecycle(curr));
  }, []);

  const handleResetPlane2 = useCallback(() => {
    setStandState((curr) => resetStandPlane2(curr));
  }, []);

  const handleToggleOverlay = useCallback(() => {
    setStandState((curr) => toggleStandOverlay(curr));
  }, []);

  const handleChangeOverlayMix = useCallback((mix: number) => {
    setStandState((curr) => changeStandOverlayMix(curr, mix));
  }, []);

  // Workspace Splitter State (35% to 75%, default 50%)
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const workspaceContainerRef = useRef<HTMLDivElement>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Rotation around center O (in degrees [0, 360))
  const [rotationDeg, setRotationDeg] = useState<number>(0);

  // Pure Viewport, Cartesian Grid & Semantic Layers State (STG-1 / STG-2 / STG-3: isolated from GeometryState)
  const [viewport, setViewport] = useState<ViewportState>(DEFAULT_VIEWPORT_STATE);
  const [gridState, setGridState] = useState<CartesianGridState>(DEFAULT_CARTESIAN_GRID_STATE);
  const [layerState, setLayerState] = useState<SemanticLayerVisibilityState>(DEFAULT_SEMANTIC_LAYER_STATE);
  const [circularGridState, setCircularGridState] = useState<CircularGridState>(DEFAULT_CIRCULAR_GRID_STATE);

  // Pre-drag snapshot to record history only on completed drag
  const preDragGeoStateRef = useRef<FullGeometryState | null>(null);

  const handleDragStart = useCallback(() => {
    preDragGeoStateRef.current = getStandActiveGeometryState(standState);
  }, [standState]);

  const handleDragCommit = useCallback(() => {
    if (preDragGeoStateRef.current) {
      const prev = preDragGeoStateRef.current;
      setStandState((curr) => commitStandDrag(curr, prev, false));
      preDragGeoStateRef.current = null;
    }
  }, []);

  // Protractor and Arcs Scale Mode: 'degrees' | 'radians' | 'fractions'
  const [scaleMode, setScaleMode] = useState<ScaleMode>('degrees');


  // STG-5: Unified Semantic Interaction State (Hover / Selection / Focus)
  const [interactionState, setInteractionState] = useState<SemanticInteractionState>(
    DEFAULT_SEMANTIC_INTERACTION_STATE
  );

  // Derived School Context Reference Entity ID (synced with SemanticId selection)
  const selectedSchoolEntityId = useMemo(
    () => toGeometryEntityId(interactionState.selection.selectedId, activePlane),
    [interactionState.selection.selectedId, activePlane]
  );

  const handleSelectSchoolEntityId = useCallback(
    (entityId: string | null) => {
      if (!entityId) {
        setInteractionState((curr) => selectSemanticEntity(curr, null, 'school_inventory'));
        return;
      }
      const semId = resolveSemanticIdFromGeometryId(entityId, activeGeometryState, activePlane);
      setInteractionState((curr) =>
        selectSemanticEntity(curr, semId, 'school_inventory', { toggle: false })
      );
    },
    [activeGeometryState, activePlane]
  );

  // Right Panel Active Tab: 'school' | 'stats' | 'config' | 'aam' | 'learning'
  const [rightPanelTab, setRightPanelTab] = useState<'school' | 'stats' | 'config' | 'aam' | 'learning'>('stats');

  const [currentEngine, setCurrentEngine] = useState<'classical' | 'matrix'>('classical');
  const [verifyEnabled, setVerifyEnabled] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);
  const [frozenSnapshot, setFrozenSnapshot] = useState<FrozenSnapshot | null>(null);
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight>(null);
  const [mode, setMode] = useState<'explore' | 'learn'>('explore');

  const handleHoverHighlight = useCallback(
    (hl: ActiveHighlight, source: ViewSource = 'canvas') => {
      setActiveHighlight(hl);
      setInteractionState((curr) =>
        setHoverEntity(curr, resolveSemanticIdFromHighlight(hl, activePlane), source)
      );
    },
    [activePlane]
  );

  const handleHoverSemanticId = useCallback(
    (semanticId: SemanticId | null, source: ViewSource) => {
      setInteractionState((curr) => setHoverEntity(curr, semanticId, source));
      setActiveHighlight(semanticId ? toActiveHighlight(semanticId, activePlane) : null);
    },
    [activePlane]
  );

  const handleSelectSemanticId = useCallback(
    (semanticId: SemanticId | null, source: ViewSource) => {
      setInteractionState((curr) =>
        selectSemanticEntity(curr, semanticId, source, {
          toggle: source !== 'canvas',
        })
      );
    },
    []
  );

  const handleClearSemanticSelection = useCallback(() => {
    setInteractionState((curr) => clearSelectionAndFocus(curr));
  }, []);

  const handleEnableSemanticLayer = useCallback((group: SemanticLayerGroupKey) => {
    setLayerState((curr) => {
      const keyMap: Record<SemanticLayerGroupKey, keyof SemanticLayerVisibilityState> = {
        BASIC_GEOMETRY: 'basicGeometry',
        CONSTRUCTION_GEOMETRY: 'constructionGeometry',
        COORDINATE_SYSTEM: 'coordinateSystem',
        ANGULAR_ANALYTICS: 'angularAnalytics',
        ANNOTATIONS: 'annotations',
      };
      if (curr[keyMap[group]]) return curr;
      return toggleSemanticLayer(curr, group);
    });
  }, []);

  const syncedActiveHighlight = useMemo(() => {
    if (interactionState.hover.hoveredId) {
      return toActiveHighlight(interactionState.hover.hoveredId, activePlane);
    }
    return activeHighlight;
  }, [interactionState.hover.hoveredId, activePlane, activeHighlight]);

  const inspectedSemanticId = useMemo(
    () => getEffectiveInspectionId(interactionState),
    [interactionState]
  );

  const inspectedProjection = useMemo(
    () =>
      projectSemanticEntity(
        inspectedSemanticId,
        researchSession.plane1,
        researchSession.plane2,
        activePlane,
        scale,
        layerState,
        {
          scaleMode,
          overlayEnabled: researchSession.overlay.enabled,
        }
      ),
    [
      inspectedSemanticId,
      researchSession.plane1,
      researchSession.plane2,
      activePlane,
      scale,
      layerState,
      scaleMode,
      researchSession.overlay.enabled,
    ]
  );

  // Pure Geometry Core Command Dispatcher
  const handleDispatchCommand = useCallback(
    (cmd: GeometryCommand) => {
      setStandState((curr) => dispatchStandCommand(curr, cmd, scale));
    },
    [scale]
  );

  // Update base points from Canvas dragging or Presets
  const handleChangePointsU = useCallback(
    (newPts: { A: number; B: number; C: number }) => {
      setStandState((curr) => syncStandPointsU(curr, newPts, scale));
    },
    [scale]
  );

  // Target Angle input handler (Minimal Geometric Disturbance solver for single angle)
  const handleApplyTargetAngle = useCallback(
    (vertexId: VertexId, targetAngleDeg: number) => {
      const solution = solveTargetAngle(pointsU, vertexId, targetAngleDeg);
      if (!solution.success || !solution.nextPointsU) {
        return { success: false, error: solution.error };
      }
      setStandState((curr) =>
        syncStandPointsU(curr, solution.nextPointsU!, scale, { recordHistory: true, resetBaseline: true })
      );
      return { success: true };
    },
    [pointsU, scale]
  );

  // Full Triangle Configuration solver (Two Angles -> Auto 3rd, or Three Angles with sum=180°)
  const handleApplyTriangleAngles = useCallback(
    (spec: TriangleAngleInputSpec) => {
      const solution = solveTriangleConfiguration(pointsU, spec);
      if (!solution.success || !solution.nextPointsU) {
        return {
          success: false,
          error: solution.error,
          infoMessage: solution.infoMessage,
        };
      }
      setStandState((curr) =>
        syncStandPointsU(curr, solution.nextPointsU!, scale, { recordHistory: true, resetBaseline: true })
      );
      return {
        success: true,
        resolvedAngles: solution.resolvedAngles,
      };
    },
    [pointsU, scale]
  );

  const handleMoveSchoolPoint = useCallback(
    (pointId: string, modelPos: { x: number; y: number }) => {
      handleDispatchCommand({
        type: 'MOVE_POINT',
        pointId,
        x: modelPos.x,
        y: modelPos.y,
      });
    },
    [handleDispatchCommand]
  );

  // Centralized Geometry Undo Action
  const handleUndo = useCallback(() => {
    setStandState((curr) => undoStandActivePlane(curr, scale).nextState);
  }, [scale]);

  // Global Ctrl+Z / Cmd+Z shortcut for Undo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
          return;
        }
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo]);

  // Compute geometry & engine results
  const classicalEngine = useMemo(() => new ClassicalEngine(), []);
  const matrixEngine = useMemo(() => new MatrixEngine(), []);

  const classicalResult = useMemo(
    () => classicalEngine.compute(pointsU, R),
    [classicalEngine, pointsU, R]
  );

  const matrixResult = useMemo(
    () => matrixEngine.compute(pointsU, R),
    [matrixEngine, pointsU, R]
  );

  const activeResult = currentEngine === 'classical' ? classicalResult : matrixResult;
  const geoBase = useMemo(() => computeGeometryBase(pointsU, R), [pointsU, R]);

  // Current snapshot derived purely from geometry parameters (Rule 3: Snapshot !== EngineResult)
  const currentSnapshot = useMemo(
    () => createGeometrySnapshot({ pointsU, R, scale }),
    [pointsU, R, scale]
  );

  // Dynamic transition & deltas
  const transition = useMemo(
    () => computeTransition(baselineSnapshot, currentSnapshot),
    [baselineSnapshot, currentSnapshot]
  );

  // Handlers
  const handleSelectPreset = (type: 'acute' | 'right' | 'obtuse') => {
    let newPts = { A: 0.08, B: 0.42, C: 0.75 };
    if (type === 'acute') {
      newPts = { A: 0.08, B: 0.42, C: 0.75 };
    } else if (type === 'right') {
      newPts = { A: 0.0, B: 0.5, C: 0.25 };
    } else if (type === 'obtuse') {
      newPts = { A: 0.04, B: 0.18, C: 0.76 };
    }
    setStandState((curr) => applyStandPreset(curr, newPts, scale));
  };

  const handleReset = () => {
    const defaultPts = { A: 0.08, B: 0.42, C: 0.75 };
    setRotationDeg(0);
    setViewport(DEFAULT_VIEWPORT_STATE);
    setStandState((curr) => applyStandPreset(curr, defaultPts, scale));
  };

  const handleLoadProjectState = useCallback(
    (
      nextState: FullGeometryState,
      settings?: GeometryProjectSettings,
      _projectName?: string
    ) => {
      setStandState((curr) => loadProjectIntoStand(curr, nextState, scale));
      setInteractionState(DEFAULT_SEMANTIC_INTERACTION_STATE);
      setActiveHighlight(null);
      setIsFrozen(false);
      setViewport(DEFAULT_VIEWPORT_STATE);

      if (settings) {
        if (settings.rotationDeg !== undefined) setRotationDeg(settings.rotationDeg);
        if (settings.scale !== undefined) setScale(settings.scale);
        if (settings.scaleMode !== undefined) setScaleMode(settings.scaleMode);
        if (settings.clientModeHint !== undefined) {
          setStandMode(settings.clientModeHint);
          if (settings.clientModeHint === 'school') setRightPanelTab('school');
        }
      }
    },
    [scale]
  );

  const handleToggleFreeze = () => {
    if (isFrozen) {
      setIsFrozen(false);
    } else {
      setFrozenSnapshot({
        timestamp: Date.now(),
        points: { ...pointsU },
        R,
        classicalResult: { ...classicalResult },
        matrixResult: { ...matrixResult },
      });
      setIsFrozen(true);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F8FAFC] text-slate-800 select-none font-sans">
      {/* Top Header (Fixed bar, does not scroll) */}
      <header className="flex-none w-full border-b border-slate-200 bg-white px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold shadow-sm shadow-indigo-100">
            <CircleDot className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-sm leading-tight text-slate-900">
                {t('header.title')}
              </h1>
              <span className="hidden sm:inline-block text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                {t('header.workbenchBadge', { left: Math.round(splitPercent), right: Math.round(100 - splitPercent) })}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">
              {t('header.subtitle')}
            </p>
          </div>
        </div>

        {/* Center Control Group: Mode Switcher + Universal Language Switcher */}
        <div className="flex items-center gap-2">
          {/* Primary Stand Mode Switcher (Research vs School Mode) */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 shadow-2xs">
            <button
              id="modeSwitchResearchBtn"
              onClick={() => {
                setStandMode('research');
                if (rightPanelTab === 'school') setRightPanelTab('stats');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                standMode === 'research'
                  ? 'bg-white text-indigo-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Microscope className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t('header.modeResearch')}</span>
            </button>
            <button
              id="modeSwitchSchoolBtn"
              onClick={() => {
                setStandMode('school');
                setRightPanelTab('school');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                standMode === 'school'
                  ? 'bg-indigo-600 text-white shadow-xs shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PencilRuler className="w-3.5 h-3.5" />
              <span>{t('header.modeSchool')}</span>
            </button>
          </div>

          {/* Universal Language Switcher (RU | UA | EN) */}
          <LanguageSwitcher />
        </div>

        {/* Presets and Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Quick Presets */}
          <div className="hidden md:flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200">
            <span className="text-[11px] text-slate-500 px-1 font-medium">{t('header.presets')}</span>
            <button
              id="topPresetAcute"
              onClick={() => handleSelectPreset('acute')}
              className={`px-2 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                activeResult.classification === 'acute'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('header.presetAcute')}
            </button>
            <button
              id="topPresetRight"
              onClick={() => handleSelectPreset('right')}
              className={`px-2 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                activeResult.classification === 'right'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('header.presetRight')}
            </button>
            <button
              id="topPresetObtuse"
              onClick={() => handleSelectPreset('obtuse')}
              className={`px-2 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                activeResult.classification === 'obtuse'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('header.presetObtuse')}
            </button>
          </div>

          {/* Project Persistence (Save, Open, Export, Import, New) */}
          <ProjectMenu
            geometryState={geometryState}
            rotationDeg={rotationDeg}
            scale={scale}
            scaleMode={scaleMode}
            standMode={standMode}
            onLoadProjectState={handleLoadProjectState}
            onNewProject={handleReset}
          />

          <button
            id="resetPointsBtn"
            onClick={handleReset}
            title={t('header.resetTooltip')}
            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-semibold flex items-center gap-1.5 border border-slate-200 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {t('common.reset')}
          </button>

          {/* Header Geometry Undo Button */}
          <button
            id="headerUndoBtn"
            onClick={handleUndo}
            disabled={!canUndoAction}
            title={
              canUndoAction
                ? t('common.undoTooltip')
                : t('common.noUndo')
            }
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition border ${
              canUndoAction
                ? 'bg-white hover:bg-slate-50 text-indigo-700 border-slate-300 shadow-2xs cursor-pointer'
                : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-50'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>{t('common.undo')}</span>
          </button>
        </div>
      </header>

      {standState.notice && (
        <div className={`px-4 py-2.5 text-xs flex items-center justify-between border-b ${
          standState.notice.type === 'error'
            ? 'bg-rose-50 text-rose-900 border-rose-200'
            : standState.notice.type === 'warning'
            ? 'bg-amber-50 text-amber-900 border-amber-200'
            : 'bg-indigo-50 text-indigo-900 border-indigo-200'
        }`}>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{standState.notice.message}</span>
          </div>
          <button
            onClick={() => setStandState((curr) => dismissStandNotice(curr))}
            className="px-2 py-0.5 rounded hover:bg-black/5 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Research Plane 1 + Plane 2 Control Bar */}
      <ResearchPlaneBar
        session={researchSession}
        onSelectActivePlane={handleSelectActivePlane}
        onClonePlane1ToPlane2={handleClonePlane1ToPlane2}
        onImportPgsToPlane2={handleImportPgsToPlane2}
        onExportPlane2Pgs={handleExportPlane2Pgs}
        onTogglePlane2Lifecycle={handleTogglePlane2Lifecycle}
        onResetPlane2={handleResetPlane2}
        onOpenWorkspacePanel={() => setRightPanelTab('config')}
      />

      {/* Main Resizable Split Workspace:
          Left: GEOMETRY (Fixed in place, overflow-hidden, 100% visible)
          Center: Resizable Splitter with 50/50 Quick Reset
          Right: ANALYSIS (Scrollable, own independent scrollbar)
      */}
      <main
        ref={workspaceContainerRef}
        className="flex-1 min-h-0 w-full flex flex-col lg:flex-row overflow-hidden"
      >
        
        {/* ========================================================
            ЛЕВАЯ ПАНЕЛЬ — GEOMETRY (Настраиваемая ширина [35%, 75%])
            ВСЕГДА ОСТАЁТСЯ ПОЛНОСТЬЮ ВИДИМОЙ, НЕ СКРОЛЛИТСЯ
            ======================================================== */}
        <section
          id="geometryLeftPanel"
          aria-label="Geometry Workbench"
          style={isDesktop ? { width: `${splitPercent}%`, flexBasis: `${splitPercent}%` } : undefined}
          className="h-full overflow-hidden flex flex-col p-3 md:p-4 bg-white/70 border-r border-slate-200 justify-between shrink-0 min-w-0"
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
                {t('workbench.geometryTitle')}
              </span>
              <span className="text-xs font-semibold text-slate-700">
                {standMode === 'school' ? t('workbench.leftTitleSchool') : t('workbench.leftTitleResearch')}
              </span>
            </div>

            <div className="text-[11px] text-slate-500 font-medium">
              {standMode === 'school'
                ? t('workbench.leftHintSchool')
                : t('workbench.leftHintResearch')}
            </div>
          </div>

          {/* Interactive Geometry Stage (Maximizing Available Screen Space) */}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center relative">
            <PlaneOverlaySlider
              overlay={researchSession.overlay}
              hasPlane2={researchSession.plane2 !== null}
              onToggleOverlay={handleToggleOverlay}
              onChangeMix={handleChangeOverlayMix}
            />
            {standMode === 'school' ? (
              <SchoolModeWrapper
                geometryState={geometryState}
                onDispatchCommand={handleDispatchCommand}
                scale={scale}
                activeTool={activeSchoolTool}
                onChangeTool={setActiveSchoolTool}
                onUndo={handleUndo}
                canUndo={canUndoAction}
              >
                {({ toolState, previewData, handlePointerDown, handlePointerMove, handlePointerUp }) => (
                  <CanvasStage
                    pointsU={pointsU}
                    onChangePoints={handleChangePointsU}
                    rotationDeg={rotationDeg}
                    onChangeRotation={setRotationDeg}
                    scaleMode={scaleMode}
                    onChangeScaleMode={setScaleMode}
                    activeHighlight={syncedActiveHighlight}
                    onHoverHighlight={handleHoverHighlight}
                    engineResult={activeResult}
                    R={R}
                    scale={scale}
                    onChangeScale={setScale}
                    activePlane={activePlane}
                    selectedSemanticId={interactionState.selection.selectedId}
                    onSelectSemanticId={handleSelectSemanticId}
                    onHoverSemanticId={handleHoverSemanticId}
                    schoolMode={true}
                    schoolState={geometryState}
                    schoolPreview={previewData}
                    activeTool={activeSchoolTool}
                    rulerMeasurement={toolState.rulerMeasurement}
                    smartTargets={toolState.angleBisectorTargets}
                    hoverSmartTargetId={toolState.hoverSmartTargetId}
                    onSchoolPointerDown={handlePointerDown}
                    onSchoolPointerMove={handlePointerMove}
                    onSchoolPointerUp={handlePointerUp}
                    onMoveSchoolPoint={handleMoveSchoolPoint}
                    onDragStart={handleDragStart}
                    onDragCommit={handleDragCommit}
                    viewport={viewport}
                    onChangeViewport={setViewport}
                    gridState={gridState}
                    onChangeGridState={setGridState}
                    layerState={layerState}
                    onChangeLayerState={setLayerState}
                    circularGridState={circularGridState}
                    onChangeCircularGridState={setCircularGridState}
                    overlayEnabled={researchSession.overlay.enabled}
                    overlayMix={researchSession.overlay.mix}
                    overlayPlane1State={researchSession.plane1}
                    overlayPlane2State={researchSession.plane2?.geometryState}
                  />
                )}
              </SchoolModeWrapper>
            ) : (
              <CanvasStage
                pointsU={pointsU}
                onChangePoints={handleChangePointsU}
                rotationDeg={rotationDeg}
                onChangeRotation={setRotationDeg}
                scaleMode={scaleMode}
                onChangeScaleMode={setScaleMode}
                activeHighlight={syncedActiveHighlight}
                onHoverHighlight={handleHoverHighlight}
                engineResult={activeResult}
                R={R}
                scale={scale}
                onChangeScale={setScale}
                activePlane={activePlane}
                selectedSemanticId={interactionState.selection.selectedId}
                onSelectSemanticId={handleSelectSemanticId}
                onHoverSemanticId={handleHoverSemanticId}
                schoolMode={false}
                schoolState={activeGeometryState}
                onDragStart={handleDragStart}
                onDragCommit={handleDragCommit}
                viewport={viewport}
                onChangeViewport={setViewport}
                gridState={gridState}
                onChangeGridState={setGridState}
                layerState={layerState}
                onChangeLayerState={setLayerState}
                circularGridState={circularGridState}
                onChangeCircularGridState={setCircularGridState}
                overlayEnabled={researchSession.overlay.enabled}
                overlayMix={researchSession.overlay.mix}
                overlayPlane1State={researchSession.plane1}
                overlayPlane2State={researchSession.plane2?.geometryState}
              />
            )}
          </div>
        </section>

        {/* ========================================================
            РАЗДЕЛИТЕЛЬНАЯ ПОЛОСА — WORKSPACE SPLITTER (Desktop)
            ======================================================== */}
        <WorkspaceSplitter
          splitPercent={splitPercent}
          onSplitChange={setSplitPercent}
          onResetSplit={() => setSplitPercent(50)}
          containerRef={workspaceContainerRef}
        />

        {/* ========================================================
            ПРАВАЯ ПАНЕЛЬ — ANALYSIS (Настраиваемая ширина [25%, 65%])
            ИМЕЕТ СОБСТВЕННЫЙ СКРОЛЛ (overflow-y: auto)
            ======================================================== */}
        <section
          id="analysisRightPanel"
          aria-label="Analysis & Calculations"
          style={isDesktop ? { width: `${100 - splitPercent}%`, flexBasis: `${100 - splitPercent}%` } : undefined}
          className="h-full overflow-y-auto p-4 md:p-6 flex flex-col gap-5 bg-[#F8FAFC] flex-1 min-w-0"
        >
          {/* Top Mode Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-200 gap-2">
            <div className="flex items-center p-1 bg-slate-200/80 rounded-xl border border-slate-300/70 shadow-2xs">
              {standMode === 'school' && (
                <button
                  id="rightTabSchoolBtn"
                  onClick={() => setRightPanelTab('school')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    rightPanelTab === 'school'
                      ? 'bg-white text-indigo-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <PencilRuler className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{t('workbench.rightTabSchool')}</span>
                </button>
              )}
              <button
                id="rightTabStatsBtn"
                onClick={() => {
                  setRightPanelTab('stats');
                  setMode('explore');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  rightPanelTab === 'stats'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Activity className="w-3.5 h-3.5 text-indigo-600" />
                <span>{t('workbench.rightTabStats')}</span>
              </button>
              <button
                id="rightTabConfigBtn"
                onClick={() => {
                  setRightPanelTab('config');
                  setMode('explore');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  rightPanelTab === 'config'
                    ? 'bg-white text-indigo-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table className="w-3.5 h-3.5 text-indigo-600" />
                <span>{t('workbench.rightTabPassport')}</span>
              </button>
              <button
                id="rightTabAamBtn"
                onClick={() => {
                  setRightPanelTab('aam');
                  setMode('explore');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  rightPanelTab === 'aam'
                    ? 'bg-white text-indigo-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>{t('workbench.rightTabAam')}</span>
              </button>
              <button
                id="rightTabLearningBtn"
                onClick={() => {
                  setRightPanelTab('learning');
                  setMode('learn');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  rightPanelTab === 'learning'
                    ? 'bg-indigo-600 text-white shadow-xs shadow-indigo-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>{t('workbench.rightTabLearn')}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[11px] font-mono text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
                1 px = {scale} {t('common.mm')} {t('canvas.scaleEducational')}
              </span>
            </div>
          </div>

          {rightPanelTab === 'school' ? (
            <ErrorBoundary fallbackTitle="Ошибка отображения объектов чертежа">
              <div className="space-y-4">
                <EntityInspectorCard
                  projection={inspectedProjection}
                  interaction={interactionState}
                  activePlane={activePlane}
                  onClearSelection={handleClearSemanticSelection}
                  onEnableLayer={handleEnableSemanticLayer}
                  onSwitchPlane={handleSelectActivePlane}
                />
                <SchoolObjectInventory
                  geometryState={geometryState}
                  scale={scale}
                  activeTool={activeSchoolTool}
                  selectedEntityId={selectedSchoolEntityId}
                  onSelectEntity={handleSelectSchoolEntityId}
                />
              </div>
            </ErrorBoundary>
          ) : rightPanelTab === 'config' ? (
            <ErrorBoundary fallbackTitle="Ошибка отображения семантической конфигурации">
              <div className="space-y-4">
                <EntityInspectorCard
                  projection={inspectedProjection}
                  interaction={interactionState}
                  activePlane={activePlane}
                  onClearSelection={handleClearSemanticSelection}
                  onEnableLayer={handleEnableSemanticLayer}
                  onSwitchPlane={handleSelectActivePlane}
                />
                {researchSession.plane2 && (
                  <Plane2WorkspacePanel
                    workspace={researchSession.plane2}
                    lifecycle={researchSession.plane2Lifecycle}
                    onToggleLifecycle={handleTogglePlane2Lifecycle}
                  />
                )}
                <GeometryConfigurationPanel
                  geometryState={activeGeometryState}
                  scale={scale}
                  activePlane={activePlane}
                  selectedSemanticId={interactionState.selection.selectedId}
                  hoveredSemanticId={interactionState.hover.hoveredId}
                  onSelectEntity={handleSelectSemanticId}
                  onHoverEntity={handleHoverSemanticId}
                  onStateUpdate={(nextState) => {
                    setStandState((curr) => applyStandExternalState(curr, nextState, scale));
                  }}
                />
              </div>
            </ErrorBoundary>
          ) : rightPanelTab === 'aam' ? (
            <ErrorBoundary fallbackTitle="Ошибка отображения AAM Gateway">
              <AAMGatewayPanel
                geometryState={geometryState}
                onApplyState={(nextState) => {
                  setStandState((curr) => applyStandExternalState(curr, nextState, scale));
                }}
                scale={scale}
              />
            </ErrorBoundary>
          ) : rightPanelTab === 'stats' ? (

            <ErrorBoundary fallbackTitle="Ошибка отображения лаборатории">
              {/* 0. STG-5 SYNCHRONIZED ENTITY INSPECTOR */}
              <EntityInspectorCard
                projection={inspectedProjection}
                interaction={interactionState}
                activePlane={activePlane}
                onClearSelection={handleClearSemanticSelection}
                onEnableLayer={handleEnableSemanticLayer}
                onSwitchPlane={handleSelectActivePlane}
              />

              {/* 1. TRIANGLE STATE */}
              <TriangleStateTable
                vertices={geoBase.vertices}
                classicalResult={classicalResult}
                matrixResult={matrixResult}
                R={R}
                scale={scale}
                activeHighlight={syncedActiveHighlight}
                onHoverHighlight={handleHoverHighlight}
                activePlane={activePlane}
                selectedSemanticId={interactionState.selection.selectedId}
                onSelectEntity={handleSelectSemanticId}
                transition={transition}
                onResetBaseline={() => setStandState((curr) => resetStandActiveBaseline(curr, currentSnapshot))}
                onApplyTriangleAngles={handleApplyTriangleAngles}
                onApplySingleTargetAngle={handleApplyTargetAngle}
              />

              {/* 2. RELATION MAP */}
              <RelationMap
                engineResult={activeResult}
                activeHighlight={syncedActiveHighlight}
                onHoverHighlight={handleHoverHighlight}
                scale={scale}
                activePlane={activePlane}
                selectedSemanticId={interactionState.selection.selectedId}
                onSelectEntity={handleSelectSemanticId}
              />

              {/* 3. ARC / CHORD TABLE */}
              <ArcChordTable
                engineResult={activeResult}
                scaleMode={scaleMode}
                activeHighlight={syncedActiveHighlight}
                onHoverHighlight={handleHoverHighlight}
                R={R}
                scale={scale}
                activePlane={activePlane}
                selectedSemanticId={interactionState.selection.selectedId}
                onSelectEntity={handleSelectSemanticId}
              />

              {/* 4. TOPOLOGICAL CLASS */}
              <TopologicalClassCard
                engineResult={activeResult}
              />

              {/* 5. GEOMETRY CONFIGURATION VIEW (GCM-01) */}
              <GeometryConfigurationPanel
                geometryState={activeGeometryState}
                scale={scale}
                activePlane={activePlane}
                selectedSemanticId={interactionState.selection.selectedId}
                hoveredSemanticId={interactionState.hover.hoveredId}
                onSelectEntity={handleSelectSemanticId}
                onHoverEntity={handleHoverSemanticId}
                onStateUpdate={(nextState) => {
                  setStandState((curr) => applyStandExternalState(curr, nextState, scale));
                }}
              />

              {/* 6. RESEARCH OBSERVATION MODULE (PACKET #4) */}
              <ResearchObservationPanel
                geometryState={geometryState}
                scale={scale}
              />

              {/* 6. CLASSICAL / MATRIX, OPERATION COUNT, VERIFY, EXPERIMENT / BENCHMARK */}
              <EngineBenchmarkPanel
                currentEngine={currentEngine}
                onSelectEngine={setCurrentEngine}
                activeResult={activeResult}
                classicalResult={classicalResult}
                matrixResult={matrixResult}
                verifyEnabled={verifyEnabled}
                onToggleVerify={() => setVerifyEnabled(!verifyEnabled)}
                pointsU={pointsU}
                R={R}
              />

              {/* 6. LEARN MODE */}
              <LearningGuide
                currentClass={activeResult.classification}
                onSelectPreset={handleSelectPreset}
                mode={mode}
                onSetMode={(m) => {
                  setMode(m);
                  if (m === 'learn') setRightPanelTab('learning');
                }}
              />

              {/* 7. FREEZE TRIANGLE */}
              <FreezeCard
                frozenSnapshot={frozenSnapshot}
                onToggleFreeze={handleToggleFreeze}
                isFrozen={isFrozen}
                scale={scale}
              />

              {/* Educational Philosophy Footer */}
              <div className="text-center text-xs text-slate-400 py-4 border-t border-slate-200 mt-2">
                Система понятий: <strong className="text-slate-600">ОКРУЖНОСТЬ ➔ ТОЧКИ ➔ ХОРДЫ ➔ ДУГИ ➔ РАДИУСЫ ➔ УГЛЫ ➔ СВЯЗИ ➔ ВЫЧИСЛЕНИЯ</strong>
              </div>
            </ErrorBoundary>
          ) : (
            <ErrorBoundary fallbackTitle="Ошибка отображения интерактивного учебника">
              <InteractiveTextbook
                vertices={geoBase.vertices}
                engineResult={activeResult}
                classicalResult={classicalResult}
                matrixResult={matrixResult}
                R={R}
                scale={scale}
                activeHighlight={syncedActiveHighlight}
                onHoverHighlight={handleHoverHighlight}
                onSelectPreset={handleSelectPreset}
                frozenSnapshot={frozenSnapshot}
                isFrozen={isFrozen}
                pointsU={pointsU}
                onChangePoints={handleChangePointsU}
                scaleMode={scaleMode}
                onChangeScaleMode={setScaleMode}
              />
            </ErrorBoundary>
          )}
        </section>

      </main>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <StandAppContent />
    </I18nProvider>
  );
}
