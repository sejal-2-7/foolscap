/**
 * Games won by making a line: tic-tac-toe, four in a row and everything in
 * between. With `drop`, marks fall to the bottom, as if the board stood up.
 */

import { cross, line, ring } from '../print/ink.js';

/**
 * @typedef {import('./game.js').Player} Player
 * @typedef {import('./game.js').Position & {cells: string}} LinePosition
 */

const READER = 'X';
const BOOK = 'O';
const EMPTY = '.';

/**
 * @param {{width: number, height: number, need: number, drop: boolean}} shape
 * @returns {import('./game.js').Game<LinePosition>}
 */
export function lineGame({ width, height, need, drop }) {
  const size = width * height;
  /** Lines through each square. @type {number[][][]} */
  const through = Array.from({ length: size }, () => []);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (const [dx, dy] of /** @type {const} */ ([[1, 0], [0, 1], [1, 1], [-1, 1]])) {
        const endX = x + dx * (need - 1);
        const endY = y + dy * (need - 1);
        if (endX < 0 || endX >= width || endY >= height) continue;
        const cells = Array.from({ length: need }, (_, i) => (y + dy * i) * width + x + dx * i);
        for (const cell of cells) through[cell]?.push(cells);
      }
    }
  }

  /** @param {LinePosition} p @param {number} move */
  const wins = ({ cells, turn }, move) => {
    const mark = turn === 'reader' ? READER : BOOK;
    return (through[move] ?? []).some((l) => l.every((c) => c === move || cells[c] === mark));
  };

  /** @type {import('./game.js').Game<LinePosition>} */
  const game = {
    spec: `line:${width}x${height}:${need}${drop ? ':drop' : ''}`,
    title: title(width, height, need, drop),
    rules: [
      `You are the blue crosses. Make a line of ${need}: across, down or slanting.`,
      ...(drop ? ['Marks fall down. You can only use the lowest free square of a column.'] : []),
    ],
    width,
    height,
    edge: 0,
    start: (first) => ({ cells: EMPTY.repeat(size), key: EMPTY.repeat(size), turn: first, over: null }),
    moves: ({ cells, over }) => {
      /** @type {number[]} */
      const free = [];
      if (over) return free;
      for (let c = 0; c < size; c++) {
        // Below the lowest row there is nothing, which holds a mark just as well as another mark.
        if (cells[c] === EMPTY && (!drop || cells[c + width] !== EMPTY)) free.push(c);
      }
      return free;
    },
    play: (p, move) => {
      const cells = p.cells.slice(0, move) + (p.turn === 'reader' ? READER : BOOK) + p.cells.slice(move + 1);
      const over = wins(p, move) ? p.turn : cells.includes(EMPTY) ? null : 'draw';
      return { cells, key: cells, turn: p.turn === 'reader' ? 'book' : 'reader', over };
    },
    gain: (p, move) => (wins(p, move) ? (p.turn === 'reader' ? 1 : -1) : 0),
    ahead: (p) => p.cells,
    most: () => 1,
    place: (move) => ({ x: (move % width) + 0.5, y: Math.floor(move / width) + 0.5 }),
    draw: ({ cells }) => {
      const ink = [];
      for (let x = 0; x <= width; x++) ink.push(line('grid', x, 0, x, height, 0.03));
      for (let y = 0; y <= height; y++) ink.push(line('grid', 0, y, width, y, 0.03));
      [...cells].forEach((mark, c) => {
        const { x, y } = game.place(c);
        if (mark === READER) ink.push(...cross(x, y));
        if (mark === BOOK) ink.push(...ring(x, y));
      });
      return ink;
    },
  };
  return game;
}

const NUMBERS = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six'];

/** @param {number} width @param {number} height @param {number} need @param {boolean} drop */
function title(width, height, need, drop) {
  if (width === 3 && height === 3 && need === 3 && !drop) return 'Tic-tac-toe';
  return `${NUMBERS[need] ?? need} in a row, ${width} by ${height}`;
}
