import * as impl from "./photo-framing.mjs";

type Draw2D = Pick<CanvasRenderingContext2D, "save" | "restore" | "fillRect" | "translate" | "rotate" | "scale" | "drawImage"> & { fillStyle: unknown };

export const FRAME_W: number = impl.FRAME_W;
export const FRAME_H: number = impl.FRAME_H;
export const MAX_ZOOM: number = impl.MAX_ZOOM;
export const MAX_TILT: number = impl.MAX_TILT;
export const minScale: (width: number, height: number, deg: number) => number = impl.minScale;
export const clampOffset: (width: number, height: number, deg: number, zoom: number, ox: number, oy: number) => { ox: number; oy: number } = impl.clampOffset;
export const drawFraming: (
  context: Draw2D, image: CanvasImageSource, width: number, height: number, deg: number, zoom: number, ox: number, oy: number, frameW?: number, frameH?: number,
) => void = impl.drawFraming;
