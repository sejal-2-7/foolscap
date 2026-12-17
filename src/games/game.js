/**
 * What the rest of the program knows about a game. Two players take turns:
 * the reader, who holds the book, and the book.
 *
 * @typedef {'reader' | 'book'} Player
 * @typedef {'reader' | 'book' | 'draw'} Winner
 */

/**
 * A position. `key` is everything that is printed on a board, so two
 * positions with the same key look exactly the same on paper.
 * @typedef {object} Position
 * @property {string} key
 * @property {Player} turn
 * @property {Winner | null} over
 */

/**
 * @template {Position} [P=Position]
 * @typedef {object} Game
 * @property {string} spec          a short text that makes this game again, such as "line:4x4:4:drop"
 * @property {string} title
 * @property {string[]} rules       for the first page of the book
 * @property {number} width         of a board, in squares
 * @property {number} height
 * @property {number} edge          room that moves on the border need outside the board, in squares
 * @property {(first: Player) => P} start
 * @property {(p: P) => number[]} moves        every move that is allowed, in a fixed order
 * @property {(p: P, move: number) => P} play
 * @property {(p: P, move: number) => number} gain   what a move wins right now, seen by the reader
 * @property {(p: P) => string} ahead          all that matters for the rest of the game
 * @property {(p: P) => number} most           the most anybody can still win
 * @property {(move: number) => {x: number, y: number}} place   where the number of a move is written
 * @property {(p: P) => import('../print/ink.js').Ink[]} draw
 */

export {};
