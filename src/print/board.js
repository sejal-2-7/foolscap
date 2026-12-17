/**
 * One printed board: the position, and what is written on every move. A move
 * has the number of the board to turn to, or a word if it ends the game.
 */

/**
 * @typedef {import('../book/make.js').Book} Book
 * @typedef {import('../book/make.js').Board} Board
 * @typedef {import('../book/make.js').Choice} Choice
 */

/** What ending the game means to the reader. @type {Record<import('../games/game.js').Winner, string>} */
export const WORDS = { reader: 'win', draw: 'draw', book: 'loss' };

/** What is written above a board where the game is over. @type {Record<import('../games/game.js').Winner, string>} */
export const ENDINGS = { reader: 'You win', draw: 'A draw', book: 'The book wins' };

/** @param {Choice} choice */
export const label = (choice) => ('to' in choice ? String(choice.to) : WORDS[choice.over]);

/**
 * The size of a label, in squares, so that it stays inside its square.
 * @param {string} text @param {number} [largest]
 */
export const labelSize = (text, largest = 0.42) => Math.min(largest, 0.88 / (0.556 * Math.max(2, text.length)));

/** @param {Book} book @param {Board} board @returns {import('./ink.js').Ink[]} */
export function boardInk({ game }, { position, choices }) {
  return [
    ...game.draw(position),
    ...choices.map((choice) => {
      const text = label(choice);
      return /** @type {const} */ ({ kind: 'text', pen: 'text', ...game.place(choice.move), size: labelSize(text, game.edge > 0 ? 0.34 : 0.42), text });
    }),
  ];
}
