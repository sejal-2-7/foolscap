import { dotsGame } from './dots.js';
import { lineGame } from './line.js';

/** Games with a name. Anything else can be asked for by its spec. @type {Record<string, string>} */
export const NAMED = {
  'tic-tac-toe': 'line:3x3:3',
  'three-in-a-row': 'line:4x4:3:drop',
  'four-in-a-row': 'line:4x4:4:drop',
  'wide-four-in-a-row': 'line:5x4:4:drop',
  'dots-and-boxes': 'dots:2x2',
};

/**
 * Makes a game from its name or its spec.
 * @param {string} asked
 * @returns {import('./game.js').Game<any>}
 */
export function gameFor(asked) {
  const spec = Object.hasOwn(NAMED, asked) ? /** @type {string} */ (NAMED[asked]) : asked;
  const row = /^line:(\d{1,2})x(\d{1,2}):(\d{1,2})(:drop)?$/.exec(spec);
  if (row) {
    const [width, height, need] = /** @type {[number, number, number]} */ (row.slice(1, 4).map(Number));
    if (width < 2 || height < 2 || width > 9 || height > 9) throw new Error('A board is 2 to 9 squares wide and high.');
    if (need < 2 || need > Math.max(width, height)) throw new Error(`A line of ${need} does not fit on this board.`);
    return lineGame({ width, height, need, drop: row[4] !== undefined });
  }
  const dots = /^dots:(\d)x(\d)$/.exec(spec);
  if (dots) {
    const [width, height] = /** @type {[number, number]} */ (dots.slice(1, 3).map(Number));
    if (width < 1 || height < 1 || width > 6 || height > 6) throw new Error('Dots and boxes can be 1 to 6 boxes wide and high.');
    return dotsGame({ width, height });
  }
  throw new Error(`There is no game called "${asked}". Use ${Object.keys(NAMED).join(', ')}, or a spec such as line:5x4:4:drop or dots:3x2.`);
}
