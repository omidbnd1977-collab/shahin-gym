// Preserve all 192 frames of the original 8-second, 24fps clip in their
// original order. Sheets let the browser scrub without media seeks.
export const FLIGHT_WIDTH = 1120;
export const FLIGHT_HEIGHT = 630;
export const FLIGHT_FRAMES = 192;
export const FRAMES_PER_SHEET = 12;
export const SHEET_COUNT = FLIGHT_FRAMES / FRAMES_PER_SHEET;

export function scrollProgress(scrollY: number, stageTop: number, stageHeight: number, stickyHeight: number) {
  // The hero is the first section. Start with the first downward movement,
  // and reach the final frame exactly where the sticky section releases.
  const end = Math.max(1, stageTop + stageHeight - stickyHeight);
  return Math.min(1, Math.max(0, scrollY / end));
}

export function frameAt(progress: number) {
  return Math.round(Math.min(1, Math.max(0, progress)) * (FLIGHT_FRAMES - 1));
}

export function sheetTile(frame: number) {
  const f = Math.max(0, Math.min(FLIGHT_FRAMES - 1, Math.round(frame)));
  const tile = f % FRAMES_PER_SHEET;
  return { sheet: Math.floor(f / FRAMES_PER_SHEET), x: (tile % 3) * FLIGHT_WIDTH, y: Math.floor(tile / 3) * FLIGHT_HEIGHT };
}

export function previewTile(frame: number) {
  const i = Math.max(0, Math.min(63, Math.round(frame / 3)));
  return { x: (i % 8) * 320, y: Math.floor(i / 8) * 180 };
}
