import * as impl from "./viewer-gestures.mjs";

export const MIN_ZOOM: number = impl.MIN_ZOOM;
export const MAX_ZOOM: number = impl.MAX_ZOOM;
export const clampZoom: (scale: number) => number = impl.clampZoom;
export const toggleZoom: (scale: number) => number = impl.toggleZoom;
export const swipeAction: (dx: number, dy: number) => "next" | "prev" | "close" | null = impl.swipeAction;
export const clampPan: (offset: number, scale: number, size: number) => number = impl.clampPan;
export const rescale: (view: { scale: number; x: number; y: number }, scale: number, width: number, height: number) => { scale: number; x: number; y: number } = impl.rescale;
export const afterLift: <G extends { startX: number; startY: number; view: { scale: number; x: number; y: number } }>(gesture: G, point: { x: number; y: number }, view: { scale: number; x: number; y: number }) => G = impl.afterLift;
