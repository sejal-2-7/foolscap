/**
 * Writes the book as a PDF, from nothing. Only a small part of the format is
 * needed: lines, rings, text in Helvetica, and links from every number to the
 * board it names.
 */

import { boardInk, ENDINGS } from './board.js';
import { PENS } from './ink.js';
import { HEADING, layOut, MARGIN, PAPERS } from './layout.js';
import { coverLines } from '../view/tell.js';

/**
 * @typedef {import('../book/make.js').Book} Book
 * @typedef {import('./ink.js').Ink} Ink
 */

/** Widths of the letters of Helvetica, from the space to the tilde, in thousandths. */
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278,
  584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944,
  667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
  278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/** @param {string} text @param {number} size */
export function textWidth(text, size) {
  let width = 0;
  for (const letter of text) width += WIDTHS[letter.charCodeAt(0) - 32] ?? 556;
  return (width * size) / 1000;
}

/** How round a circle looks when it is made of four curves. */
const ROUND = 0.5523;

/** @param {Book} book @param {import('./layout.js').Paper} [paper] @returns {Promise<Uint8Array<ArrayBuffer>>} */
export async function writePdf(book, paper = PAPERS.A5) {
  const { game, boards } = book;
  const layout = layOut(game, boards.length, paper);
  const { square, pages, perPage, where } = layout;
  const top = (/** @type {number} */ y) => paper.height - y;

  /** What is drawn on each page. @type {string[][]} */
  const drawn = Array.from({ length: pages }, () => []);
  /** Where the links of each page are. @type {string[][]} */
  const links = Array.from({ length: pages }, () => []);
  // Objects 1 to 5 are the same in every book. After that come three for each page.
  const pageObject = (/** @type {number} */ page) => 6 + (page - 1) * 3;

  /** @param {number} page @param {[number, number, number, number]} box @param {number} number */
  const link = (page, box, number) => {
    const to = where(number);
    const goal = `[${pageObject(to.page)} 0 R /XYZ 0 ${num(top(to.y - game.edge * square - HEADING - 4))} 0]`;
    links[page - 1]?.push(`<</Type/Annot/Subtype/Link/Rect[${box.map(num).join(' ')}]/Border[0 0 0]/Dest${goal}>>`);
  };

  // The first page.
  let y = MARGIN + 30;
  for (const { text, size, bold, after } of coverLines(book, layout, (t, s) => textWidth(t, s) <= paper.width - 2 * MARGIN)) {
    drawn[0]?.push(colour(PENS.text), write(text, MARGIN, top(y), size, bold));
    y += size * 1.35 + after;
  }
  link(1, [MARGIN, top(y), paper.width - MARGIN, top(y - 45)], 1);

  for (const board of boards) {
    const { page, x, y: boardTop } = where(board.number);
    const headLeft = x - game.edge * square;
    const headBase = top(boardTop - game.edge * square - 4);
    const out = drawn[page - 1];
    if (!out) continue;
    const { over } = board.position;
    out.push(colour(PENS.text), write(String(board.number), headLeft, headBase, 10, true));
    if (over) out.push(colour(PENS[over === 'reader' ? 'reader' : over === 'book' ? 'book' : 'text']), write(ENDINGS[over], headLeft + textWidth(String(board.number), 10) + 6, headBase, 8, false));
    // From here on, one unit is one square, and y grows downwards.
    out.push('q', `${num(square)} 0 0 ${num(-square)} ${num(x)} ${num(top(boardTop))} cm`);
    for (const ink of boardInk(book, board)) out.push(inkToPdf(ink));
    out.push('Q');
    for (const choice of board.choices) {
      if (!('to' in choice)) continue;
      const at = game.place(choice.move);
      const half = 0.42 * square;
      const cx = x + at.x * square;
      const cy = top(boardTop + at.y * square);
      link(page, [cx - half, cy - half, cx + half, cy + half], choice.to);
    }
  }
  for (let page = 2; page <= pages; page++) {
    const from = (page - 2) * perPage + 1;
    const to = Math.min(boards.length, from + perPage - 1);
    const text = from === to ? String(from) : `${from} to ${to}`;
    drawn[page - 1]?.push(colour(PENS.text), write(text, (paper.width - textWidth(text, 8)) / 2, MARGIN - 8, 8, false));
  }

  /** @type {(string | Uint8Array)[]} */
  const objects = [
    '<</Type/Catalog/Pages 2 0 R/PageLayout/TwoColumnRight/ViewerPreferences<</DisplayDocTitle true>>>>',
    `<</Type/Pages/Count ${pages}/MediaBox[0 0 ${num(paper.width)} ${num(paper.height)}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Kids[${Array.from({ length: pages }, (_, i) => `${pageObject(i + 1)} 0 R`).join(' ')}]>>`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>',
    `<</Title(${escape(game.title)})/Creator(Foolscap)/Subject(${escape(`${game.spec} ${book.first}`)})>>`,
  ];
  for (let i = 0; i < pages; i++) {
    const own = pageObject(i + 1);
    const data = await squeeze((drawn[i] ?? []).join('\n'));
    objects.push(`<</Type/Page/Parent 2 0 R/Contents ${own + 1} 0 R/Annots ${own + 2} 0 R>>`, data, `[${(links[i] ?? []).join('')}]`);
  }
  return assemble(objects);
}

