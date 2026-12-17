/**
 * Plays every possible game against a printed book, by following the numbers,
 * and complains about the first thing that is not right.
 */

import { ENDINGS, WORDS } from '../print/board.js';
import { readPdf } from './read.js';
import { refereeFor } from './referee.js';

/**
 * @typedef {import('./referee.js').Sheet} Sheet
 * @typedef {import('./referee.js').Winner} Winner
 * @typedef {object} Report
 * @property {string} spec
 * @property {number} boards
 * @property {number} pages
 * @property {number} links
 * @property {bigint} games       different games that can be played
 * @property {Winner} best        the best the reader can get
 * @property {Set<Winner>} results   everything that can happen
 */

/** From the reader's side. @type {Record<Winner, number>} */
const WORTH = { reader: 1, draw: 0, book: -1 };

/** @param {Uint8Array} file @returns {Promise<Report>} */
export async function checkPdf(file) {
  const { spec, first, boards, pages, links } = await readPdf(file);
  const referee = refereeFor(spec);

  /** @param {number} number @returns {{sheet: Sheet, written: Map<string, string>, heading: string}} */
  const open = (number) => {
    const board = boards.get(number);
    if (!board) throw new Error(`There is no board ${number}.`);
    const marks = new Set(board.marks);
    for (const always of referee.furniture) if (!marks.delete(always)) throw new Error(`Board ${number} is missing part of its drawing.`);
    const written = new Map(board.written.map(({ text, x, y }) => [`${Math.round(x * 2) / 2} ${Math.round(y * 2) / 2}`, text]));
    if (written.size !== board.written.length) throw new Error(`Two numbers on board ${number} are in the same place.`);
    return { sheet: marks, written, heading: board.heading };
  };

  const start = open(1).sheet;
  if (first === 'reader' ? start.size > 0 : !referee.answered(referee.empty, start)) throw new Error('The book does not start at the beginning.');

  /** @type {Map<number, {games: bigint, best: Winner}>} */
  const played = new Map();
  /** @type {Set<Winner>} */
  const results = new Set();

  /** @param {number} number @returns {{games: bigint, best: Winner}} */
  const play = (number) => {
    const known = played.get(number);
    if (known) return known;
    const { sheet, written, heading } = open(number);
    const over = referee.winner(sheet);
    if (heading !== (over ? ENDINGS[over] : '')) throw new Error(`Board ${number} should say "${over ? ENDINGS[over] : 'nothing'}" at the top, but says "${heading}".`);
    if (over) {
      if (written.size > 0) throw new Error(`The game is over on board ${number}, but it still has moves.`);
      results.add(over);
      const end = { games: 1n, best: over };
      played.set(number, end);
      return end;
    }

    const free = referee.free(sheet);
    let games = 0n;
    /** @type {Winner} */
    let best = 'book';
    for (const at of free) {
      const text = written.get(at);
      if (text === undefined) throw new Error(`Board ${number} has nothing written on the move at ${at}.`);
      const { sheet: after, again } = referee.move(sheet, at, 'reader');
      const ended = referee.winner(after);
      let result = { games: 1n, best: /** @type {Winner} */ ('draw') };
      if (ended) {
        if (text !== WORDS[ended]) throw new Error(`Board ${number}, move ${at} should say "${WORDS[ended]}", but says "${text}".`);
        results.add(ended);
        result.best = ended;
      } else {
        if (!/^\d+$/.test(text)) throw new Error(`Board ${number}, move ${at} says "${text}", but the game goes on.`);
        const next = open(Number(text)).sheet;
        const fine = again ? next.size === after.size && [...after].every((m) => next.has(m)) : referee.answered(after, next);
        if (!fine) throw new Error(`Board ${number}, move ${at} leads to board ${text}, which cannot come next.`);
        result = play(Number(text));
      }
      games += result.games;
      if (WORTH[result.best] > WORTH[best]) best = result.best;
    }
    if (written.size > free.length) throw new Error(`Board ${number} has a move that is not allowed.`);
    const summary = { games, best };
    played.set(number, summary);
    return summary;
  };

  const { games, best } = play(1);
  checkLinks(boards, links);
  if (played.size !== boards.size) {
    const lost = [...boards.keys()].find((n) => !played.has(n));
    throw new Error(`No game ever gets to board ${lost}.`);
  }
  return { spec, boards: boards.size, pages, links: links.length, games, best, results };
}

/**
 * Somebody reading on a screen clicks the numbers, so every number needs a
 * link that leads to the same board as turning the pages would.
 * @param {Map<number, import('./read.js').PrintedBoard>} boards @param {import('./read.js').Link[]} links
 */
function checkLinks(boards, links) {
  /** @type {Map<string, import('./read.js').Link>} */
  const at = new Map();
  for (const link of links) at.set(`${link.page} ${Math.round(link.x)} ${Math.round(link.y)}`, link);
  /** @param {import('./read.js').Link | undefined} link @param {number} number @param {string} where */
  const leads = (link, number, where) => {
    const board = boards.get(number);
    if (!link) throw new Error(`The number ${number} ${where} has no link.`);
    // The link shows the board from just above its number.
    const above = link.toTop - (board?.top ?? 0);
    if (link.toPage !== board?.page || above < 10 || above > 60) throw new Error(`The link ${where} does not lead to board ${number}.`);
  };
  leads(links.find((l) => l.page === 1), 1, 'on the first page');
  let expected = 1;
  for (const [number, board] of boards) {
    for (const { text, x, y } of board.written) {
      if (!/^\d+$/.test(text)) continue;
      expected++;
      const px = board.left + x * board.square;
      const py = board.top - y * board.square;
      // Rounding can go either way.
      const near = [0, 0.5, -0.5].flatMap((dx) => [0, 0.5, -0.5].map((dy) => at.get(`${board.page} ${Math.round(px + dx)} ${Math.round(py + dy)}`))).find(Boolean);
      leads(near, Number(text), `on board ${number}`);
    }
  }
  if (links.length !== expected) throw new Error(`There are ${links.length} links, but ${expected} numbers.`);
}
