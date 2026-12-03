export type CreditCoverConfig = {
  artworkId: string;
  cropX: number;
  cropY: number;
  zoom: number;
  updatedAt?: string;
};

export type CreditCoversMap = Record<string, CreditCoverConfig>;

export function clampCrop(value: unknown, fallback = 50): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.min(100, Math.max(0, num)) * 10) / 10;
}

export function clampZoom(value: unknown, fallback = 1): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.min(2.5, Math.max(1, num)) * 100) / 100;
}
