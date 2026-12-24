// The original clip ends on a complete spread-wing eagle. Play its final
// segment backwards so the initially visible eagle approaches on scroll.
export const FLIGHT_WIDTH = 960;
export const FLIGHT_HEIGHT = 540;
export const FLIGHT_COLUMNS = 4;
export const FLIGHT_ROWS = 3;
export const FRAMES_PER_ATLAS = FLIGHT_COLUMNS * FLIGHT_ROWS;
export const FLIGHT_FRAME_COUNT = 57;
export const FLIGHT_ATLAS_COUNT = Math.ceil(FLIGHT_FRAME_COUNT / FRAMES_PER_ATLAS);

export function flightProgress(stageTop: number, stickyTop: number, stageHeight: number, stickyHeight: number) {
  const travel = Math.max(1, stageHeight - stickyHeight);
  return Math.min(1, Math.max(0, (stickyTop - stageTop) / travel));
}

export function flightFrame(progress: number) {
  return Math.round(Math.min(1, Math.max(0, progress)) * (FLIGHT_FRAME_COUNT - 1));
}

export function flightTile(frame: number) {
  const safe = Math.min(FLIGHT_FRAME_COUNT - 1, Math.max(0, Math.round(frame)));
  const tile = safe % FRAMES_PER_ATLAS;
  return {
    atlas: Math.floor(safe / FRAMES_PER_ATLAS),
    x: (tile % FLIGHT_COLUMNS) * FLIGHT_WIDTH,
    y: Math.floor(tile / FLIGHT_COLUMNS) * FLIGHT_HEIGHT,
  };
}
