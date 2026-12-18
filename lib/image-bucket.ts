export const IMAGE_ROTATION_MS = 3 * 60 * 60 * 1000;

export function getImageBucket(now: number = Date.now()): number {
  return Math.floor(now / IMAGE_ROTATION_MS);
}

export function msUntilNextBucket(now: number = Date.now()): number {
  return IMAGE_ROTATION_MS - (now % IMAGE_ROTATION_MS);
}
