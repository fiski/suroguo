/** Dark → bright. Must match RAMP in ~/Developer/Blender/scripts/asteroid_09/11b_ascii_map.py. */
export const RAMP = ' .,:;~i?7ISd$';

/** Below this, a pixel is empty space; above it, even unlit rock shows as the second character. */
const FAINT = 0.004;

export function lumaToChar(l: number, ramp = RAMP): string {
  const v = Math.min(Math.max(l, 0), 1);
  let i = Math.min(Math.floor(v * ramp.length), ramp.length - 1);
  if (i === 0 && v > FAINT) i = 1;
  return ramp[i];
}

/** `luma` is bottom-up (WebGL readPixels order); the returned text has the top row first. */
export function frameToText(luma: ArrayLike<number>, cols: number, rows: number, ramp = RAMP): string {
  const lines: string[] = [];
  for (let r = rows - 1; r >= 0; r--) {
    let line = '';
    for (let c = 0; c < cols; c++) line += lumaToChar(luma[r * cols + c], ramp);
    lines.push(line);
  }
  return lines.join('\n');
}

export function gridSize(boxW: number, boxH: number, cellW: number, cellH: number, maxCols = 140): { cols: number; rows: number } {
  const cols = Math.min(Math.max(Math.floor(boxW / cellW), 1), maxCols);
  const rows = Math.max(Math.floor(boxH / cellH), 1);
  return { cols, rows };
}
