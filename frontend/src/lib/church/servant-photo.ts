import * as impl from "./servant-photo.mjs";

export const PHOTO_ENDPOINT: string = impl.PHOTO_ENDPOINT;
export const PHOTO_ACCEPT: string = impl.PHOTO_ACCEPT;
export const PHOTO_MAX_SIDE: number = impl.PHOTO_MAX_SIDE;
export const photoFields = impl.photoFields as (fullName: string) => Record<string, string>;
export const scaleToFit: (width: number, height: number, max?: number) => { width: number; height: number } = impl.scaleToFit;
export const photoProblem: (file: { type: string; size: number }) => string | null = impl.photoProblem;
