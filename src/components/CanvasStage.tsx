import React, { useRef, useEffect, useState, useCallback } from 'react';
import { VertexId, ActiveHighlight, EngineResult, ScaleMode } from '../types';
import {
  computeGeometryBase,
  normalizeU,
  formatArcFraction,
  FullGeometryState,
  screenToModel,
  modelToScreen,
  AngleBisectorTargetDescriptor,
} from '../engines/geometryState';
import {
  RotateCw,
  RotateCcw,
  Compass,
  CheckCircle2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid3x3,
  Layers as LayersIcon,
} from 'lucide-react';
import { SchoolTool, SchoolPreviewData, RulerMeasurement } from './school/schoolTypes';
import { useI18n } from '../i18n';
import {
  ViewportState,
  DEFAULT_VIEWPORT_STATE,
  createViewportTransform,
  viewportModelToScreen,
  viewportScreenToModel,
  viewportCircleParamToScreen,
  viewportDistanceModelToScreen,
  panViewport,
  zoomViewportAtScreenPoint,
  computeAutoFitViewport,
  clipInfiniteLineToViewport,
} from '../engines/viewport/viewportTransform';
import {
  createPointerGestureSession,
  registerPointerDown,
  updatePointerMove,
  finishPointerInteraction,
} from '../engines/viewport/pointerGesture';
import {
  CartesianGridMode,
  CartesianGridState,
  DEFAULT_CARTESIAN_GRID_STATE,
  computeCartesianGridPlan,
  formatGridCoordinate,
  sanitizeManualGridStep,
} from '../engines/viewport/cartesianGrid';
import {
  SemanticLayerVisibilityState,
  DEFAULT_SEMANTIC_LAYER_STATE,
  SEMANTIC_LAYER_GROUPS,
  SemanticLayerGroupKey,
  LayerPreset,
  applyLayerPreset,
  toggleSemanticLayer,
  sanitizeLayerVisibilityState,
} from '../engines/viewport/semanticLayers';
import {
  CircularGridMode,
  CircularGridState,
  DEFAULT_CIRCULAR_GRID_STATE,
  computeCircularGridPlan,
  sanitizeCircularGridState,
} from '../engines/viewport/circularGrid';
import { PlaneId } from '../engines/research/types';
import {
  SemanticId,
  ViewSource,
  createSemanticId,
  parseSemanticId,
  toActiveHighlight,
  computeSortedArcMidpointsU,
} from '../engines/viewport/semanticIdentity';


interface CanvasStageProps {
  pointsU: { A: number; B: number; C: number };
  onChangePoints: (newPoints: { A: number; B: number; C: number }) => void;
  rotationDeg: number;
  onChangeRotation: (newDeg: number) => void;
  scaleMode: ScaleMode;
  onChangeScaleMode: (mode: ScaleMode) => void;
  activeHighlight: ActiveHighlight;
  onHoverHighlight: (highlight: ActiveHighlight) => void;
  engineResult: EngineResult;
  R: number;
  scale?: number;
  onChangeScale?: (newScale: number) => void;
  // STG-5: Unified Semantic Identity (Selection & Hover sync across views)
  activePlane?: PlaneId;
  selectedSemanticId?: SemanticId | null;
  onSelectSemanticId?: (semanticId: SemanticId | null, source: ViewSource) => void;
  onHoverSemanticId?: (semanticId: SemanticId | null, source: ViewSource) => void;
  // Viewport state (STG-1: isolated from GeometryState)
  viewport?: ViewportState;
  onChangeViewport?: (
    nextViewport: ViewportState | ((curr: ViewportState) => ViewportState)
  ) => void;
  // Adaptive Cartesian grid state (STG-2: purely visual measurement layer)
  gridState?: CartesianGridState;
  onChangeGridState?: (
    nextGridState: CartesianGridState | ((curr: CartesianGridState) => CartesianGridState)
  ) => void;
  // Semantic geometry layers state (STG-3)
  layerState?: SemanticLayerVisibilityState;
  onChangeLayerState?: (
    next: SemanticLayerVisibilityState | ((curr: SemanticLayerVisibilityState) => SemanticLayerVisibilityState)
  ) => void;
  // Circular research grid state (STG-4: visual polar/concentric measurement layer)
  circularGridState?: CircularGridState;
  onChangeCircularGridState?: (
    next: CircularGridState | ((curr: CircularGridState) => CircularGridState)
  ) => void;

  // School Mode extensions
  schoolMode?: boolean;
  schoolState?: FullGeometryState;
  schoolPreview?: SchoolPreviewData | null;
  activeTool?: SchoolTool;
  rulerMeasurement?: RulerMeasurement | null;
  smartTargets?: AngleBisectorTargetDescriptor[];
  hoverSmartTargetId?: string | null;
  onSchoolPointerDown?: (
    modelPos: { x: number; y: number },
    screenPos: { x: number; y: number },
    target?: { type: 'point' | 'segment' | 'line' | 'circle'; id: string },
    pixelsPerModelUnit?: number
  ) => void;
  onSchoolPointerMove?: (
    modelPos: { x: number; y: number },
    screenPos: { x: number; y: number },
    pixelsPerModelUnit?: number
  ) => void;
  onSchoolPointerUp?: () => void;
  onMoveSchoolPoint?: (pointId: string, modelPos: { x: number; y: number }) => void;
  onDragStart?: () => void;
  onDragCommit?: () => void;
  // Overlay Lens Props
  overlayEnabled?: boolean;
  overlayMix?: number;
  overlayPlane1State?: FullGeometryState;
  overlayPlane2State?: FullGeometryState;
}

/**
 * Pure helper to locate removable geometry objects under pointer coordinates
 */
