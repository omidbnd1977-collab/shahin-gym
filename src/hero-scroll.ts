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

// Choose a sharp frame, never a blurred substitute. When the exact sheet
// is not decoded yet, retain the closest already displayed/decoded frame.
export function closestSharpFrame(target: number, current: number, availableSheets: Iterable<number>) {
  const desired = Math.max(0, Math.min(FLIGHT_FRAMES - 1, Math.round(target)));
  let best = Math.max(0, Math.min(FLIGHT_FRAMES - 1, Math.round(current)));
  for (const sheet of availableSheets) {
    if (!Number.isInteger(sheet) || sheet < 0 || sheet >= SHEET_COUNT) continue;
    const first = sheet * FRAMES_PER_SHEET;
    const last = first + FRAMES_PER_SHEET - 1;
    const candidate = Math.max(first, Math.min(last, desired));
    if (Math.abs(candidate - desired) < Math.abs(best - desired)) best = candidate;
  }
  return best;
}

export function nearbySheets(index: number, direction: number, phone: boolean) {
  const d = direction < 0 ? -1 : 1;
  return [...new Set([index, index + d, index - d, ...(phone ? [] : [index + d * 2])])]
    .filter(i => i >= 0 && i < SHEET_COUNT);
}

export function sheetDownloadOrder(priority: number[], allowBackground: boolean) {
  const rest = allowBackground ? Array.from({ length: SHEET_COUNT }, (_, i) => i) : [];
  return [...new Set([...priority, ...rest])].filter(i => i >= 0 && i < SHEET_COUNT);
}
