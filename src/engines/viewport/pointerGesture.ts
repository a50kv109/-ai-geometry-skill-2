// src/engines/viewport/pointerGesture.ts
// Pure, deterministic pointer capture & multi-touch gesture helper (STG-1D).
// Separates pointer lifecycle, setPointerCapture / releasePointerCapture, pointercancel,
// pinch-to-zoom, and drag-outside-canvas semantics from React DOM rendering for testability.

import {
  ViewportSize,
  ViewportState,
  panViewport,
  zoomViewportAtScreenPoint,
} from './viewportTransform';

export interface ActivePointerEntry {
  pointerId: number;
  clientX: number;
  clientY: number;
}

export interface PointerCaptureTarget {
  setPointerCapture?: (pointerId: number) => void;
  releasePointerCapture?: (pointerId: number) => void;
  hasPointerCapture?: (pointerId: number) => boolean;
}

export interface PointerGestureSession {
  pointers: Map<number, ActivePointerEntry>;
  capturedPointerIds: Set<number>;
  lastPinchDistance: number | null;
  lastPinchMidpoint: { x: number; y: number } | null;
}

export function createPointerGestureSession(): PointerGestureSession {
  return {
    pointers: new Map(),
    capturedPointerIds: new Set(),
    lastPinchDistance: null,
    lastPinchMidpoint: null,
  };
}

/**
 * Safely acquires pointer capture on the target element for drag continuity outside canvas bounds.
 */
export function acquirePointerCapture(
  session: PointerGestureSession,
  target: PointerCaptureTarget | null | undefined,
  pointerId: number
): boolean {
  if (!target || typeof target.setPointerCapture !== 'function') {
    return false;
  }
  try {
    target.setPointerCapture(pointerId);
    session.capturedPointerIds.add(pointerId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely releases pointer capture on pointerup / pointercancel.
 */
export function releaseAcquiredPointerCapture(
  session: PointerGestureSession,
  target: PointerCaptureTarget | null | undefined,
  pointerId: number
): boolean {
  const wasCaptured = session.capturedPointerIds.has(pointerId);
  session.capturedPointerIds.delete(pointerId);
  if (!target || typeof target.releasePointerCapture !== 'function') {
    return wasCaptured;
  }
  try {
    if (typeof target.hasPointerCapture !== 'function' || target.hasPointerCapture(pointerId)) {
      target.releasePointerCapture(pointerId);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers pointerdown in session and initializes pinch state if 2 pointers are active.
 */
export function registerPointerDown(
  session: PointerGestureSession,
  pointerId: number,
  clientX: number,
  clientY: number,
  target?: PointerCaptureTarget | null
): { pointerCount: number; didStartPinch: boolean; captured: boolean } {
  session.pointers.set(pointerId, { pointerId, clientX, clientY });
  const captured = acquirePointerCapture(session, target, pointerId);

  if (session.pointers.size === 2) {
    const pts = Array.from(session.pointers.values());
    const dist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
    session.lastPinchDistance = dist > 1e-6 ? dist : null;
    session.lastPinchMidpoint = {
      x: (pts[0].clientX + pts[1].clientX) / 2,
      y: (pts[0].clientY + pts[1].clientY) / 2,
    };
    return { pointerCount: 2, didStartPinch: true, captured };
  }

  return { pointerCount: session.pointers.size, didStartPinch: false, captured };
}

/**
 * Updates pointer position and computes 2-finger pinch zoom + pan when 2 pointers are active.
 */
export function updatePointerMove(
  session: PointerGestureSession,
  pointerId: number,
  clientX: number,
  clientY: number,
  rectLeft: number,
  rectTop: number,
  viewport: ViewportState,
  size: ViewportSize,
  R: number,
  rotationRad: number
): { handledAsPinch: boolean; nextViewport?: ViewportState } {
  const prev = session.pointers.get(pointerId);
  if (prev) {
    session.pointers.set(pointerId, { pointerId, clientX, clientY });
  }

  if (session.pointers.size === 2 && session.lastPinchDistance && session.lastPinchMidpoint) {
    const pts = Array.from(session.pointers.values());
    const newDist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
    const newMidClient = {
      x: (pts[0].clientX + pts[1].clientX) / 2,
      y: (pts[0].clientY + pts[1].clientY) / 2,
    };

    let nextVp = panViewport(
      viewport,
      newMidClient.x - session.lastPinchMidpoint.x,
      newMidClient.y - session.lastPinchMidpoint.y
    );

    if (newDist > 1e-3 && session.lastPinchDistance > 1e-3) {
      const factor = newDist / session.lastPinchDistance;
      nextVp = zoomViewportAtScreenPoint(
        nextVp,
        size,
        R,
        rotationRad,
        {
          x: newMidClient.x - rectLeft,
          y: newMidClient.y - rectTop,
        },
        factor
      );
    }

    session.lastPinchDistance = newDist > 1e-6 ? newDist : session.lastPinchDistance;
    session.lastPinchMidpoint = newMidClient;

    return { handledAsPinch: true, nextViewport: nextVp };
  }

  return { handledAsPinch: false };
}

/**
 * Handles pointerup or pointercancel, releasing capture and clearing pinch state safely.
 */
export function finishPointerInteraction(
  session: PointerGestureSession,
  pointerId: number,
  reason: 'up' | 'cancel',
  target?: PointerCaptureTarget | null
): { remainingPointers: number; wasCancelled: boolean } {
  session.pointers.delete(pointerId);
  releaseAcquiredPointerCapture(session, target, pointerId);

  if (session.pointers.size < 2) {
    session.lastPinchDistance = null;
    session.lastPinchMidpoint = null;
  }

  return {
    remainingPointers: session.pointers.size,
    wasCancelled: reason === 'cancel',
  };
}