/** @param {Ink} ink */
function inkToPdf(ink) {
  const paint = colour(PENS[ink.pen]);
  switch (ink.kind) {
    case 'line':
      return `${paint} ${num(ink.thick)} w ${num(ink.x1)} ${num(ink.y1)} m ${num(ink.x2)} ${num(ink.y2)} l S`;
    case 'ring':
      return `${paint} ${num(ink.thick)} w ${circle(ink.x, ink.y, ink.r)} S`;
    case 'dot':
      return `${paint} ${circle(ink.x, ink.y, ink.r)} f`;
    case 'text': {
      const x = ink.x - textWidth(ink.text, ink.size) / 2;
      // The board is drawn upside down, so letters are turned back.
      return `${paint} BT /${ink.bold ? 'F2' : 'F1'} ${num(ink.size)} Tf 1 0 0 -1 ${num(x)} ${num(ink.y + ink.size * 0.36)} Tm (${escape(ink.text)}) Tj ET`;
    }
  }
}

/** @param {number} x @param {number} y @param {number} r */
function circle(x, y, r) {
  const k = r * ROUND;
  const p = (/** @type {number[]} */ ...n) => n.map(num).join(' ');
  return [
    `${p(x + r, y)} m`,
    `${p(x + r, y + k, x + k, y + r, x, y + r)} c`,
    `${p(x - k, y + r, x - r, y + k, x - r, y)} c`,
    `${p(x - r, y - k, x - k, y - r, x, y - r)} c`,
    `${p(x + k, y - r, x + r, y - k, x + r, y)} c`,
  ].join(' ');
}

/** @param {string} text @param {number} x @param {number} y @param {number} size @param {boolean} bold */
const write = (text, x, y, size, bold) => `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${num(x)} ${num(y)} Td (${escape(text)}) Tj ET`;

/** For lines and for filling. @param {string} hex */
function colour(hex) {
  const parts = [1, 3, 5].map((i) => num(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');
  return `${parts} RG ${parts} rg`;
}

/** @param {string} text */
function escape(text) {
  if (/[^ -~]/.test(text)) throw new Error(`"${text}" has letters that cannot be printed yet.`);
  return text.replace(/[\\()]/g, '\\$&');
}

/** Three decimals are finer than any printer. @param {number} n */
const num = (n) => String(Math.round(n * 1000) / 1000);

/** @param {string} text @returns {Promise<Uint8Array>} a whole stream object */
async function squeeze(text) {
  const packed = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  return join([bytes(`<</Filter/FlateDecode/Length ${packed.length}>>\nstream\n`), packed, bytes('\nendstream')]);
}

/** Puts the objects one after another, and adds the list of where each one starts. @param {(string | Uint8Array)[]} objects */
function assemble(objects) {
  /** @type {Uint8Array[]} */
  const parts = [bytes('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')];
  let at = /** @type {Uint8Array} */ (parts[0]).length;
  /** @param {Uint8Array} part */
  const add = (part) => {
    parts.push(part);
    at += part.length;
  };
  const starts = objects.map((object, i) => {
    const start = at;
    add(bytes(`${i + 1} 0 obj\n`));
    add(typeof object === 'string' ? bytes(object) : object);
    add(bytes('\nendobj\n'));
    return start;
  });
  const table = starts.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('');
  add(bytes(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<</Size ${objects.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${at}\n%%EOF\n`));
  return join(parts);
}

/** One byte for each letter. @param {string} text */
function bytes(text) {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

/** @param {Uint8Array[]} parts @returns {Uint8Array<ArrayBuffer>} */
function join(parts) {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
