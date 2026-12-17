/**
 * Everything that can be drawn on a board. Both the PDF and the page on the
 * screen are drawn from the same list, so they cannot disagree.
 *
 * Positions are in squares from the top left corner of the board, which keeps
 * games free of millimetres.
 *
 * @typedef {'grid' | 'faint' | 'reader' | 'book' | 'text'} Pen
 * @typedef {{kind: 'line', pen: Pen, x1: number, y1: number, x2: number, y2: number, thick: number}} Line
 * @typedef {{kind: 'ring', pen: Pen, x: number, y: number, r: number, thick: number}} Ring
 * @typedef {{kind: 'dot', pen: Pen, x: number, y: number, r: number}} Dot
 * @typedef {{kind: 'text', pen: Pen, x: number, y: number, size: number, text: string, bold?: boolean}} Text
 *   The text is centred on its position.
 * @typedef {Line | Ring | Dot | Text} Ink
 */

/** @type {Record<Pen, string>} */
export const PENS = {
  grid: '#8792a5',
  faint: '#c9d2e0',
  reader: '#1f48a8',
  book: '#c22f35',
  text: '#1b2233',
};

/** @param {Pen} pen @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 @param {number} thick @returns {Line} */
export const line = (pen, x1, y1, x2, y2, thick) => ({ kind: 'line', pen, x1, y1, x2, y2, thick });

/** The reader's mark. @param {number} x @param {number} y the middle @param {number} [size] @returns {Ink[]} */
export const cross = (x, y, size = 0.27) => [
  line('reader', x - size, y - size, x + size, y + size, 0.11),
  line('reader', x - size, y + size, x + size, y - size, 0.11),
];

/** The book's mark. @param {number} x @param {number} y the middle @param {number} [r] @returns {Ink[]} */
export const ring = (x, y, r = 0.28) => [{ kind: 'ring', pen: 'book', x, y, r, thick: 0.11 }];