export function findRemovableObjectAtScreen(
  x: number,
  y: number,
  schoolState: FullGeometryState | null | undefined,
  centerX: number,
  centerY: number,
  renderRadius: number,
  propR: number,
  rotationRad: number
): { type: 'point' | 'segment' | 'line' | 'circle'; id: string } | undefined {
  if (!schoolState) return undefined;
  const safePropR = Number.isFinite(propR) && propR > 1e-12 ? propR : 100;

  // 1. Points (non-base points)
  for (const [pId, pt] of Object.entries(schoolState.points)) {
    if (pt.isBaseVertex) continue;
    const sp = modelToScreen(pt, centerX, centerY, renderRadius, safePropR, rotationRad);
    if (Math.hypot(sp.x - x, sp.y - y) < 16) {
      return { type: 'point', id: pId };
    }
  }

  // 2. Segments (non-base chords)
  for (const [sId, seg] of Object.entries(schoolState.segments)) {
    if (seg.isBaseChord) continue;
    const p1 = schoolState.points[seg.p1Id];
    const p2 = schoolState.points[seg.p2Id];
    if (!p1 || !p2) continue;
    const sp1 = modelToScreen(p1, centerX, centerY, renderRadius, safePropR, rotationRad);
    const sp2 = modelToScreen(p2, centerX, centerY, renderRadius, safePropR, rotationRad);
    const lineLen = Math.hypot(sp2.x - sp1.x, sp2.y - sp1.y);
    if (lineLen > 1e-4) {
      const t = Math.max(
        0,
        Math.min(
          1,
          ((x - sp1.x) * (sp2.x - sp1.x) + (y - sp1.y) * (sp2.y - sp1.y)) /
            (lineLen * lineLen)
        )
      );
      const projX = sp1.x + t * (sp2.x - sp1.x);
      const projY = sp1.y + t * (sp2.y - sp1.y);
      if (Math.hypot(x - projX, y - projY) < 12) {
        return { type: 'segment', id: sId };
      }
    }
  }

  // 3. Lines (straight infinite lines)
  for (const [lId, line] of Object.entries(schoolState.lines)) {
    const p1 = schoolState.points[line.p1Id];
    const p2 = schoolState.points[line.p2Id];
    if (!p1 || !p2) continue;
    const sp1 = modelToScreen(p1, centerX, centerY, renderRadius, safePropR, rotationRad);
    const sp2 = modelToScreen(p2, centerX, centerY, renderRadius, safePropR, rotationRad);
    const lineLen = Math.hypot(sp2.x - sp1.x, sp2.y - sp1.y);
    if (lineLen > 1e-4) {
      const dist =
        Math.abs(
          (sp2.y - sp1.y) * x -
            (sp2.x - sp1.x) * y +
            sp2.x * sp1.y -
            sp2.y * sp1.x
        ) / lineLen;
      if (dist < 12) {
        return { type: 'line', id: lId };
      }
    }
  }

  // 4. User Circles (non-base circumcircle)
  for (const [cId, circ] of Object.entries(schoolState.circles)) {
    if (circ.isBaseCircumcircle) continue;
    const center = schoolState.points[circ.centerId];
    if (!center) continue;
    const sc = modelToScreen(center, centerX, centerY, renderRadius, safePropR, rotationRad);
    const sr = (circ.radius / safePropR) * renderRadius;
    const distToCenter = Math.hypot(x - sc.x, y - sc.y);
    if (Math.abs(distToCenter - sr) < 12) {
      return { type: 'circle', id: cId };
    }
  }

  return undefined;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  pointsU,
  onChangePoints,
  rotationDeg,
  onChangeRotation,
  scaleMode,
  onChangeScaleMode,
  activeHighlight,
  onHoverHighlight,
  engineResult,
  R: propR,
  scale = 1.0,
  onChangeScale,
  activePlane = 'PLANE_1',
  selectedSemanticId = null,
  onSelectSemanticId,
  onHoverSemanticId,
  viewport: controlledViewport,
  onChangeViewport,
  gridState: controlledGridState,
  onChangeGridState,
  layerState: controlledLayerState,
  onChangeLayerState,
  circularGridState,
  onChangeCircularGridState,

  schoolMode = false,
  schoolState,
  schoolPreview,
  activeTool = 'select',
  rulerMeasurement,
  smartTargets,
  hoverSmartTargetId,
  onSchoolPointerDown,
  onSchoolPointerMove,
  onSchoolPointerUp,
  onMoveSchoolPoint,
  onDragStart,
  onDragCommit,
  overlayEnabled = false,
  overlayMix = 0.5,
  overlayPlane1State,
  overlayPlane2State,
}) => {
  const { t } = useI18n();
  const safePropR = Number.isFinite(propR) && propR > 1e-12 ? propR : 100;
  const containerRef = useRef<HTMLDivElement>(null);
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerSessionRef = useRef(createPointerGestureSession());
  const panLastClientRef = useRef<{ x: number; y: number } | null>(null);
  const pointerDownScreenRef = useRef<{ x: number; y: number } | null>(null);

  const [internalViewport, setInternalViewport] = useState<ViewportState>(DEFAULT_VIEWPORT_STATE);
  const effectiveViewport = controlledViewport ?? internalViewport;

  const updateViewport = useCallback(
    (updater: ViewportState | ((curr: ViewportState) => ViewportState)) => {
      if (onChangeViewport) {
        onChangeViewport(updater);
      } else {
        setInternalViewport(updater);
      }
    },
    [onChangeViewport]
  );

  const [internalGridState, setInternalGridState] = useState<CartesianGridState>(
    DEFAULT_CARTESIAN_GRID_STATE
  );
  const effectiveGridState = controlledGridState ?? internalGridState;

  const updateGridState = useCallback(
    (updater: CartesianGridState | ((curr: CartesianGridState) => CartesianGridState)) => {
      if (onChangeGridState) {
        onChangeGridState(updater);
      } else {
        setInternalGridState(updater);
      }
    },
    [onChangeGridState]
  );

  const [internalLayerState, setInternalLayerState] = useState<SemanticLayerVisibilityState>(
    DEFAULT_SEMANTIC_LAYER_STATE
  );
  const effectiveLayerState = sanitizeLayerVisibilityState(controlledLayerState ?? internalLayerState);

  const updateLayerState = useCallback(
    (updater: SemanticLayerVisibilityState | ((curr: SemanticLayerVisibilityState) => SemanticLayerVisibilityState)) => {
      const next = typeof updater === 'function' ? updater(effectiveLayerState) : updater;
      const sanitized = sanitizeLayerVisibilityState(next);
      if (onChangeLayerState) {
        onChangeLayerState(sanitized);
      } else {
        setInternalLayerState(sanitized);
      }
    },
    [onChangeLayerState, effectiveLayerState]
  );

  const [internalCircularGridState, setInternalCircularGridState] = useState<CircularGridState>(
    DEFAULT_CIRCULAR_GRID_STATE
  );
  const effectiveCircularGridState = sanitizeCircularGridState(
    circularGridState ?? internalCircularGridState
  );

  const updateCircularGridState = useCallback(
    (updater: CircularGridState | ((curr: CircularGridState) => CircularGridState)) => {
      const next = typeof updater === 'function' ? updater(effectiveCircularGridState) : updater;
      const sanitized = sanitizeCircularGridState(next);
      if (onChangeCircularGridState) {
        onChangeCircularGridState(sanitized);
      } else {
        setInternalCircularGridState(sanitized);
      }
    },
    [onChangeCircularGridState, effectiveCircularGridState]
  );

  const [showLayersMenu, setShowLayersMenu] = useState(false);



  const [manualStepDraft, setManualStepDraft] = useState<string>(() =>
    String(effectiveGridState.manualStep)
  );
  useEffect(() => {
    setManualStepDraft(String(effectiveGridState.manualStep));
  }, [effectiveGridState.manualStep]);

  const [draggingMode, setDraggingMode] = useState<'vertex' | 'rotate' | 'schoolPoint' | 'pan' | null>(null);
  const [activeVertex, setActiveVertex] = useState<VertexId | null>(null);
  const [activeSchoolPointId, setActiveSchoolPointId] = useState<string | null>(null);
  const [rotateStartAngle, setRotateStartAngle] = useState<number>(0);

  const [initialRotationOnDrag, setInitialRotationOnDrag] = useState<number>(0);
  const [showRadii, setShowRadii] = useState(true);
  const [showArcLabels, setShowArcLabels] = useState(true);
  const [showProtractor, setShowProtractor] = useState(true);
  const [dimensions, setDimensions] = useState({ width: 480, height: 480 });
  const [hoverEraserTarget, setHoverEraserTarget] = useState<{
    type: 'point' | 'segment' | 'line' | 'circle';
    id: string;
  } | null>(null);

  // Observe actual canvas stage wrapper dimensions (supports arbitrary aspect ratios without forcing square)
  useEffect(() => {
    const targetEl = stageWrapperRef.current;
    if (!targetEl) return;

    const updateSize = (w: number, h: number) => {
      const nextW = Math.max(240, Math.floor(w));
      const nextH = Math.max(240, Math.floor(h));
      setDimensions((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
      );
    };

    const initialRect = targetEl.getBoundingClientRect();
    if (initialRect.width > 0 && initialRect.height > 0) {
      updateSize(initialRect.width, initialRect.height);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          updateSize(width, height);
        }
      }
    });

    observer.observe(targetEl);
    return () => observer.disconnect();
  }, []);

  const rotationRad = (rotationDeg * Math.PI) / 180;

  // Single authoritative ViewportTransform (isotropic scale, pan, zoom, rotation)
  const transform = createViewportTransform(dimensions, safePropR, rotationRad, effectiveViewport);
  const gridPlan = computeCartesianGridPlan(transform, effectiveGridState);
  const circularGridPlan = computeCircularGridPlan(transform, effectiveCircularGridState);
  const centerX = transform.centerX;
  const centerY = transform.centerY;
  const renderRadius = transform.renderRadius;
  const protractorRadius = renderRadius + 18;
  const rotationRingRadius = renderRadius + 34;

  // Model-space base geometry (independent of viewport screen size/pan/zoom)
  const geo = computeGeometryBase(pointsU, safePropR);

  const arcAB = geo.arcs.AB;
  const arcFractionAB = arcAB ? arcAB.fraction : 0;
  const arcRadAB = arcFractionAB * 2 * Math.PI;
  const arcDegAB = arcAB ? arcAB.deg : 0;
  const isNearOneRadian = Math.abs(arcRadAB - 1.0) < 0.045;

  const parsedSelectedSemantic = parseSemanticId(selectedSemanticId);
  const selectedInPlane =
    parsedSelectedSemantic &&
    (parsedSelectedSemantic.planeScope === activePlane || parsedSelectedSemantic.planeScope === 'SHARED')
      ? parsedSelectedSemantic
      : null;
  const canvasSelectionHighlight = toActiveHighlight(selectedSemanticId, activePlane);
  const isRadianRatioActive =
    (activeHighlight?.type === 'ratio' && activeHighlight.kind === 'radian') ||
    (canvasSelectionHighlight?.type === 'ratio' && canvasSelectionHighlight.kind === 'radian');
  const isPiRatioActive =
    (activeHighlight?.type === 'ratio' && activeHighlight.kind === 'pi') ||
    (canvasSelectionHighlight?.type === 'ratio' && canvasSelectionHighlight.kind === 'pi');

  const posA = viewportCircleParamToScreen(pointsU.A, safePropR, transform);
  const posB = viewportCircleParamToScreen(pointsU.B, safePropR, transform);
  const posC = viewportCircleParamToScreen(pointsU.C, safePropR, transform);

  // Position of rotation knob on the outer ring
  const knobAngle = rotationRad - Math.PI / 2; // Default top
  const knobPos = {
    x: centerX + rotationRingRadius * Math.cos(knobAngle),
    y: centerY + rotationRingRadius * Math.sin(knobAngle),
  };

  // Native non-passive wheel listener for smooth zoom-at-cursor without page scrolling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const zoomFactor = Math.exp(-e.deltaY * 0.0015);
      updateViewport((curr) =>
        zoomViewportAtScreenPoint(curr, dimensions, safePropR, rotationRad, { x: sx, y: sy }, zoomFactor)
      );
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [dimensions, safePropR, rotationRad, updateViewport]);

  // Main Canvas Rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(dimensions.width * dpr);
    canvas.height = Math.round(dimensions.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, dimensions.width, dimensions.height);

    // -1. Adaptive Cartesian Grid (STG-2 visual measurement layer behind geometry, gated by STG-3 COORDINATE_SYSTEM)
    if (effectiveLayerState.coordinateSystem && gridPlan.visible) {
      ctx.save();

      // Minor & Major lines
      for (const line of gridPlan.lines) {
        if (line.isAxis) continue;
        ctx.beginPath();
        ctx.moveTo(line.p1.x, line.p1.y);
        ctx.lineTo(line.p2.x, line.p2.y);
        ctx.strokeStyle = line.isMajor
          ? 'rgba(148, 163, 184, 0.36)'
          : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // True X (y=0) & Y (x=0) coordinate axes (only drawn when intersecting viewport)
      const drawCoordAxis = (axisLine: { p1: { x: number; y: number }; p2: { x: number; y: number } } | null) => {
        if (!axisLine) return;
        ctx.beginPath();
        ctx.moveTo(axisLine.p1.x, axisLine.p1.y);
        ctx.lineTo(axisLine.p2.x, axisLine.p2.y);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      };
      drawCoordAxis(gridPlan.xAxis);
      drawCoordAxis(gridPlan.yAxis);

      // Coordinate tick labels with subtle white halo for legibility
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillStyle = '#64748B';

      for (const line of gridPlan.lines) {
        if (!line.labelPos || !line.label) continue;
        if (line.axis === 'x') {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
        } else {
          const nearLeftBorder = !gridPlan.yAxis || line.labelPos.x <= 32;
          ctx.textAlign = nearLeftBorder ? 'left' : 'right';
          ctx.textBaseline = 'middle';
        }
        ctx.strokeText(line.label, line.labelPos.x, line.labelPos.y);
        ctx.fillText(line.label, line.labelPos.x, line.labelPos.y);
      }

      // Origin "0" mark when O(0,0) lies inside viewport
      if (gridPlan.originScreen.visible) {
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        const ox = Math.max(14, gridPlan.originScreen.x - 6);
        const oy = Math.min(dimensions.height - 14, gridPlan.originScreen.y + 5);
        ctx.strokeText('0', ox, oy);
        ctx.fillText('0', ox, oy);
      }

      // Axis name tags ('x', 'y') near clipped axis ends when axes are visible
      ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#475569';
      if (gridPlan.xAxis) {
        const endPt =
          gridPlan.xAxis.p1.x >= gridPlan.xAxis.p2.x ? gridPlan.xAxis.p1 : gridPlan.xAxis.p2;
        const tx = Math.min(dimensions.width - 10, Math.max(14, endPt.x - 10));
        const ty = Math.min(dimensions.height - 10, Math.max(14, endPt.y - 10));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('x', tx, ty);
        ctx.fillText('x', tx, ty);
      }
      if (gridPlan.yAxis) {
        const endPt =
          gridPlan.yAxis.p1.y >= gridPlan.yAxis.p2.y ? gridPlan.yAxis.p1 : gridPlan.yAxis.p2;
        const tx = Math.min(dimensions.width - 10, Math.max(14, endPt.x + 10));
        const ty = Math.min(dimensions.height - 10, Math.max(14, endPt.y - 10));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('y', tx, ty);
        ctx.fillText('y', tx, ty);
      }

      ctx.restore();
    }

    // -0.5. Circular Research Grid (STG-4: visual polar/concentric measurement layer)
    if (effectiveLayerState.angularAnalytics && circularGridPlan.visible) {
      ctx.save();

      // Concentric rings
      for (const ring of circularGridPlan.concentricRings) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, ring.radiusScreen, 0, 2 * Math.PI);
        ctx.strokeStyle = ring.isMain
          ? 'rgba(99, 102, 241, 0.45)'
          : 'rgba(99, 102, 241, 0.18)';
        ctx.lineWidth = ring.isMain ? 1.25 : 1;
        if (!ring.isMain) {
          ctx.setLineDash([2, 3]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Radial rays
      for (const ray of circularGridPlan.radialRays) {
        ctx.beginPath();
        ctx.moveTo(ray.p1.x, ray.p1.y);
        ctx.lineTo(ray.p2.x, ray.p2.y);
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Angular degree/radian labels along outer perimeter
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillStyle = '#4F46E5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const ray of circularGridPlan.radialRays) {
        ctx.strokeText(ray.label, ray.labelPos.x, ray.labelPos.y);
        ctx.fillText(ray.label, ray.labelPos.x, ray.labelPos.y);
      }

      ctx.restore();
    }

    const renderGeometryState = (
      ctx: CanvasRenderingContext2D,
      geomState: FullGeometryState,
      alpha: number = 1,
      planeId: PlaneId = activePlane
    ) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      const ptsU = geomState.pointsU ?? {
        A: geomState.points?.A?.u ?? 0,
        B: geomState.points?.B?.u ?? 0,
        C: geomState.points?.C?.u ?? 0,
      };
      const stateRadius =
        Number.isFinite(geomState.R) && geomState.R > 1e-12 ? geomState.R : safePropR;
      const overlayRadius = viewportDistanceModelToScreen(stateRadius, transform);

      const planeSelHighlight = toActiveHighlight(selectedSemanticId, planeId);
      const planeHoverHighlight = planeId === activePlane ? activeHighlight : null;
      const isPlaneInactive = planeId !== activePlane;
      const accentColor = planeId === 'PLANE_2' ? '#7C3AED' : '#4F46E5';
      const haloFillColor =
        planeId === 'PLANE_2' ? 'rgba(124, 58, 237, 0.22)' : 'rgba(79, 70, 229, 0.16)';
      const haloStrokeColor =
        planeId === 'PLANE_2' ? 'rgba(124, 58, 237, 0.72)' : 'rgba(79, 70, 229, 0.58)';
      const isBaseCircleSelected =
        parsedSelectedSemantic &&
        (parsedSelectedSemantic.planeScope === planeId ||
          parsedSelectedSemantic.planeScope === 'SHARED') &&
        parsedSelectedSemantic.kind === 'circle' &&
        parsedSelectedSemantic.localKey === 'base_circle';

      if (Math.abs(stateRadius - safePropR) > 1e-6 || isBaseCircleSelected) {
        ctx.save();
        if (isBaseCircleSelected) {
          ctx.globalAlpha = Math.max(alpha, 0.7);
        }
        ctx.beginPath();
        ctx.arc(centerX, centerY, overlayRadius, 0, 2 * Math.PI);
        ctx.strokeStyle = isBaseCircleSelected ? accentColor : '#94A3B8';
        ctx.lineWidth = isBaseCircleSelected ? 3.5 : 1.25;
        if (!isBaseCircleSelected) {
          ctx.setLineDash([4, 4]);
        }
        ctx.stroke();
        ctx.restore();
      }

      const pA = viewportCircleParamToScreen(ptsU.A, stateRadius, transform);
      const pB = viewportCircleParamToScreen(ptsU.B, stateRadius, transform);
      const pC = viewportCircleParamToScreen(ptsU.C, stateRadius, transform);

      // Draw triangle fill
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.lineTo(pC.x, pC.y);
      ctx.closePath();
      ctx.fillStyle =
        planeId === 'PLANE_2' ? 'rgba(124, 58, 237, 0.08)' : 'rgba(99, 102, 241, 0.1)';
      ctx.fill();

      // Draw sides with plane-scoped selection/hover highlights
      const drawOverlaySide = (
        p1: { x: number; y: number },
        p2: { x: number; y: number },
        sideKey: 'AB' | 'BC' | 'CA',
        oppVertex: VertexId
      ) => {
        const matchSide = (hl: ActiveHighlight) =>
          (hl?.type === 'side' && hl.id === sideKey) ||
          (hl?.type === 'arc' && hl.id === sideKey) ||
          (hl?.type === 'vertex' && hl.id === oppVertex);
        const isActive = matchSide(planeSelHighlight) || matchSide(planeHoverHighlight);

        ctx.save();
        if (isActive) {
          ctx.globalAlpha = Math.max(alpha, 0.75);
        }
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineCap = 'round';
        ctx.strokeStyle = isActive
          ? accentColor
          : planeId === 'PLANE_2'
          ? '#6D28D9'
          : '#334155';
        ctx.lineWidth = isActive ? 4.5 : 3;
        ctx.stroke();
        ctx.restore();
      };

      drawOverlaySide(pA, pB, 'AB', 'C');
      drawOverlaySide(pB, pC, 'BC', 'A');
      drawOverlaySide(pC, pA, 'CA', 'B');

      // Highlight selected Center O on this overlaid plane
      const isCenterSelected =
        planeSelHighlight?.type === 'center' || planeHoverHighlight?.type === 'center';
      if (isCenterSelected && isPlaneInactive) {
        ctx.save();
        ctx.globalAlpha = Math.max(alpha, 0.75);
        ctx.beginPath();
        ctx.arc(centerX, centerY, 13, 0, 2 * Math.PI);
        ctx.fillStyle = haloFillColor;
        ctx.fill();
        ctx.strokeStyle = haloStrokeColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Draw vertices (with plane-scoped selection halo for overlaid planes)
      const overlayVertices: { id: VertexId; pos: { x: number; y: number } }[] = [
        { id: 'A', pos: pA },
        { id: 'B', pos: pB },
        { id: 'C', pos: pC },
      ];
      overlayVertices.forEach(({ id, pos }) => {
        const isVertexSelected =
          (planeSelHighlight?.type === 'vertex' && planeSelHighlight.id === id) ||
          (planeHoverHighlight?.type === 'vertex' && planeHoverHighlight.id === id);

        if (isVertexSelected) {
          ctx.save();
          ctx.globalAlpha = Math.max(alpha, 0.75);
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 16, 0, 2 * Math.PI);
          ctx.fillStyle = haloFillColor;
          ctx.fill();
          ctx.strokeStyle = haloStrokeColor;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }

        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 8.5, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = isVertexSelected
          ? accentColor
          : planeId === 'PLANE_2'
          ? '#6D28D9'
          : '#334155';
        ctx.lineWidth = isVertexSelected ? 3.5 : 3;
        ctx.stroke();

        if (isVertexSelected && isPlaneInactive) {
          const nx = pos.x - centerX;
          const ny = pos.y - centerY;
          const dist = Math.hypot(nx, ny) || 1;
          ctx.save();
          ctx.globalAlpha = Math.max(alpha, 0.85);
          ctx.fillStyle = accentColor;
          ctx.font = 'bold 12px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            `${id} (${planeId === 'PLANE_2' ? 'P2' : 'P1'})`,
            pos.x + (nx / dist) * 24,
            pos.y + (ny / dist) * 24
          );
          ctx.restore();
        }
      });

      ctx.restore();
    };

    // 0. Outer Rotation Guide Track (subtle dashed ring, part of BASIC_GEOMETRY)
    if (effectiveLayerState.basicGeometry) {
      ctx.beginPath();
      ctx.arc(centerX, centerY, rotationRingRadius, 0, 2 * Math.PI);
      ctx.strokeStyle = draggingMode === 'rotate' ? 'rgba(99, 102, 241, 0.4)' : '#F1F5F9';
      ctx.lineWidth = draggingMode === 'rotate' ? 2 : 1.5;
      ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 1. Draw Protractor Scale / Dial along the circumference (gated by ANGULAR_ANALYTICS)
    if (effectiveLayerState.angularAnalytics && showProtractor) {
      // Protractor circular track
      ctx.beginPath();
      ctx.arc(centerX, centerY, protractorRadius, 0, 2 * Math.PI);
      ctx.strokeStyle = '#E2E8F0'; // slate-200
      ctx.lineWidth = 1;
      ctx.stroke();

      // Tick marks every 10° or 15°
      const tickStepDeg = 10;
      for (let deg = 0; deg < 360; deg += tickStepDeg) {
        const isMajor30 = deg % 30 === 0;
        const isMajor90 = deg % 90 === 0;
        const tickAngle = (deg * Math.PI) / 180 + rotationRad;

        const innerR = isMajor90
          ? renderRadius + 8
          : isMajor30
          ? renderRadius + 11
          : renderRadius + 14;
        const outerR = protractorRadius + (isMajor90 ? 4 : isMajor30 ? 2 : 0);

        const x1 = centerX + innerR * Math.cos(tickAngle);
        const y1 = centerY + innerR * Math.sin(tickAngle);
        const x2 = centerX + outerR * Math.cos(tickAngle);
        const y2 = centerY + outerR * Math.sin(tickAngle);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = isMajor90 ? '#475569' : isMajor30 ? '#94A3B8' : '#CBD5E1';
        ctx.lineWidth = isMajor90 ? 1.5 : 1;
        ctx.stroke();

        // Major tick labels (e.g. 0°, 30°, 60°, 90°, 180°, etc. or fractions / radians)
        if (isMajor30) {
          const isFractions = scaleMode === 'fractions';
          const isRadians = scaleMode === 'radians';
          const labelR = outerR + (isFractions ? 12 : isRadians ? 12 : 11);
          const lx = centerX + labelR * Math.cos(tickAngle);
          const ly = centerY + labelR * Math.sin(tickAngle);

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          if (isFractions) {
            // FRACTIONS: ~2x enlarged, bold, rich violet/purple
            ctx.fillStyle = isMajor90 ? '#5b21b6' : '#6d28d9'; // saturated dark violet
            ctx.font = isMajor90
              ? 'bold 18px Inter, sans-serif'
              : 'bold 16px Inter, sans-serif';

            if (deg === 0) ctx.fillText('0', lx, ly);
            else if (deg === 30) ctx.fillText('¹/₁₂', lx, ly);
            else if (deg === 60) ctx.fillText('¹/₆', lx, ly);
            else if (deg === 90) ctx.fillText('¹/₄', lx, ly);
            else if (deg === 120) ctx.fillText('¹/₃', lx, ly);
            else if (deg === 150) ctx.fillText('⁵/₁₂', lx, ly);
            else if (deg === 180) ctx.fillText('¹/₂', lx, ly);
            else if (deg === 210) ctx.fillText('⁷/₁₂', lx, ly);
            else if (deg === 240) ctx.fillText('²/₃', lx, ly);
            else if (deg === 270) ctx.fillText('³/₄', lx, ly);
            else if (deg === 300) ctx.fillText('⁵/₆', lx, ly);
            else if (deg === 330) ctx.fillText('¹¹/₁₂', lx, ly);
            else ctx.fillText(`${deg}°`, lx, ly);
          } else if (isRadians) {
            // RADIANS: prominent bold, deep emerald teal
            ctx.fillStyle = isMajor90 ? '#065f46' : '#047857';
            ctx.font = isMajor90
              ? 'bold 16px Inter, sans-serif'
              : 'bold 14px Inter, sans-serif';

            if (deg === 0) ctx.fillText('0', lx, ly);
            else if (deg === 30) ctx.fillText('π/6', lx, ly);
            else if (deg === 60) ctx.fillText('π/3', lx, ly);
            else if (deg === 90) ctx.fillText('π/2', lx, ly);
            else if (deg === 120) ctx.fillText('2π/3', lx, ly);
            else if (deg === 150) ctx.fillText('5π/6', lx, ly);
            else if (deg === 180) ctx.fillText('π', lx, ly);
            else if (deg === 210) ctx.fillText('7π/6', lx, ly);
            else if (deg === 240) ctx.fillText('4π/3', lx, ly);
            else if (deg === 270) ctx.fillText('3π/2', lx, ly);
            else if (deg === 300) ctx.fillText('5π/3', lx, ly);
            else if (deg === 330) ctx.fillText('11π/6', lx, ly);
            else ctx.fillText(`${deg}°`, lx, ly);
          } else {
            // DEGREES: ~1.5x enlarged, bold, prominent dark orange
            ctx.fillStyle = isMajor90 ? '#9a3412' : '#c2410c'; // prominent dark orange
            ctx.font = isMajor90
              ? 'bold 15px Inter, sans-serif'
              : 'bold 13px Inter, sans-serif';

            ctx.fillText(`${deg}°`, lx, ly);
          }
        }
      }
    }

    // 2. Draw Circumference Background (Dashed circle #CBD5E1, highlighted if base_circle selected)
    if (effectiveLayerState.basicGeometry) {
      const isBaseCircleSelected =
        selectedInPlane?.kind === 'circle' && selectedInPlane.localKey === 'base_circle';
      ctx.beginPath();
      ctx.arc(centerX, centerY, renderRadius, 0, 2 * Math.PI);
      ctx.strokeStyle = isBaseCircleSelected ? '#4F46E5' : '#CBD5E1'; // slate-300
      ctx.lineWidth = isBaseCircleSelected ? 3.5 : 2;
      if (isBaseCircleSelected) {
        ctx.setLineDash([]);
      } else {
        ctx.setLineDash([4, 4]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Draw Arc Highlights on the Circle (Arcs AB, BC, CA)
    if (effectiveLayerState.angularAnalytics) {
      const drawArcSegment = (
        startU: number,
        endU: number,
        color: string,
        isHighlighted: boolean
      ) => {
        ctx.beginPath();
        let a1 = startU * 2 * Math.PI + rotationRad;
        let a2 = endU * 2 * Math.PI + rotationRad;
        ctx.arc(centerX, centerY, renderRadius, a1, a2, false);
        ctx.strokeStyle = isHighlighted ? '#4F46E5' : color;
        ctx.lineWidth = isHighlighted ? 6 : 4;
        ctx.stroke();
      };

      // Determine arc segments based on sorted cyclic order
      const sorted = geo.sorted;
      for (let i = 0; i < 3; i++) {
        const v1 = sorted[i];
        const v2 = sorted[(i + 1) % 3];
        const pair = [v1.id, v2.id].sort().join('') as 'AB' | 'BC' | 'AC';
        const key = pair === 'AC' ? 'CA' : pair;
        const arcInfo = geo.arcs[key];

        const isHighlightMatch = (hl: ActiveHighlight) =>
          (hl?.type === 'arc' && hl.id === key) ||
          (hl?.type === 'side' && hl.id === key) ||
          (hl?.type === 'vertex' && hl.id === arcInfo.oppositeVertexId);
        const isArcActive =
          isHighlightMatch(activeHighlight) || isHighlightMatch(canvasSelectionHighlight);

        drawArcSegment(v1.u, v2.u, arcInfo.color, isArcActive);
      }
    }

    // 4. Draw Radii OA, OB, OC if enabled (#94A3B8 dash 2 2)
    if (effectiveLayerState.angularAnalytics && showRadii) {
      const drawRadius = (targetPos: { x: number; y: number }) => {
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(targetPos.x, targetPos.y);
        ctx.strokeStyle = '#94A3B8'; // slate-400
        ctx.setLineDash([2, 2]);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
      };
      drawRadius(posA);
      drawRadius(posB);
      drawRadius(posC);
    }

    // Special Ratio & 1-Radian Highlights
    if (effectiveLayerState.angularAnalytics && isPiRatioActive) {
      // 1. Highlight Circumference C in glowing indigo
      ctx.beginPath();
      ctx.arc(centerX, centerY, renderRadius, 0, 2 * Math.PI);
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 6;
      ctx.stroke();

      // 2. Highlight Diameter D through center O in red
      ctx.beginPath();
      ctx.moveTo(centerX - renderRadius, centerY);
      ctx.lineTo(centerX + renderRadius, centerY);
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Diameter endpoints
      ctx.beginPath();
      ctx.arc(centerX - renderRadius, centerY, 5, 0, 2 * Math.PI);
      ctx.arc(centerX + renderRadius, centerY, 5, 0, 2 * Math.PI);
      ctx.fillStyle = '#e11d48';
      ctx.fill();
    }

    if (effectiveLayerState.angularAnalytics && (isRadianRatioActive || isNearOneRadian)) {
      // Highlight Radii OA and OB in bold emerald
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(posA.x, posA.y);
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(posB.x, posB.y);
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Highlight Arc AB in bold emerald
      ctx.beginPath();
      let a1 = pointsU.A * 2 * Math.PI + rotationRad;
      let a2 = pointsU.B * 2 * Math.PI + rotationRad;
      if (a2 < a1) a2 += 2 * Math.PI;
      ctx.arc(centerX, centerY, renderRadius, a1, a2, false);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 7;
      ctx.stroke();
    }

    // 5. Draw Triangle Body (Chords AB, BC, CA)
    if (effectiveLayerState.basicGeometry) {
      if (overlayEnabled && overlayPlane1State && overlayPlane2State) {
        renderGeometryState(ctx, overlayPlane1State, 1 - (overlayMix ?? 0.5), 'PLANE_1');
        renderGeometryState(ctx, overlayPlane2State, overlayMix ?? 0.5, 'PLANE_2');
      } else {
        ctx.beginPath();
        ctx.moveTo(posA.x, posA.y);
        ctx.lineTo(posB.x, posB.y);
        ctx.lineTo(posC.x, posC.y);
        ctx.closePath();

        // Fill style depends on classification
        if (engineResult.classification === 'degenerate') {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.09)'; // rose tint
        } else if (engineResult.classification === 'right') {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.08)'; // emerald tint
        } else if (engineResult.classification === 'obtuse') {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.08)'; // amber tint
        } else {
          ctx.fillStyle = 'rgba(99, 102, 241, 0.07)'; // indigo tint
        }
        ctx.fill();

        // Draw individual chord borders (#334155 stroke-width 3 linecap round)
        const drawSide = (
          p1: { x: number; y: number },
          p2: { x: number; y: number },
          sideKey: 'AB' | 'BC' | 'CA',
          oppVertex: VertexId
        ) => {
          const isSideMatch = (hl: ActiveHighlight) =>
            (hl?.type === 'side' && hl.id === sideKey) ||
            (hl?.type === 'arc' && hl.id === sideKey) ||
            (hl?.type === 'vertex' && hl.id === oppVertex);
          const isSideActive =
            isSideMatch(activeHighlight) || isSideMatch(canvasSelectionHighlight);

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineCap = 'round';
          ctx.strokeStyle = isSideActive ? '#4F46E5' : '#334155';
          ctx.lineWidth = isSideActive ? 4 : 3;
          ctx.stroke();
        };

        drawSide(posA, posB, 'AB', 'C');
        drawSide(posB, posC, 'BC', 'A');
        drawSide(posC, posA, 'CA', 'B');
      }
    }

    // 6. Right Angle Square Marker (if Right Triangle)
    if (effectiveLayerState.basicGeometry && engineResult.classification === 'right' && engineResult.isRightAngleVertex) {
      const rightVertexPos =
        engineResult.isRightAngleVertex === 'A'
          ? posA
          : engineResult.isRightAngleVertex === 'B'
          ? posB
          : posC;
      const other1 =
        engineResult.isRightAngleVertex === 'A'
          ? posB
          : engineResult.isRightAngleVertex === 'B'
          ? posA
          : posA;
      const other2 =
        engineResult.isRightAngleVertex === 'A'
          ? posC
          : engineResult.isRightAngleVertex === 'B'
          ? posC
          : posB;

      const v1x = other1.x - rightVertexPos.x;
      const v1y = other1.y - rightVertexPos.y;
      const len1 = Math.hypot(v1x, v1y) || 1;
      const u1x = (v1x / len1) * 16;
      const u1y = (v1y / len1) * 16;

      const v2x = other2.x - rightVertexPos.x;
      const v2y = other2.y - rightVertexPos.y;
      const len2 = Math.hypot(v2x, v2y) || 1;
      const u2x = (v2x / len2) * 16;
      const u2y = (v2y / len2) * 16;

      ctx.beginPath();
      ctx.moveTo(rightVertexPos.x + u1x, rightVertexPos.y + u1y);
      ctx.lineTo(rightVertexPos.x + u1x + u2x, rightVertexPos.y + u1y + u2y);
      ctx.lineTo(rightVertexPos.x + u2x, rightVertexPos.y + u2y);
      ctx.strokeStyle = '#10B981'; // emerald-500
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#10B981';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.fillText(
        '90°',
        rightVertexPos.x + (u1x + u2x) * 1.3 - 8,
        rightVertexPos.y + (u1y + u2y) * 1.3 + 4
      );
    }

    // 7. Draw Center Point O
    if (effectiveLayerState.basicGeometry) {
      const isCenterActive =
        activeHighlight?.type === 'center' || canvasSelectionHighlight?.type === 'center';
      if (isCenterActive) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, 12, 0, 2 * Math.PI);
        ctx.fillStyle = 'rgba(79, 70, 229, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(79, 70, 229, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(centerX, centerY, 5, 0, 2 * Math.PI);
      const centerColor =
        engineResult.classification === 'degenerate'
          ? '#E11D48'
          : engineResult.classification === 'right'
          ? '#10B981'
          : engineResult.classification === 'obtuse'
          ? '#F59E0B'
          : '#EF4444';
      ctx.fillStyle = centerColor;
      ctx.fill();

      ctx.fillStyle = isCenterActive ? '#4F46E5' : centerColor;
      ctx.font = 'bold 14px Inter, sans-serif';
      ctx.fillText('O', centerX + 8, centerY - 8);
    }

    // 8. Draw Draggable Vertices (A, B, C)
    if (effectiveLayerState.basicGeometry) {
      const verticesList = [
        { id: 'A' as VertexId, pos: posA },
        { id: 'B' as VertexId, pos: posB },
        { id: 'C' as VertexId, pos: posC },
      ];

      verticesList.forEach(({ id, pos }) => {
        const isVertexActive =
          (activeHighlight?.type === 'vertex' && activeHighlight.id === id) ||
          (canvasSelectionHighlight?.type === 'vertex' && canvasSelectionHighlight.id === id) ||
          (draggingMode === 'vertex' && activeVertex === id);

        if (isVertexActive) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 16, 0, 2 * Math.PI);
          ctx.fillStyle = 'rgba(79, 70, 229, 0.15)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(79, 70, 229, 0.4)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 8.5, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = isVertexActive ? '#4F46E5' : '#334155';
        ctx.lineWidth = 3;
        ctx.stroke();

        const nx = pos.x - centerX;
        const ny = pos.y - centerY;
        const dist = Math.hypot(nx, ny) || 1;
        const labelX = pos.x + (nx / dist) * 22;
        const labelY = pos.y + (ny / dist) * 22;

        ctx.fillStyle = isVertexActive ? '#4F46E5' : '#1E293B';
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(id, labelX, labelY);
      });
    }

    // 9. Draw Outer Rotation Handle (Compass Knob at rotationRingRadius)
    if (effectiveLayerState.basicGeometry) {
      ctx.beginPath();
      ctx.arc(knobPos.x, knobPos.y, 11, 0, 2 * Math.PI);
      ctx.fillStyle = draggingMode === 'rotate' ? '#4F46E5' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Knob rotation arrow symbol ↻ inside
      ctx.fillStyle = draggingMode === 'rotate' ? '#FFFFFF' : '#4F46E5';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↻', knobPos.x, knobPos.y);
    }

    // 10. School Mode Constructed Geometry (Persistent State)
    if (effectiveLayerState.constructionGeometry && schoolState) {
      // 10a. Lines (dynamically clipped to visible viewport)
      Object.values(schoolState.lines).forEach((l) => {
        const p1 = schoolState.points[l.p1Id];
        const p2 = schoolState.points[l.p2Id];
        if (!p1 || !p2) return;
        const sp1 = viewportModelToScreen(p1, transform);
        const sp2 = viewportModelToScreen(p2, transform);
        const clipped = clipInfiniteLineToViewport(sp1, sp2, transform.width, transform.height);
        if (!clipped) return;
        const isLineSelected = selectedInPlane?.kind === 'line' && selectedInPlane.localKey === l.id;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(clipped.p1.x, clipped.p1.y);
        ctx.lineTo(clipped.p2.x, clipped.p2.y);
        ctx.strokeStyle = isLineSelected
          ? '#4F46E5'
          : l.color || (l.role === 'primary' ? '#0D9488' : '#64748B');
        ctx.lineWidth = isLineSelected ? 3.5 : l.role === 'primary' ? 2.5 : 1.5;
        if (l.role === 'auxiliary' && !isLineSelected) {
          ctx.setLineDash([4, 4]);
        } else {
          // Primary lines: solid crisp line
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.restore();
      });

      // 10b. User Circles
      Object.values(schoolState.circles).forEach((c) => {
        if (c.isBaseCircumcircle) return; // Base circle is already drawn
        const center = schoolState.points[c.centerId];
        if (!center) return;
        const sc = viewportModelToScreen(center, transform);
        const sr = viewportDistanceModelToScreen(c.radius, transform);
        const isCircleSelected = selectedInPlane?.kind === 'circle' && selectedInPlane.localKey === c.id;

        ctx.save();
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, sr, 0, 2 * Math.PI);
        ctx.strokeStyle = isCircleSelected
          ? '#4F46E5'
          : c.color || (c.role === 'auxiliary' ? 'rgba(124, 58, 237, 0.45)' : '#7C3AED');
        ctx.lineWidth = isCircleSelected ? 3.5 : c.role === 'auxiliary' ? 1.4 : 2;
        if (c.role === 'auxiliary' && !isCircleSelected) {
          ctx.setLineDash([5, 4]);
        }
        ctx.stroke();
        ctx.restore();
      });

      // 10c. User Segments
      Object.values(schoolState.segments).forEach((s) => {
        if (s.isBaseChord) return; // Base chords already drawn in step 5
        const p1 = schoolState.points[s.p1Id];
        const p2 = schoolState.points[s.p2Id];
        if (!p1 || !p2) return;
        const sp1 = viewportModelToScreen(p1, transform);
        const sp2 = viewportModelToScreen(p2, transform);
        const isSegmentSelected = selectedInPlane?.kind === 'segment' && selectedInPlane.localKey === s.id;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sp1.x, sp1.y);
        ctx.lineTo(sp2.x, sp2.y);
        ctx.strokeStyle = isSegmentSelected ? '#4F46E5' : s.color || '#0284C7';
        ctx.lineWidth = isSegmentSelected ? 4 : 2.5;
        ctx.stroke();

        // Length label along segment
        const midX = (sp1.x + sp2.x) / 2;
        const midY = (sp1.y + sp2.y) / 2;
        ctx.fillStyle = isSegmentSelected ? '#4F46E5' : '#0369A1';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${(s.length * scale).toFixed(1)} мм`, midX, midY - 8);
        ctx.restore();
      });

      // 10d. User Points (P1, P2, etc.)
      Object.values(schoolState.points).forEach((p) => {
        if (p.isBaseVertex) return; // Base vertices drawn in step 8
        const sp = viewportModelToScreen(p, transform);
        const isPointSelected = selectedInPlane?.kind === 'point' && selectedInPlane.localKey === p.id;

        ctx.save();
        if (isPointSelected) {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 12, 0, 2 * Math.PI);
          ctx.fillStyle = 'rgba(79, 70, 229, 0.2)';
          ctx.fill();
          ctx.strokeStyle = '#4F46E5';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 6, 0, 2 * Math.PI);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = isPointSelected ? '#4F46E5' : p.color || '#475569';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Inner solid dot
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.5, 0, 2 * Math.PI);
        ctx.fillStyle = isPointSelected ? '#4F46E5' : p.color || '#475569';
        ctx.fill();

        // Label
        ctx.fillStyle = isPointSelected ? '#4F46E5' : '#1E293B';
        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(p.name, sp.x + 8, sp.y - 4);
        ctx.restore();
      });
    }

    // 11. School Tool Transient Previews (Pure ephemeral overlay)
    if (effectiveLayerState.constructionGeometry && schoolPreview && schoolPreview.currentPoint) {
      ctx.save();

      // Case A: Two-point previews (firstPoint + currentPoint)
      if (schoolPreview.firstPoint) {
        const sp1 = viewportModelToScreen(schoolPreview.firstPoint, transform);
        const sp2 = viewportModelToScreen(schoolPreview.currentPoint, transform);

        ctx.setLineDash([5, 4]);

        if (
          schoolPreview.tool === 'segment' ||
          schoolPreview.tool === 'ruler' ||
          schoolPreview.tool === 'perp_bisector'
        ) {
          ctx.beginPath();
          ctx.moveTo(sp1.x, sp1.y);
          ctx.lineTo(sp2.x, sp2.y);
          ctx.strokeStyle =
            schoolPreview.tool === 'ruler'
              ? '#D97706'
              : schoolPreview.tool === 'perp_bisector'
              ? '#0D9488'
              : '#2563EB';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Ruler live distance display
          if (schoolPreview.tool === 'ruler') {
            const distModel = Math.hypot(
              schoolPreview.currentPoint.x - schoolPreview.firstPoint.x,
              schoolPreview.currentPoint.y - schoolPreview.firstPoint.y
            );
            const midX = (sp1.x + sp2.x) / 2;
            const midY = (sp1.y + sp2.y) / 2;
            ctx.fillStyle = '#92400E';
            ctx.font = 'bold 12px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`L = ${(distModel * scale).toFixed(1)} мм`, midX, midY - 6);
          }
        } else if (schoolPreview.tool === 'line') {
          const clipped = clipInfiniteLineToViewport(sp1, sp2, transform.width, transform.height);
          if (clipped) {
            ctx.beginPath();
            ctx.moveTo(clipped.p1.x, clipped.p1.y);
            ctx.lineTo(clipped.p2.x, clipped.p2.y);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        } else if (
          (schoolPreview.tool === 'circle' || schoolPreview.tool === 'compass') &&
          schoolPreview.radius !== undefined
        ) {
          const sr = viewportDistanceModelToScreen(schoolPreview.radius, transform);
          ctx.beginPath();
          ctx.arc(sp1.x, sp1.y, sr, 0, 2 * Math.PI);
          ctx.strokeStyle = '#7C3AED';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Radius guide line
          ctx.beginPath();
          ctx.moveTo(sp1.x, sp1.y);
          ctx.lineTo(sp2.x, sp2.y);
          ctx.strokeStyle = '#8B5CF6';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Case B: Reference-Line based previews (Parallel & Perpendicular)
      if (schoolPreview.referenceLineCoords) {
        const refSp1 = viewportModelToScreen(schoolPreview.referenceLineCoords.p1, transform);
        const refSp2 = viewportModelToScreen(schoolPreview.referenceLineCoords.p2, transform);
        const spCurrent = viewportModelToScreen(schoolPreview.currentPoint, transform);

        // Highlight reference line / segment
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(refSp1.x, refSp1.y);
        ctx.lineTo(refSp2.x, refSp2.y);
        ctx.strokeStyle = schoolPreview.tool === 'parallel' ? 'rgba(2, 132, 199, 0.6)' : 'rgba(124, 58, 237, 0.6)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 4]);
        ctx.stroke();
        ctx.restore();

        const dx = refSp2.x - refSp1.x;
        const dy = refSp2.y - refSp1.y;
        const len = Math.hypot(dx, dy);

        if (len > 1e-4) {
          let ux = dx / len;
          let uy = dy / len;

          if (schoolPreview.tool === 'perpendicular') {
            // 90 deg normal
            const nx = -uy;
            const ny = ux;
            ux = nx;
            uy = ny;
          }

          const clipped = clipInfiniteLineToViewport(
            spCurrent,
            { x: spCurrent.x + ux * 100, y: spCurrent.y + uy * 100 },
            transform.width,
            transform.height
          );
          if (clipped) {
            ctx.save();
            ctx.beginPath();
            ctx.setLineDash([6, 5]);
            ctx.moveTo(clipped.p1.x, clipped.p1.y);
            ctx.lineTo(clipped.p2.x, clipped.p2.y);
            ctx.strokeStyle = schoolPreview.tool === 'parallel' ? '#0284C7' : '#7C3AED';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.restore();
          }

          // Draw marker at current preview point P
          ctx.save();
          ctx.beginPath();
          ctx.arc(spCurrent.x, spCurrent.y, 4, 0, 2 * Math.PI);
          ctx.fillStyle = '#0284C7';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }

        // Render dynamic transient intersection points in real time
        if (
          schoolPreview.transientIntersections &&
          schoolPreview.transientIntersections.length > 0
        ) {
          schoolPreview.transientIntersections.forEach((intPt) => {
            const spInt = viewportModelToScreen(intPt, transform);

            ctx.save();
            // Outer glowing soft aura
            ctx.beginPath();
            ctx.arc(spInt.x, spInt.y, 9, 0, 2 * Math.PI);
            ctx.fillStyle = 'rgba(2, 132, 199, 0.22)';
            ctx.fill();

            // Distinct circular border
            ctx.beginPath();
            ctx.arc(spInt.x, spInt.y, 5, 0, 2 * Math.PI);
            ctx.strokeStyle = '#0284C7';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Center solid dot
            ctx.beginPath();
            ctx.arc(spInt.x, spInt.y, 2.5, 0, 2 * Math.PI);
            ctx.fillStyle = '#38BDF8';
            ctx.fill();

            // Target descriptor label
            if (intPt.targetName) {
              const labelText = intPt.targetName;
              ctx.font = '500 10px Inter, sans-serif';
              ctx.fillStyle = '#0369A1';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'bottom';
              ctx.fillText(labelText, spInt.x + 9, spInt.y - 3);
            }
            ctx.restore();
          });
        }
      }

      ctx.restore();
    }

    // 12. Active Ruler Measurement Readout (if fixed)
    if (rulerMeasurement) {
      const sp1 = viewportModelToScreen(rulerMeasurement.p1, transform);
      const sp2 = viewportModelToScreen(rulerMeasurement.p2, transform);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sp1.x, sp1.y);
      ctx.lineTo(sp2.x, sp2.y);
      ctx.strokeStyle = '#D97706'; // amber-600
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // End caps
      const dx = sp2.x - sp1.x;
      const dy = sp2.y - sp1.y;
      const len = Math.hypot(dx, dy);
      if (len > 1e-4) {
        const nx = -dy / len;
        const ny = dx / len;
        const cap = 8;
        ctx.beginPath();
        ctx.moveTo(sp1.x - nx * cap, sp1.y - ny * cap);
        ctx.lineTo(sp1.x + nx * cap, sp1.y + ny * cap);
        ctx.moveTo(sp2.x - nx * cap, sp2.y - ny * cap);
        ctx.lineTo(sp2.x + nx * cap, sp2.y + ny * cap);
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Measurement pill in center
      const midX = (sp1.x + sp2.x) / 2;
      const midY = (sp1.y + sp2.y) / 2;
      ctx.fillStyle = '#78350F';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`📐 ${(rulerMeasurement.distanceModel * scale).toFixed(1)} мм`, midX, midY - 6);
      ctx.restore();
    }

    // 13. Eraser Hover Target Visual Feedback (Red Deletion Glow)
    if (schoolMode && activeTool === 'erase' && hoverEraserTarget && schoolState) {
      ctx.save();
      if (hoverEraserTarget.type === 'point') {
        const pt = schoolState.points[hoverEraserTarget.id];
        if (pt) {
          const sp = viewportModelToScreen(pt, transform);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 14, 0, 2 * Math.PI);
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
          ctx.fill();
        }
      } else if (hoverEraserTarget.type === 'segment') {
        const seg = schoolState.segments[hoverEraserTarget.id];
        if (seg) {
          const p1 = schoolState.points[seg.p1Id];
          const p2 = schoolState.points[seg.p2Id];
          if (p1 && p2) {
            const sp1 = viewportModelToScreen(p1, transform);
            const sp2 = viewportModelToScreen(p2, transform);
            ctx.beginPath();
            ctx.moveTo(sp1.x, sp1.y);
            ctx.lineTo(sp2.x, sp2.y);
            ctx.strokeStyle = '#EF4444';
            ctx.lineWidth = 5;
            ctx.stroke();
          }
        }
      } else if (hoverEraserTarget.type === 'line') {
        const line = schoolState.lines[hoverEraserTarget.id];
        if (line) {
          const p1 = schoolState.points[line.p1Id];
          const p2 = schoolState.points[line.p2Id];
          if (p1 && p2) {
            const sp1 = viewportModelToScreen(p1, transform);
            const sp2 = viewportModelToScreen(p2, transform);
            const clipped = clipInfiniteLineToViewport(sp1, sp2, transform.width, transform.height);
            if (clipped) {
              ctx.beginPath();
              ctx.moveTo(clipped.p1.x, clipped.p1.y);
              ctx.lineTo(clipped.p2.x, clipped.p2.y);
              ctx.strokeStyle = '#EF4444';
              ctx.lineWidth = 4;
              ctx.stroke();
            }
          }
        }
      } else if (hoverEraserTarget.type === 'circle') {
        const circ = schoolState.circles[hoverEraserTarget.id];
        if (circ) {
          const center = schoolState.points[circ.centerId];
          if (center) {
            const sc = viewportModelToScreen(center, transform);
            const sr = viewportDistanceModelToScreen(circ.radius, transform);
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, sr, 0, 2 * Math.PI);
            ctx.strokeStyle = '#EF4444';
            ctx.lineWidth = 4;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 14. Smart Target Markers (Angle Bisector valid vertices)
    if (schoolMode && activeTool === 'angle_bisector' && smartTargets && smartTargets.length > 0 && schoolState) {
      smartTargets.forEach((target) => {
        const pt = schoolState.points[target.vertexPointId];
        if (!pt) return;
        const sp = viewportModelToScreen(pt, transform);
        const isHovered = target.targetId === hoverSmartTargetId;

        ctx.save();
        if (isHovered) {
          // Prominent hover state: Glowing aura, bold ring, crosshair ticks, tooltip
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 22, 0, 2 * Math.PI);
          ctx.fillStyle = 'rgba(13, 148, 136, 0.22)';
          ctx.fill();
          ctx.strokeStyle = '#0D9488';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Crosshair ticks
          const tickIn = 18;
          const tickOut = 26;
          const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
          ctx.beginPath();
          angles.forEach((ang) => {
            ctx.moveTo(sp.x + Math.cos(ang) * tickIn, sp.y + Math.sin(ang) * tickIn);
            ctx.lineTo(sp.x + Math.cos(ang) * tickOut, sp.y + Math.sin(ang) * tickOut);
          });
          ctx.strokeStyle = '#0F766E';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Tooltip badge
          const tooltipText = `∠ ${target.vertexName} • Построить биссектрису`;
          ctx.font = 'bold 11px Inter, sans-serif';
          const textMetrics = ctx.measureText(tooltipText);
          const badgeWidth = textMetrics.width + 16;
          const badgeHeight = 22;
          const badgeX = sp.x - badgeWidth / 2;
          const badgeY = sp.y - 38;

          // Badge pill
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(badgeX, badgeY, badgeWidth, badgeHeight, 6);
          } else {
            ctx.rect(badgeX, badgeY, badgeWidth, badgeHeight);
          }
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(13, 148, 136, 0.7)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Badge text
          ctx.fillStyle = '#F8FAFC';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tooltipText, sp.x, badgeY + badgeHeight / 2);
        } else {
          // Standard available target state: Clean, elegant dashed ring and crosshair dots
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 16, 0, 2 * Math.PI);
          ctx.fillStyle = 'rgba(13, 148, 136, 0.08)';
          ctx.fill();
          ctx.strokeStyle = '#0D9488';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          // 4 subtle crosshair ticks
          const tickIn = 14;
          const tickOut = 19;
          const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
          ctx.beginPath();
          angles.forEach((ang) => {
            ctx.moveTo(sp.x + Math.cos(ang) * tickIn, sp.y + Math.sin(ang) * tickIn);
            ctx.lineTo(sp.x + Math.cos(ang) * tickOut, sp.y + Math.sin(ang) * tickOut);
          });
          ctx.strokeStyle = '#0D9488';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      });
    }
  }, [
    dimensions,
    centerX,
    centerY,
    renderRadius,
    protractorRadius,
    rotationRingRadius,
    rotationRad,
    pointsU,
    posA,
    posB,
    posC,
    knobPos,
    showRadii,
    showProtractor,
    scaleMode,
    activeHighlight,
    draggingMode,
    activeVertex,
    activeSchoolPointId,
    engineResult,
    geo,
    schoolMode,
    schoolState,
    schoolPreview,
    activeTool,
    hoverEraserTarget,
    rulerMeasurement,
    smartTargets,
    hoverSmartTargetId,
    safePropR,
    scale,
    overlayEnabled,
    overlayMix,
    overlayPlane1State,
    overlayPlane2State,
    effectiveViewport.zoom,
    effectiveViewport.panX,
    effectiveViewport.panY,
    effectiveGridState.mode,
    effectiveGridState.manualStep,
    effectiveLayerState.basicGeometry,
    effectiveLayerState.constructionGeometry,
    effectiveLayerState.coordinateSystem,
    effectiveLayerState.angularAnalytics,
    effectiveLayerState.annotations,
    effectiveCircularGridState.mode,
    effectiveCircularGridState.angleUnit,
    selectedSemanticId,
    activePlane,
    gridPlan,
    circularGridPlan,
  ]);

  const hitTestCanvasEntity = (
    x: number,
    y: number
  ): { semanticId: SemanticId; highlight: ActiveHighlight } | null => {
    // 1. Center O & Base Vertices A, B, C (when basicGeometry is visible)
    if (effectiveLayerState.basicGeometry) {
      if (Math.hypot(x - centerX, y - centerY) < 16) {
        return {
          semanticId: createSemanticId(activePlane, 'center', 'O'),
          highlight: { type: 'center' },
        };
      }
      const vList: { id: VertexId; pos: { x: number; y: number } }[] = [
        { id: 'A', pos: posA },
        { id: 'B', pos: posB },
        { id: 'C', pos: posC },
      ];
      for (const { id, pos } of vList) {
        if (Math.hypot(pos.x - x, pos.y - y) < 24) {
          return {
            semanticId: createSemanticId(activePlane, 'vertex', id),
            highlight: { type: 'vertex', id },
          };
        }
      }
    }

    // 2. School constructed geometry (points, segments, lines, circles)
    if (effectiveLayerState.constructionGeometry && schoolState) {
      for (const [pId, pt] of Object.entries(schoolState.points)) {
        if (pt.isBaseVertex) continue;
        const sp = viewportModelToScreen(pt, transform);
        if (Math.hypot(sp.x - x, sp.y - y) < 16) {
          return {
            semanticId: createSemanticId(activePlane, 'point', pId),
            highlight: null,
          };
        }
      }

      for (const [sId, seg] of Object.entries(schoolState.segments)) {
        if (seg.isBaseChord) continue;
        const p1 = schoolState.points[seg.p1Id];
        const p2 = schoolState.points[seg.p2Id];
        if (!p1 || !p2) continue;
        const sp1 = viewportModelToScreen(p1, transform);
        const sp2 = viewportModelToScreen(p2, transform);
        const segLen = Math.hypot(sp2.x - sp1.x, sp2.y - sp1.y);
        if (segLen > 1e-4) {
          const t = Math.max(
            0,
            Math.min(
              1,
              ((x - sp1.x) * (sp2.x - sp1.x) + (y - sp1.y) * (sp2.y - sp1.y)) / (segLen * segLen)
            )
          );
          const projX = sp1.x + t * (sp2.x - sp1.x);
          const projY = sp1.y + t * (sp2.y - sp1.y);
          if (Math.hypot(x - projX, y - projY) < 10) {
            return {
              semanticId: createSemanticId(activePlane, 'segment', sId),
              highlight: null,
            };
          }
        }
      }

      for (const [lId, line] of Object.entries(schoolState.lines)) {
        const p1 = schoolState.points[line.p1Id];
        const p2 = schoolState.points[line.p2Id];
        if (!p1 || !p2) continue;
        const sp1 = viewportModelToScreen(p1, transform);
        const sp2 = viewportModelToScreen(p2, transform);
        const lineLen = Math.hypot(sp2.x - sp1.x, sp2.y - sp1.y);
        if (lineLen > 1e-4) {
          const dist =
            Math.abs(
              (sp2.y - sp1.y) * x - (sp2.x - sp1.x) * y + sp2.x * sp1.y - sp2.y * sp1.x
            ) / lineLen;
          if (dist < 10) {
            return {
              semanticId: createSemanticId(activePlane, 'line', lId),
              highlight: null,
            };
          }
        }
      }

      for (const [cId, circ] of Object.entries(schoolState.circles)) {
        if (circ.isBaseCircumcircle) continue;
        const center = schoolState.points[circ.centerId];
        if (!center) continue;
        const sc = viewportModelToScreen(center, transform);
        const sr = viewportDistanceModelToScreen(circ.radius, transform);
        if (Math.abs(Math.hypot(x - sc.x, y - sc.y) - sr) < 10) {
          return {
            semanticId: createSemanticId(activePlane, 'circle', cId),
            highlight: null,
          };
        }
      }
    }

    // 3. Base chords AB, BC, CA and Base circumcircle
    if (effectiveLayerState.basicGeometry) {
      const chords: Array<{ key: 'AB' | 'BC' | 'CA'; p1: { x: number; y: number }; p2: { x: number; y: number } }> = [
        { key: 'AB', p1: posA, p2: posB },
        { key: 'BC', p1: posB, p2: posC },
        { key: 'CA', p1: posC, p2: posA },
      ];
      for (const ch of chords) {
        const len = Math.hypot(ch.p2.x - ch.p1.x, ch.p2.y - ch.p1.y);
        if (len > 1e-4) {
          const t = Math.max(
            0,
            Math.min(
              1,
              ((x - ch.p1.x) * (ch.p2.x - ch.p1.x) + (y - ch.p1.y) * (ch.p2.y - ch.p1.y)) /
                (len * len)
            )
          );
          const projX = ch.p1.x + t * (ch.p2.x - ch.p1.x);
          const projY = ch.p1.y + t * (ch.p2.y - ch.p1.y);
          if (Math.hypot(x - projX, y - projY) < 10) {
            return {
              semanticId: createSemanticId(activePlane, 'side', ch.key),
              highlight: { type: 'side', id: ch.key },
            };
          }
        }
      }

      if (Math.abs(Math.hypot(x - centerX, y - centerY) - renderRadius) < 10) {
        return {
          semanticId: createSemanticId(activePlane, 'circle', 'base_circle'),
          highlight: null,
        };
      }
    }

    return null;
  };

  // Pointer Interaction Handlers (Unified Pointer Events with setPointerCapture & pointercancel)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerDownScreenRef.current = { x: e.clientX, y: e.clientY };

    const gestureInfo = registerPointerDown(
      pointerSessionRef.current,
      e.pointerId,
      e.clientX,
      e.clientY,
      canvasRef.current
    );

    // If a second touch finger arrived, transition cleanly to 2-finger pinch zoom/pan
    if (gestureInfo.didStartPinch) {
      if (draggingMode === 'vertex' || draggingMode === 'rotate' || draggingMode === 'schoolPoint') {
        onDragCommit?.();
      }
      setDraggingMode(null);
      setActiveVertex(null);
      setActiveSchoolPointId(null);
      panLastClientRef.current = null;
      return;
    }

    // Middle-click or Alt+drag ALWAYS pans the viewport without mutating geometry
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      setDraggingMode('pan');
      panLastClientRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // In School Mode with drawing tools other than 'select'
    if (schoolMode && activeTool !== 'select') {
      const modelPos = viewportScreenToModel({ x, y }, transform);

      // Hit testing for erase tool or smart targets
      let hitTarget: { type: 'point' | 'segment' | 'line' | 'circle'; id: string } | undefined;
      if (activeTool === 'erase') {
        hitTarget = findRemovableObjectAtScreen(
          x,
          y,
          schoolState,
          transform.centerX,
          transform.centerY,
          transform.renderRadius,
          transform.R,
          transform.rotationRad
        );
      } else if (activeTool === 'angle_bisector' && smartTargets && schoolState) {
        for (const t of smartTargets) {
          const pt = schoolState.points[t.vertexPointId];
          if (pt) {
            const sp = viewportModelToScreen(pt, transform);
            if (Math.hypot(sp.x - x, sp.y - y) < 24) {
              hitTarget = { type: 'point', id: t.targetId };
              break;
            }
          }
        }
      }

      onSchoolPointerDown?.(modelPos, { x, y }, hitTarget, transform.pixelsPerModelUnit);
      return;
    }

    // 1. Check if clicking on the Outer Rotation Knob or Rotation Ring
    const distToKnob = Math.hypot(knobPos.x - x, knobPos.y - y);
    const distToCenter = Math.hypot(x - centerX, y - centerY);

    if (distToKnob < 24 || (distToCenter >= protractorRadius + 10 && distToCenter <= rotationRingRadius + 22)) {
      onDragStart?.();
      setDraggingMode('rotate');
      const startAngle = Math.atan2(y - centerY, x - centerX) * (180 / Math.PI);
      setRotateStartAngle(startAngle);
      setInitialRotationOnDrag(rotationDeg);
      return;
    }

    // 2. Check User Points in School Mode when SELECT is active
    if (schoolMode && schoolState && activeTool === 'select' && effectiveLayerState.constructionGeometry) {
      for (const [pId, pt] of Object.entries(schoolState.points)) {
        if (pt.isBaseVertex) continue;
        const sp = viewportModelToScreen(pt, transform);
        if (Math.hypot(sp.x - x, sp.y - y) < 16) {
          onDragStart?.();
          setDraggingMode('schoolPoint');
          setActiveSchoolPointId(pId);
          onSelectSemanticId?.(createSemanticId(activePlane, 'point', pId), 'canvas');
          return;
        }
      }
    }

    // 3. Check Vertices A, B, C (only when basicGeometry is visible)
    if (effectiveLayerState.basicGeometry) {
      const vList: { id: VertexId; pos: { x: number; y: number } }[] = [
        { id: 'A', pos: posA },
        { id: 'B', pos: posB },
        { id: 'C', pos: posC },
      ];

      let closest: VertexId | null = null;
      let minDist = Infinity;
      vList.forEach(({ id, pos }) => {
        const d = Math.hypot(pos.x - x, pos.y - y);
        if (d < 35 && d < minDist) {
          minDist = d;
          closest = id;
        }
      });

      if (closest) {
        onDragStart?.();
        setDraggingMode('vertex');
        setActiveVertex(closest);
        onHoverHighlight({ type: 'vertex', id: closest });
        onSelectSemanticId?.(createSemanticId(activePlane, 'vertex', closest), 'canvas');
        return;
      }
    }

    // 4. Empty canvas drag -> Pan viewport (never mutates GeometryState)
    if (e.button === 0) {
      setDraggingMode('pan');
      panLastClientRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dx = x - centerX;
    const dy = y - centerY;

    const moveRes = updatePointerMove(
      pointerSessionRef.current,
      e.pointerId,
      e.clientX,
      e.clientY,
      rect.left,
      rect.top,
      effectiveViewport,
      dimensions,
      safePropR,
      rotationRad
    );
    if (moveRes.handledAsPinch && moveRes.nextViewport) {
      updateViewport(moveRes.nextViewport);
      return;
    }

    if (draggingMode === 'pan' && panLastClientRef.current) {
      const panDx = e.clientX - panLastClientRef.current.x;
      const panDy = e.clientY - panLastClientRef.current.y;
      panLastClientRef.current = { x: e.clientX, y: e.clientY };
      updateViewport((curr) => panViewport(curr, panDx, panDy));
      return;
    }

    if (schoolMode && activeTool !== 'select') {
      const modelPos = viewportScreenToModel({ x, y }, transform);
      if (activeTool === 'erase') {
        const target = findRemovableObjectAtScreen(
          x,
          y,
          schoolState,
          transform.centerX,
          transform.centerY,
          transform.renderRadius,
          transform.R,
          transform.rotationRad
        );
        setHoverEraserTarget(target || null);
      } else if (hoverEraserTarget) {
        setHoverEraserTarget(null);
      }
      onSchoolPointerMove?.(modelPos, { x, y }, transform.pixelsPerModelUnit);
      return;
    }

    if (draggingMode === 'schoolPoint' && activeSchoolPointId) {
      const modelPos = viewportScreenToModel({ x, y }, transform);
      onMoveSchoolPoint?.(activeSchoolPointId, modelPos);
      return;
    }

    if (draggingMode === 'rotate') {
      // Rotating entire configuration around center O
      const currentAngle = Math.atan2(dy, dx) * (180 / Math.PI);
      const deltaAngle = currentAngle - rotateStartAngle;
      let newRotation = (initialRotationOnDrag + deltaAngle) % 360;
      if (newRotation < 0) newRotation += 360;
      onChangeRotation(Math.round(newRotation));
      return;
    }

    if (draggingMode === 'vertex' && activeVertex) {
      // Moving individual vertex along circumference (works even outside canvas bounds via pointer capture)
      const screenAngle = Math.atan2(dy, dx);
      // Subtract rotation angle so intrinsic pointsU is invariant under rotation!
      let angleWithoutRotation = screenAngle - rotationRad;
      if (angleWithoutRotation < 0) angleWithoutRotation += 2 * Math.PI;
      const newU = normalizeU(angleWithoutRotation / (2 * Math.PI));

      onChangePoints({
        ...pointsU,
        [activeVertex]: newU,
      });
      return;
    }

    // Hover detection (Unified via hitTestCanvasEntity)
    const hit = hitTestCanvasEntity(x, y);
    if (hit) {
      if (hit.highlight) {
        onHoverHighlight(hit.highlight);
      } else {
        onHoverHighlight(null);
      }
      onHoverSemanticId?.(hit.semanticId, 'canvas');
      return;
    }

    onHoverHighlight(null);
    onHoverSemanticId?.(null, 'canvas');
  };

  const finalizeCanvasPointer = (
    e: React.PointerEvent<HTMLCanvasElement>,
    reason: 'up' | 'cancel'
  ) => {
    const finishRes = finishPointerInteraction(
      pointerSessionRef.current,
      e.pointerId,
      reason,
      canvasRef.current
    );

    if (finishRes.remainingPointers === 0) {
      if (
        reason === 'up' &&
        draggingMode === 'pan' &&
        pointerDownScreenRef.current &&
        canvasRef.current
      ) {
        const moveDist = Math.hypot(
          e.clientX - pointerDownScreenRef.current.x,
          e.clientY - pointerDownScreenRef.current.y
        );
        if (moveDist < 5) {
          const rect = canvasRef.current.getBoundingClientRect();
          const hit = hitTestCanvasEntity(e.clientX - rect.left, e.clientY - rect.top);
          onSelectSemanticId?.(hit ? hit.semanticId : null, 'canvas');
        }
      }

      if (schoolMode && activeTool !== 'select') {
        onSchoolPointerUp?.();
      }
      if (
        draggingMode === 'vertex' ||
        draggingMode === 'rotate' ||
        draggingMode === 'schoolPoint'
      ) {
        onDragCommit?.();
      }
      setDraggingMode(null);
      setActiveVertex(null);
      setActiveSchoolPointId(null);
      panLastClientRef.current = null;
      pointerDownScreenRef.current = null;
    }
  };

  const handleCanvasPointerLeave = () => {
    // Only clear hover highlight when idle; captured drags continue smoothly outside canvas bounds
    if (!draggingMode && pointerSessionRef.current.pointers.size === 0) {
      onHoverHighlight(null);
      onHoverSemanticId?.(null, 'canvas');
    }
  };

  const handleZoomByFactor = (factor: number) => {
    updateViewport((curr) =>
      zoomViewportAtScreenPoint(
        curr,
        dimensions,
        safePropR,
        rotationRad,
        { x: dimensions.width / 2, y: dimensions.height / 2 },
        factor
      )
    );
  };

  const handleResetViewport = () => {
    updateViewport(DEFAULT_VIEWPORT_STATE);
  };

  const handleAutoFit = () => {
    const extra = overlayEnabled ? [overlayPlane1State, overlayPlane2State] : undefined;
    updateViewport(
      computeAutoFitViewport(schoolState, dimensions, rotationRad, {
        extraStates: extra,
      })
    );
  };


  return (
    <div
      ref={containerRef}
      id="canvasContainer"
      className="relative flex flex-col items-center justify-between w-full h-full select-none"
    >
      {/* Top Toolbar: Legend, Protractor & Arc Toggles */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-1 pb-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Radius & Diameter in dual units (mm primary, px secondary) */}
          <div className="flex items-center gap-1.5 text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
            <span className="font-semibold text-slate-900">
              R = {(safePropR * scale).toFixed(1)} {t('common.mm')}{' '}
              <span className="font-mono text-[10px] text-slate-400 font-normal">({Math.round(safePropR)} {t('common.px')})</span>
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-semibold text-slate-900">
              D = {(2 * safePropR * scale).toFixed(1)} {t('common.mm')}{' '}
              <span className="font-mono text-[10px] text-slate-400 font-normal">({Math.round(2 * safePropR)} {t('common.px')})</span>
            </span>
            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded border border-indigo-100 font-mono">
              D = 2R
            </span>
          </div>

          {/* Educational Scale Badge */}
          <div
            id="educationalScaleBadge"
            title={t('canvas.scaleTooltip')}
            className="flex items-center gap-1.5 text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 shadow-2xs"
          >
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">{t('canvas.scaleLabel')}:</span>
            <span className="font-bold text-indigo-700 font-mono text-xs">
              1 px = {scale} {t('common.mm')}
            </span>
            <span className="text-[10px] text-slate-500 font-medium">({t('canvas.scaleEducational')})</span>

            {/* Optional Scale Selector (1:0.5, 1:1, 1:2) */}
            {onChangeScale && (
              <div className="flex items-center gap-0.5 ml-1 border-l border-slate-200 pl-1.5">
                {[0.5, 1, 2].map((sVal) => (
                  <button
                    key={sVal}
                    onClick={() => onChangeScale(sVal)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition cursor-pointer ${
                      scale === sVal
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {sVal}×
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {/* Scale Mode Selector: DEGREES vs RADIANS vs FRACTIONS */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
            <button
              id="scaleModeDegreesBtn"
              onClick={() => onChangeScaleMode('degrees')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                scaleMode === 'degrees'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('canvas.modeDegrees')}
            </button>
            <button
              id="scaleModeRadiansBtn"
              onClick={() => onChangeScaleMode('radians')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                scaleMode === 'radians'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('canvas.modeRadians')}
            </button>
            <button
              id="scaleModeFractionsBtn"
              onClick={() => onChangeScaleMode('fractions')}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                scaleMode === 'fractions'
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('canvas.modeFractions')}
            </button>
          </div>

          <button
            id="toggleProtractorBtn"
            onClick={() => setShowProtractor(!showProtractor)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
              showProtractor
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-xs'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t('canvas.protractor')} {showProtractor ? 'ON' : 'OFF'}
          </button>

          <button
            id="toggleRadiiBtn"
            onClick={() => setShowRadii(!showRadii)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
              showRadii
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-xs'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t('canvas.radii')} {showRadii ? 'ON' : 'OFF'}
          </button>

          {/* Adaptive Cartesian Grid Control: AUTO / MANUAL (+ Step) / OFF */}
          <div
            id="cartesianGridControls"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs"
          >
            <span
              className="pl-1.5 pr-0.5 text-[10px] font-semibold text-slate-500 flex items-center gap-1 select-none"
              title={
                effectiveGridState.mode === 'auto'
                  ? t('canvas.gridCurrentStep', {
                      step: formatGridCoordinate(gridPlan.renderStep, gridPlan.renderStep),
                    })
                  : undefined
              }
            >
              <Grid3x3 className="w-3 h-3 text-slate-400" />
              <span className="hidden xl:inline">{t('canvas.gridLabel')}</span>
            </span>
            {(['auto', 'manual', 'off'] as CartesianGridMode[]).map((gMode) => {
              const isSelected = effectiveGridState.mode === gMode;
              const labelKey =
                gMode === 'auto'
                  ? 'canvas.gridAuto'
                  : gMode === 'manual'
                  ? 'canvas.gridManual'
                  : 'canvas.gridOff';
              const titleKey =
                gMode === 'auto'
                  ? 'canvas.gridAutoTitle'
                  : gMode === 'manual'
                  ? 'canvas.gridManualTitle'
                  : 'canvas.gridOffTitle';
              return (
                <button
                  key={gMode}
                  id={`gridMode${gMode.charAt(0).toUpperCase() + gMode.slice(1)}Btn`}
                  type="button"
                  aria-pressed={isSelected}
                  title={t(titleKey)}
                  onClick={() => updateGridState((curr) => ({ ...curr, mode: gMode }))}
                  className={`px-1.5 py-1 rounded-md text-[10px] font-bold transition focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer ${
                    isSelected
                      ? gMode === 'off'
                        ? 'bg-slate-700 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {t(labelKey)}
                </button>
              );
            })}
            {effectiveGridState.mode === 'manual' && (
              <input
                id="gridManualStepInput"
                type="number"
                min="0.0001"
                step="any"
                value={manualStepDraft}
                aria-label={t('canvas.gridStepTitle')}
                title={t('canvas.gridStepTitle')}
                placeholder={t('canvas.gridStepPlaceholder')}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    const parsed = Number(manualStepDraft);
                    const sanitized = sanitizeManualGridStep(parsed, effectiveGridState.manualStep);
                    setManualStepDraft(String(sanitized));
                    updateGridState((curr) => ({ ...curr, manualStep: sanitized }));
                  }
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualStepDraft(val);
                  const parsed = Number(val);
                  if (Number.isFinite(parsed) && parsed > 0) {
                    const sanitized = sanitizeManualGridStep(parsed, effectiveGridState.manualStep);
                    updateGridState((curr) => ({ ...curr, manualStep: sanitized }));
                  }
                }}
                onBlur={() => {
                  const parsed = Number(manualStepDraft);
                  const sanitized = sanitizeManualGridStep(parsed, effectiveGridState.manualStep);
                  setManualStepDraft(String(sanitized));
                  updateGridState((curr) => ({ ...curr, manualStep: sanitized }));
                }}
                className="w-14 px-1.5 py-0.5 mx-0.5 text-[11px] font-mono tabular-nums text-slate-800 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-indigo-500"
              />
            )}
            {effectiveGridState.mode === 'auto' && (
              <span className="pr-1.5 pl-0.5 text-[10px] font-mono tabular-nums text-slate-500">
                {formatGridCoordinate(gridPlan.renderStep, gridPlan.renderStep)}
              </span>
            )}
          </div>

          {/* Circular Research Grid Control (STG-4): ON / OFF + Unit Toggle */}
          <div
            id="circularGridControls"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs"
          >
            <span
              className="pl-1.5 pr-0.5 text-[10px] font-semibold text-slate-500 flex items-center gap-1 select-none"
              title="Circular Research Grid (STG-4)"
            >
              <Compass className="w-3 h-3 text-indigo-500" />
              <span className="hidden xl:inline">Circular</span>
            </span>
            <button
              id="circularGridToggleBtn"
              type="button"
              aria-pressed={effectiveCircularGridState.mode === 'on'}
              onClick={() =>
                updateCircularGridState((curr) => ({
                  ...curr,
                  mode: curr.mode === 'on' ? 'off' : 'on',
                }))
              }
              className={`px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer ${
                effectiveCircularGridState.mode === 'on'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {effectiveCircularGridState.mode === 'on' ? 'ON' : 'OFF'}
            </button>
            {effectiveCircularGridState.mode === 'on' && (
              <button
                id="circularGridUnitToggleBtn"
                type="button"
                title="Toggle Angle Unit (Degrees / Radians)"
                onClick={() =>
                  updateCircularGridState((curr) => ({
                    ...curr,
                    angleUnit: curr.angleUnit === 'degrees' ? 'radians' : 'degrees',
                  }))
                }
                className="px-1.5 py-1 rounded-md text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
              >
                {effectiveCircularGridState.angleUnit === 'degrees' ? '°' : 'rad'}
              </button>
            )}
          </div>

          {/* Semantic Layers Control Widget (STG-3) */}
          <div className="relative inline-block">
            <button
              id="layersMenuBtn"
              type="button"
              onClick={() => setShowLayersMenu(!showLayersMenu)}
              aria-expanded={showLayersMenu}
              title={t('layers.title')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                showLayersMenu || effectiveLayerState.activePreset !== 'FULL'
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <LayersIcon className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t('layers.title')}</span>
              <span className="text-[10px] font-mono px-1 py-0.2 bg-indigo-100 text-indigo-800 rounded">
                {effectiveLayerState.activePreset}
              </span>
            </button>

            {showLayersMenu && (
              <div
                id="layersPopover"
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-2 z-30 w-72 rounded-xl bg-white border border-slate-200 shadow-xl p-3 flex flex-col gap-3 text-xs"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 font-bold text-slate-800">
                  <span>{t('layers.title')}</span>
                  <button
                    type="button"
                    onClick={() => setShowLayersMenu(false)}
                    className="text-slate-400 hover:text-slate-700 text-xs font-medium cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* Presets Row */}
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Пресеты:</span>
                  <div className="grid grid-cols-4 gap-1">
                    {(['BASIC', 'CONSTRUCTION', 'ANALYSIS', 'FULL'] as LayerPreset[]).map((preset) => {
                      const active = effectiveLayerState.activePreset === preset;
                      const label =
                        preset === 'BASIC'
                          ? t('layers.presetBasic')
                          : preset === 'CONSTRUCTION'
                          ? t('layers.presetConstruction')
                          : preset === 'ANALYSIS'
                          ? t('layers.presetAnalysis')
                          : t('layers.presetFull');
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateLayerState(applyLayerPreset(effectiveLayerState, preset))}
                          className={`py-1 rounded text-[10px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Individual Group Checkboxes */}
                <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-100">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Группы объектов:</span>
                  {SEMANTIC_LAYER_GROUPS.map((group) => {
                    const isChecked = Boolean((effectiveLayerState as any)[group.id]);
                    return (
                      <label
                        key={group.key}
                        className="flex items-start gap-2 p-1.5 rounded hover:bg-slate-50 cursor-pointer transition"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => updateLayerState((curr) => toggleSemanticLayer(curr, group.key))}
                          className="mt-0.5 accent-indigo-600 cursor-pointer rounded"
                        />
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-800">{t(group.titleKey)}</span>
                          <span className="text-[10px] text-slate-400">{t(group.descKey)}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Canvas Visual Stage (fills actual viewport proportions) */}
      <div
        ref={stageWrapperRef}
        className="relative flex-1 min-h-[320px] w-full rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden"
      >
        <canvas
          id="interactiveCanvas"
          ref={canvasRef}
          style={{ width: `${dimensions.width}px`, height: `${dimensions.height}px` }}
          className={`block w-full h-full touch-none ${
            draggingMode === 'pan'
              ? 'cursor-grabbing'
              : activeTool === 'erase'
              ? 'cursor-crosshair'
              : activeTool === 'select' || !schoolMode
              ? 'cursor-grab active:cursor-grabbing'
              : 'cursor-crosshair'
          }`}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={(e) => finalizeCanvasPointer(e, 'up')}
          onPointerCancel={(e) => finalizeCanvasPointer(e, 'cancel')}
          onPointerLeave={handleCanvasPointerLeave}
          onContextMenu={(e) => {
            if (draggingMode === 'pan') e.preventDefault();
          }}
        />

        {/* Viewport Navigation Controls (Top-Right): Zoom, Reset, AutoFit */}
        <div
          id="viewportControls"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-3 right-3 z-20 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-xs backdrop-blur-xs"
        >
          <button
            id="zoomOutBtn"
            type="button"
            onClick={() => handleZoomByFactor(1 / 1.25)}
            title={t('canvas.viewportZoomOut')}
            aria-label={t('canvas.viewportZoomOut')}
            className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            id="resetViewportBtn"
            type="button"
            onClick={handleResetViewport}
            title={t('canvas.viewportReset')}
            aria-label={t('canvas.viewportReset')}
            className="px-2 py-1 rounded-md text-[11px] font-mono tabular-nums font-semibold text-slate-700 hover:text-indigo-700 hover:bg-slate-100 transition focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer"
          >
            {Math.round(effectiveViewport.zoom * 100)}%
          </button>
          <button
            id="zoomInBtn"
            type="button"
            onClick={() => handleZoomByFactor(1.25)}
            title={t('canvas.viewportZoomIn')}
            aria-label={t('canvas.viewportZoomIn')}
            className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-slate-200 mx-0.5" aria-hidden="true" />
          <button
            id="autoFitBtn"
            type="button"
            onClick={handleAutoFit}
            title={t('canvas.viewportAutoFit')}
            aria-label={t('canvas.viewportAutoFit')}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-slate-700 hover:text-indigo-700 hover:bg-indigo-50 transition focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span>{t('canvas.viewportAutoFitLabel')}</span>
          </button>
        </div>

        {/* Visual Badge for 1 RADIAN */}
        {effectiveLayerState.angularAnalytics && (isNearOneRadian || isRadianRatioActive) && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center animate-bounce">
            <div className="bg-emerald-600 text-white font-black px-4 py-1.5 rounded-xl shadow-lg border-2 border-emerald-300 text-xs flex items-center gap-2">
              <span className="text-base">🎯</span>
              <span>{t('canvas.oneRadianTitle')}</span>
              <span className="bg-emerald-800/80 px-2 py-0.5 rounded text-[11px] font-mono">
                s = R = {(safePropR * scale).toFixed(1)} {t('common.mm')}
              </span>
            </div>
            <span className="text-[10px] text-emerald-950 font-bold bg-emerald-100/95 px-3 py-0.5 rounded-full mt-1 border border-emerald-300 shadow-xs">
              {t('canvas.oneRadianDetail', {
                deg: arcDegAB.toFixed(1),
                rad: arcRadAB.toFixed(2),
                ratio: arcRadAB.toFixed(2),
              })}
            </span>
          </div>
        )}

        {/* Visual Badge for PI RATIO */}
        {effectiveLayerState.angularAnalytics && isPiRatioActive && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center">
            <div className="bg-indigo-600 text-white font-black px-4 py-1.5 rounded-xl shadow-lg border-2 border-indigo-300 text-xs flex items-center gap-2">
              <span className="text-base">⭕</span>
              <span>{t('canvas.piRatioTitle')}</span>
            </div>
            <span className="text-[10px] text-indigo-950 font-bold bg-indigo-100/95 px-3 py-0.5 rounded-full mt-1 border border-indigo-300 shadow-xs">
              {t('canvas.piRatioDetail', {
                c: (2 * Math.PI * safePropR * scale).toFixed(1),
                mm: t('common.mm'),
                d: (2 * safePropR * scale).toFixed(1),
              })}
            </span>
          </div>
        )}

        {/* Center Position Notification Badge */}
        {effectiveLayerState.annotations && (
          <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none">
            <div
              id="centerStatusBadge"
              className={`text-xs px-2.5 py-1 rounded-lg backdrop-blur-md border font-semibold transition-all shadow-xs ${
                engineResult.classification === 'degenerate'
                  ? 'bg-rose-50/95 text-rose-800 border-rose-200'
                  : engineResult.classification === 'right'
                  ? 'bg-emerald-50/95 text-emerald-800 border-emerald-200'
                  : engineResult.classification === 'obtuse'
                  ? 'bg-amber-50/95 text-amber-800 border-amber-200'
                  : 'bg-indigo-50/95 text-indigo-800 border-indigo-200'
              }`}
            >
              {engineResult.classification === 'degenerate' && t('canvas.centerDegenerate')}
              {engineResult.classification === 'right' && t('canvas.centerRight')}
              {engineResult.classification === 'acute' && t('canvas.centerAcute')}
              {engineResult.classification === 'obtuse' && t('canvas.centerObtuse')}
            </div>
          </div>
        )}

        {/* Bottom-Right Hint: Pan, Zoom & Rotate Disc */}
        {effectiveLayerState.annotations && (
          <div className="absolute bottom-3 right-3 pointer-events-none hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 bg-white/90 border border-slate-200 px-2.5 py-1 rounded-lg shadow-xs font-medium">
            <Compass className="w-3.5 h-3.5 text-indigo-600" />
            <span>{t('canvas.viewportPanHint')}</span>
          </div>
        )}

        {/* Floating Arc Pills (Projected through unified ViewportTransform along sorted cyclic arcs) */}
        {effectiveLayerState.angularAnalytics && showArcLabels && (
          <div className="absolute inset-0 pointer-events-none">
            {(() => {
              const arcMidpointsU = computeSortedArcMidpointsU(geo.sorted);
              return Object.entries(geo.arcs).map(([key, arc]) => {
                const midU = arcMidpointsU[key as 'AB' | 'BC' | 'CA'];
                const pillScreenPos = viewportCircleParamToScreen(midU, safePropR * 0.96, transform);
                const pillX = pillScreenPos.x;
                const pillY = pillScreenPos.y;

              const isArcMatch = (hl: ActiveHighlight) =>
                (hl?.type === 'arc' && hl.id === key) ||
                (hl?.type === 'side' && hl.id === key) ||
                (hl?.type === 'vertex' && hl.id === arc.oppositeVertexId);
              const isArcSelectedExact =
                selectedInPlane?.kind === 'arc' && selectedInPlane.localKey === key;
              const isHighlighted =
                isArcMatch(activeHighlight) || isArcMatch(canvasSelectionHighlight);

              const colorClasses =
                key === 'CA'
                  ? 'border-blue-200 text-blue-700 bg-white/95'
                  : key === 'AB'
                  ? 'border-emerald-200 text-emerald-700 bg-white/95'
                  : 'border-amber-200 text-amber-700 bg-white/95';

              const arcFractionData = formatArcFraction(arc.fraction);
              const displayText =
                scaleMode === 'radians'
                  ? `${(arc.fraction * 2 * Math.PI).toFixed(2)} ${t('canvas.radShort')} (${Math.round(arc.deg)}°)`
                  : scaleMode === 'fractions'
                  ? `${arcFractionData.fractionStr} ${t('canvas.circleShort')} (${Math.round(arc.deg)}°)`
                  : `${Math.round(arc.deg)}° (${arcFractionData.fractionStr})`;

              return (
                <div
                  key={key}
                  data-semantic-id={createSemanticId(activePlane, 'arc', key)}
                  style={{
                    left: `${pillX}px`,
                    top: `${pillY}px`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute pointer-events-auto cursor-pointer text-[10px] px-2.5 py-1 rounded-md font-bold border transition-transform shadow-xs ${colorClasses} ${
                    isArcSelectedExact
                      ? 'scale-110 ring-2 ring-indigo-600 shadow-md z-10'
                      : isHighlighted
                      ? 'scale-110 ring-2 ring-indigo-500/80 shadow-md z-10'
                      : 'hover:scale-105'
                  }`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSemanticId?.(
                      createSemanticId(activePlane, 'arc', key),
                      'canvas'
                    );
                  }}
                  onMouseEnter={() => {
                    onHoverHighlight({ type: 'arc', id: key as 'AB' | 'BC' | 'CA' });
                    onHoverSemanticId?.(createSemanticId(activePlane, 'arc', key), 'canvas');
                  }}
                  onMouseLeave={() => {
                    onHoverHighlight(null);
                    onHoverSemanticId?.(null, 'canvas');
                  }}
                >
                  <span
                    className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                    style={{ backgroundColor: arc.color }}
                  ></span>
                  {arc.label}: {displayText}
                </div>
              );
              });
            })()}
          </div>
        )}
      </div>

      {/* Rotation Control Toolbar & Pedagogical Invariance Notice */}
      <div className="w-full mt-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Rotation Degrees & Quick Steps */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-indigo-600" />
              {t('canvas.rotation')}:
            </span>
            <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
              {rotationDeg}°
            </span>

            <button
              id="rotateCcwBtn"
              onClick={() => onChangeRotation((rotationDeg - 15 + 360) % 360)}
              title={t('canvas.rotateCcwTooltip')}
              className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 rounded border border-slate-200 text-xs flex items-center gap-1 font-medium transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> -15°
            </button>
            <button
              id="rotateCwBtn"
              onClick={() => onChangeRotation((rotationDeg + 15) % 360)}
              title={t('canvas.rotateCwTooltip')}
              className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 rounded border border-slate-200 text-xs flex items-center gap-1 font-medium transition cursor-pointer"
            >
              <RotateCw className="w-3 h-3" /> +15°
            </button>
            {rotationDeg !== 0 && (
              <button
                id="resetRotationBtn"
                onClick={() => onChangeRotation(0)}
                className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded border border-indigo-200 text-xs font-semibold transition cursor-pointer"
              >
                {t('canvas.reset0')}
              </button>
            )}
          </div>

          {/* Slider for smooth rotation */}
          <div className="flex items-center gap-2 flex-1 max-w-[200px]">
            <input
              id="rotationSlider"
              type="range"
              min="0"
              max="359"
              value={rotationDeg}
              onChange={(e) => onChangeRotation(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg appearance-none"
            />
          </div>
        </div>

        {/* Pedagogical Principle Banner: ROTATE ≠ MOVE VERTICES */}
        <div className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-1 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-1 shadow-2xs">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              <strong>ROTATION:</strong> {t('canvas.rotationNotice', { deg: rotationDeg })}
            </span>
          </div>
          <span className="text-[10px] text-slate-400 font-medium">{t('canvas.rotationHint')}</span>
        </div>
      </div>
    </div>
  );
};
