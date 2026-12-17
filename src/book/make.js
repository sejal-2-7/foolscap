/**
 * Makes the book: one numbered board for everything the reader can be shown.
 *
 * The book always has its answer ready, so the reader only ever sees boards
 * where it is their turn, or where the game is over. Boards that look the
 * same are printed once, whatever happened before.
 */

import { Solver, TooBig } from './solve.js';

/**
 * @typedef {import('../games/game.js').Position} Position
 * @typedef {import('../games/game.js').Player} Player
 * @typedef {import('../games/game.js').Winner} Winner
 * @typedef {{move: number, to: number} | {move: number, over: Winner}} Choice
 *   A move leads to another board, or ends the game there and then.
 * @typedef {{number: number, position: Position, choices: Choice[]}} Board
 * @typedef {object} Book
 * @property {import('../games/game.js').Game<any>} game
 * @property {Player} first
 * @property {Board[]} boards     number 1 is the first
 * @property {number} value       how much the reader wins by, if both play perfectly
 * @property {number} thought     positions looked at to find the answers
 */

/**
 * @param {import('../games/game.js').Game<any>} game
 * @param {{first?: Player, limit?: number, think?: number}} [options]  limits on the boards printed, and on the positions thought about
 * @returns {Book}
 */
export function makeBook(game, { first = 'reader', limit = 200_000, think } = {}) {
  const solver = new Solver(game, think);
  /** @type {Board[]} */
  const boards = [];
  /** @type {Map<string, number>} */
  const numbers = new Map();

  /** @param {Position} position */
  const numberFor = (position) => {
    const known = numbers.get(position.key);
    if (known !== undefined) return known;
    if (boards.length >= limit) throw new TooBig(`This book needs more than ${limit.toLocaleString('en')} boards, which is too many for now.`);
    const number = boards.length + 1;
    numbers.set(position.key, number);
    boards.push({ number, position, choices: [] });
    return number;
  };

  /** The book goes on until it is the reader's turn again. @param {Position} position */
  const answer = (position) => {
    let p = position;
    while (!p.over && p.turn === 'book') p = game.play(p, /** @type {number} */ (solver.best(p)[0]));
    return p;
  };

  const start = game.start(first);
  const value = solver.value(start);
  numberFor(answer(start));
  // New boards are added to the end of the list while it is being read.
  for (const board of boards) {
    if (board.position.over) continue;
    board.choices = game.moves(board.position).map((move) => {
      const after = game.play(board.position, move);
      return after.over ? { move, over: after.over } : { move, to: numberFor(answer(after)) };
    });
  }
  return { game, first, boards, value, thought: solver.known.size };
}

/**
 * How many boards it would take if none were shared: one for every way to get
 * somewhere.
 * @param {Book} book
 */
export function withoutSharing({ boards }) {
  /** @type {number[]} */
  const ways = [];
  /** @param {number} number @returns {number} */
  const count = (number) => {
    const known = ways[number];
    if (known !== undefined) return known;
    let total = 1;
    for (const choice of boards[number - 1]?.choices ?? []) if ('to' in choice) total += count(choice.to);
    ways[number] = total;
    return total;
  };
  return count(1);
}
