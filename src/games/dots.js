/**
 * Dots and boxes. Draw one line between two dots. Whoever closes a box writes
 * their mark in it and goes again. Most boxes wins.
 */

import { cross, line, ring } from '../print/ink.js';

/**
 * @typedef {import('./game.js').Player} Player
 * @typedef {import('./game.js').Position & {lines: string, boxes: string}} DotsPosition
 *   Lines are 1 when drawn. Boxes say who closed them.
 */

/**
 * @param {{width: number, height: number}} shape  counted in boxes
 * @returns {import('./game.js').Game<DotsPosition>}
 */
export function dotsGame({ width, height }) {
  // Lines that go across come first, then lines that go down.
  const across = width * (height + 1);
  const total = across + (width + 1) * height;
  const boxCount = width * height;
  /** @param {number} box */
  const sides = (box) => {
    const x = box % width;
    const y = Math.floor(box / width);
    return [box, box + width, across + y * (width + 1) + x, across + y * (width + 1) + x + 1];
  };
  /** @type {number[][]} */
  const boxesOf = Array.from({ length: total }, () => []);
  for (let box = 0; box < boxCount; box++) for (const side of sides(box)) boxesOf[side]?.push(box);

  /** @param {DotsPosition} p @param {number} move */
  const closes = ({ lines }, move) => (boxesOf[move] ?? []).filter((box) => sides(box).every((s) => s === move || lines[s] === '1'));

  /** @param {string} lines @param {string} boxes @param {Player} turn @returns {DotsPosition} */
  const position = (lines, boxes, turn) => {
    /** @type {import('./game.js').Winner | null} */
    let over = null;
    if (!lines.includes('0')) {
      const lead = count(boxes, 'X') - count(boxes, 'O');
      over = lead > 0 ? 'reader' : lead < 0 ? 'book' : 'draw';
    }
    return { lines, boxes, key: `${lines}/${boxes}`, turn, over };
  };

  return {
    spec: `dots:${width}x${height}`,
    title: `Dots and boxes, ${width} by ${height}`,
    rules: [
      'Draw one line between two dots. If it closes a box, the box is yours and you go again.',
      'Your boxes have blue crosses. The book has red rings. Most boxes wins.',
    ],
    width,
    height,
    edge: 0.4,
    start: (first) => position('0'.repeat(total), '.'.repeat(boxCount), first),
    moves: ({ lines }) => [...lines].flatMap((l, i) => (l === '0' ? [i] : [])),
    play: (p, move) => {
      const closed = closes(p, move);
      const mark = p.turn === 'reader' ? 'X' : 'O';
      const boxes = [...p.boxes].map((b, i) => (closed.includes(i) ? mark : b)).join('');
      const lines = `${p.lines.slice(0, move)}1${p.lines.slice(move + 1)}`;
      const other = p.turn === 'reader' ? 'book' : 'reader';
      return position(lines, boxes, closed.length > 0 ? p.turn : other);
    },
    gain: (p, move) => closes(p, move).length * (p.turn === 'reader' ? 1 : -1),
    ahead: (p) => p.lines,
    most: (p) => count(p.boxes, '.'),
    place: (move) =>
      move < across
        ? { x: (move % width) + 0.5, y: Math.floor(move / width) }
        : { x: (move - across) % (width + 1), y: Math.floor((move - across) / (width + 1)) + 0.5 },
    draw: ({ lines, boxes }) => {
      /** @type {import('../print/ink.js').Ink[]} */
      const ink = [];
      [...lines].forEach((drawn, i) => {
        if (drawn !== '1') return;
        const x = i < across ? i % width : (i - across) % (width + 1);
        const y = i < across ? Math.floor(i / width) : Math.floor((i - across) / (width + 1));
        ink.push(i < across ? line('text', x, y, x + 1, y, 0.06) : line('text', x, y, x, y + 1, 0.06));
      });
      [...boxes].forEach((owner, box) => {
        const x = (box % width) + 0.5;
        const y = Math.floor(box / width) + 0.5;
        if (owner === 'X') ink.push(...cross(x, y, 0.2));
        if (owner === 'O') ink.push(...ring(x, y, 0.21));
      });
      for (let y = 0; y <= height; y++) for (let x = 0; x <= width; x++) ink.push({ kind: 'dot', pen: 'text', x, y, r: 0.07 });
      return ink;
    },
  };
}

/** @param {string} text @param {string} letter */
function count(text, letter) {
  let n = 0;
  for (const l of text) if (l === letter) n++;
  return n;
}
