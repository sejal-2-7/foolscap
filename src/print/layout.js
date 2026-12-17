/**
 * Decides where every board goes. All lengths are in points, 72 to an inch,
 * from the top left corner of the page.
 * @typedef {{width: number, height: number, name: string}} Paper
 * @typedef {object} Layout
 * @property {Paper} paper
 * @property {number} square      the side of one square
 * @property {number} across      boards next to each other
 * @property {number} down
 * @property {number} perPage
 * @property {number} pages       the first one explains the game
 * @property {(number: number) => {page: number, x: number, y: number}} where   corner of a board, without its edge; pages count from 1
 */

const MM = 72 / 25.4;

/** @type {Record<'A5' | 'A4', Paper>} */
export const PAPERS = {
  A5: { name: 'A5', width: 148 * MM, height: 210 * MM },
  A4: { name: 'A4', width: 210 * MM, height: 297 * MM },
};

export const MARGIN = 12 * MM;
/** Room above each board for its number. */
export const HEADING = 13;
/** Squares smaller than this cannot hold a number that people can read. */
const SMALLEST = 8 * MM;
const LARGEST = 11 * MM;
const GAP = 4.5 * MM;
/** For the page number at the bottom. */
const FOOT = 12;

/**
 * @param {{width: number, height: number, edge: number}} board  in squares
 * @param {number} count
 * @param {Paper} [paper]
 * @returns {Layout}
 */
export function layOut({ width, height, edge }, count, paper = PAPERS.A5) {
  const board = { width: width + 2 * edge, height: height + 2 * edge };
  const wide = paper.width - 2 * MARGIN;
  const high = paper.height - 2 * MARGIN - FOOT;
  const across = Math.floor((wide + GAP) / (board.width * SMALLEST + GAP));
  const down = Math.floor((high + GAP) / (board.height * SMALLEST + HEADING + GAP));
  if (across < 1 || down < 1) throw new Error(`A board of ${width} by ${height} squares does not fit on ${paper.name} paper.`);
  const square = Math.min(LARGEST, (wide + GAP) / across / board.width - GAP / board.width, (high + GAP) / down / board.height - (GAP + HEADING) / board.height);
  const stepX = across > 1 ? (wide - board.width * square) / (across - 1) : 0;
  const stepY = down > 1 ? (high - board.height * square - HEADING) / (down - 1) : 0;
  const perPage = across * down;
  return {
    paper,
    square,
    across,
    down,
    perPage,
    pages: 1 + Math.ceil(count / perPage),
    where: (number) => {
      const i = (number - 1) % perPage;
      return {
        page: 2 + Math.floor((number - 1) / perPage),
        x: MARGIN + (i % across) * stepX + edge * square,
        y: MARGIN + HEADING + Math.floor(i / across) * stepY + edge * square,
      };
    },
  };
}

/** Two pages to a leaf, and a tenth of a millimetre for each leaf. @param {number} pages */
export const thickness = (pages) => Math.max(1, Math.round((Math.ceil(pages / 2) * 0.1) * 10) / 10);
