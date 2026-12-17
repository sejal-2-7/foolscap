/** Says things about a book in plain sentences: on its first page, on the screen and on the command line. */

import { withoutSharing } from '../book/make.js';
import { thickness } from '../print/layout.js';

/**
 * @typedef {import('../book/make.js').Book} Book
 * @typedef {import('../print/layout.js').Layout} Layout
 */

/** The goal of the whole project. */
export const A_REAL_BOOK = 300;

/** @param {number} n @param {string} one @param {string} [many] */
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

/** What happens if nobody makes a mistake. @param {Book} book */
export function tellValue({ game, value }) {
  if (value === 0) return 'If you make no mistake, it is a draw.';
  const boxes = Math.abs(value);
  const by = game.spec.startsWith('dots') ? ` by ${count(boxes, 'box', 'boxes')}` : '';
  return value > 0 ? `You can win${by}, if you make no mistake.` : `The book wins${by}, even if you make no mistake.`;
}

/** @param {Book} book @param {Layout} layout */
export function tellSize({ boards }, { pages }) {
  return `${count(boards.length, 'board')} on ${count(pages, 'page')}, ${thickness(pages)} mm thick.`;
}

/** @param {Book} book */
export function tellSharing(book) {
  const all = withoutSharing(book);
  const times = Math.round(all / book.boards.length);
  return times < 2 ? '' : `If no board were shared, it would take ${all.toLocaleString('en')}: ${times.toLocaleString('en')} times as many.`;
}

/**
 * The first page of the book, line by line.
 * @param {Book} book @param {Layout} layout
 * @param {(text: string, size: number) => boolean} fits
 */
export function coverLines(book, layout, fits) {
  const { game, first, boards } = book;
  const thinking = first === 'reader' ? 'You go first.' : 'The book goes first, and has already made its move.';
  /** @type {{text: string, size: number, bold: boolean, after: number}[]} */
  const lines = [];
  /** @param {string} text @param {number} size @param {boolean} bold @param {number} after */
  const add = (text, size, bold, after) => {
    let line = '';
    for (const word of text.split(' ')) {
      if (line && !fits(`${line} ${word}`, size)) {
        lines.push({ text: line, size, bold, after: 0 });
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    lines.push({ text: line, size, bold, after });
  };
  add(game.title, 22, true, 4);
  add('A book that plays against you', 12, false, 22);
  add('The game', 12, true, 2);
  for (const rule of game.rules) add(rule, 10.5, false, 4);
  add(`${thinking} ${tellValue(book)}`, 10.5, false, 16);
  add('How to play', 12, true, 2);
  add('Choose a move. The number on it tells you which board to turn to. The book has already answered there.', 10.5, false, 4);
  add('If a move says "win", "draw" or "loss", it ends the game.', 10.5, false, 16);
  add(`There are ${count(boards.length, 'board')} on ${count(layout.pages, 'page')}. The numbers at the bottom of each page say which ones it has.`, 10.5, false, 16);
  add('Start at number 1.', 14, true, 0);
  return lines;
}
