/**
 * The rules once more, written for somebody who only sees the marks on the
 * paper. Nothing here is shared with `src/games`, so a mistake there cannot
 * hide itself.
 *
 * A sheet is the set of marks on a board, such as "cross 0.5 1.5" or
 * "line 1 0.5". Positions are in squares from the top left corner.
 *
 * @typedef {Set<string>} Sheet
 * @typedef {'reader' | 'book' | 'draw'} Winner
 * @typedef {object} Referee
 * @property {Sheet} empty
 * @property {Sheet} furniture                         what is printed on every board
 * @property {(s: Sheet) => string[]} free             where a move can be made, as "x y"
 * @property {(s: Sheet, at: string, by: 'reader' | 'book') => {sheet: Sheet, again: boolean}} move
 * @property {(s: Sheet) => Winner | null} winner
 * @property {(before: Sheet, after: Sheet) => boolean} answered   whether the book could have done this in one turn
 */

/** @param {string} spec @returns {Referee} */
export function refereeFor(spec) {
  const [kind, size = '', need, drop] = spec.split(':');
  const [width = 0, height = 0] = size.split('x').map(Number);
  if (kind === 'line') return lineReferee(width, height, Number(need), drop === 'drop');
  if (kind === 'dots') return dotsReferee(width, height);
  throw new Error(`Nobody knows the rules of "${spec}".`);
}

/** @param {Sheet} a @param {Sheet} b */
const added = (a, b) => ([...a].every((m) => b.has(m)) ? [...b].filter((m) => !a.has(m)) : undefined);

/** @param {number} width @param {number} height @param {number} need @param {boolean} drop @returns {Referee} */
function lineReferee(width, height, need, drop) {
  /** @type {[number, number][]} */
  const squares = [];
  for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) squares.push([x + 0.5, y + 0.5]);
  const furniture = new Set([
    ...Array.from({ length: width + 1 }, (_, x) => `grid ${x} ${height / 2}`),
    ...Array.from({ length: height + 1 }, (_, y) => `grid ${width / 2} ${y}`),
  ]);
  const taken = (/** @type {Sheet} */ s, /** @type {number} */ x, /** @type {number} */ y) => s.has(`cross ${x} ${y}`) || s.has(`ring ${x} ${y}`);
  /** @param {Sheet} s @param {string} mark */
  const hasLine = (s, mark) =>
    squares.some(([x, y]) =>
      [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dx = 0, dy = 0]) => {
        for (let i = 0; i < need; i++) if (!s.has(`${mark} ${x + dx * i} ${y + dy * i}`)) return false;
        return true;
      }),
    );

  /** @type {Referee} */
  const referee = {
    empty: new Set(),
    furniture,
    free: (s) =>
      squares.filter(([x, y]) => !taken(s, x, y) && (!drop || y + 1 > height || taken(s, x, y + 1))).map(([x, y]) => `${x} ${y}`),
    move: (s, at, by) => ({ sheet: new Set([...s, `${by === 'reader' ? 'cross' : 'ring'} ${at}`]), again: false }),
    winner: (s) => (hasLine(s, 'cross') ? 'reader' : hasLine(s, 'ring') ? 'book' : s.size === squares.length ? 'draw' : null),
    answered: (before, after) => {
      const [only, ...others] = added(before, after) ?? [];
      if (!only?.startsWith('ring ') || others.length > 0) return false;
      return referee.free(before).includes(only.slice(5));
    },
  };
  return referee;
}

/** @param {number} width @param {number} height @returns {Referee} */
function dotsReferee(width, height) {
  /** @type {string[]} */
  const lines = [];
  /** @type {string[]} */
  const dots = [];
  /** The middle of each box, and the lines around it. @type {[string, string[]][]} */
  const boxes = [];
  for (let x = 0; x <= width; x++) {
    for (let y = 0; y <= height; y++) {
      dots.push(`dot ${x} ${y}`);
      if (x < width) lines.push(`${x + 0.5} ${y}`);
      if (y < height) lines.push(`${x} ${y + 0.5}`);
      if (x < width && y < height) {
        boxes.push([`${x + 0.5} ${y + 0.5}`, [`${x + 0.5} ${y}`, `${x + 0.5} ${y + 1}`, `${x} ${y + 0.5}`, `${x + 1} ${y + 0.5}`]]);
      }
    }
  }

  /** @type {Referee} */
  const referee = {
    empty: new Set(),
    furniture: new Set(dots),
    free: (s) => lines.filter((l) => !s.has(`line ${l}`)),
    move: (s, at, by) => {
      const sheet = new Set([...s, `line ${at}`]);
      const closed = boxes.filter(([, sides]) => sides.includes(at) && sides.every((l) => sheet.has(`line ${l}`)));
      for (const [middle] of closed) sheet.add(`${by === 'reader' ? 'cross' : 'ring'} ${middle}`);
      return { sheet, again: closed.length > 0 };
    },
    winner: (s) => {
      if (referee.free(s).length > 0) return null;
      let lead = 0;
      for (const mark of s) lead += mark.startsWith('cross') ? 1 : mark.startsWith('ring') ? -1 : 0;
      return lead > 0 ? 'reader' : lead < 0 ? 'book' : 'draw';
    },
    answered: (before, after) => {
      let left = (added(before, after) ?? []).filter((m) => m.startsWith('line ')).map((m) => m.slice(5));
      let sheet = before;
      // Every line but the last has to close a box. Closing one never stops another, so any order will do.
      while (left.length > 0) {
        const closing = left.find((at) => referee.move(sheet, at, 'book').again);
        const next = closing ?? left[0] ?? '';
        if (closing === undefined && left.length > 1) return false;
        const result = referee.move(sheet, next, 'book');
        sheet = result.sheet;
        left = left.filter((l) => l !== next);
        if (left.length === 0 && result.again && !referee.winner(sheet)) return false;
      }
      return sheet.size > before.size && sheet.size === after.size && [...after].every((m) => sheet.has(m));
    },
  };
  return referee;
}
