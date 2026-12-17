/**
 * Reads a printed book back from its PDF. It looks only at what is on the
 * paper: boards, marks and the numbers written on moves. It knows nothing of
 * how the book was made.
 */

/**
 * @typedef {{text: string, x: number, y: number}} Written   the middle of the text, in squares
 * @typedef {{marks: string[], written: Written[], heading: string, page: number, left: number, top: number, square: number}} PrintedBoard
 *   Marks are short texts such as "cross 0.5 1.5", sorted. The corner and the square are in points, from the bottom of the page.
 * @typedef {{page: number, x: number, y: number, toPage: number, toTop: number}} Link
 * @typedef {{spec: string, first: string, boards: Map<number, PrintedBoard>, pages: number, links: Link[]}} PrintedBook
 */

import { textWidth } from '../print/pdf.js';

/** @param {Uint8Array} file @returns {Promise<PrintedBook>} */
export async function readPdf(file) {
  const raw = new TextDecoder('latin1').decode(file);
  if (!raw.startsWith('%PDF-')) throw new Error('This is not a PDF.');
  const subject = /\/Creator\(Foolscap\)\/Subject\(([^ )]+) (reader|book)\)/.exec(raw);
  if (!subject) throw new Error('This PDF was not made by Foolscap.');

  // The list at the end says where every object starts. Nothing is searched for.
  const startOfTable = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(raw)?.[1]);
  const rows = raw.slice(startOfTable).split('\n');
  const size = Number(rows[1]?.split(' ')[1]);
  const object = (/** @type {number} */ n) => {
    const start = Number(rows[2 + n]?.slice(0, 10));
    const head = `${n} 0 obj\n`;
    if (!(n < size) || !raw.startsWith(head, start)) throw new Error(`Object ${n} is not where the PDF says it is.`);
    return start + head.length;
  };
  const kids = /\/Kids\[([^\]]*)\]/.exec(raw.slice(object(2)))?.[1] ?? '';
  const pages = [...kids.matchAll(/(\d+) 0 R/g)].map((m) => Number(m[1]));

  /** @type {Map<number, PrintedBoard>} */
  const boards = new Map();
  /** @type {Link[]} */
  const links = [];
  for (const [i, page] of pages.entries()) {
    const at = object(page);
    const [, contents, annots] = /\/Contents (\d+) 0 R\/Annots (\d+) 0 R/.exec(raw.slice(at, at + 200)) ?? [];
    const stream = object(Number(contents));
    const length = /^<<\/Filter\/FlateDecode\/Length (\d+)>>\nstream\n/.exec(raw.slice(stream, stream + 80));
    if (!length) throw new Error(`Page ${i + 1} has nothing on it.`);
    const start = stream + length[0].length;
    const text = await unsqueeze(file.slice(start, start + Number(length[1])));
    readPage(text, i + 1, boards);

    const list = object(Number(annots));
    for (const found of raw.slice(list, raw.indexOf('endobj', list)).matchAll(/\/Rect\[([^\]]*)\]\/Border\[0 0 0\]\/Dest\[(\d+) 0 R \/XYZ 0 ([\d.]+) 0\]/g)) {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = (found[1] ?? '').split(' ').map(Number);
      links.push({ page: i + 1, x: (x1 + x2) / 2, y: (y1 + y2) / 2, toPage: pages.indexOf(Number(found[2])) + 1, toTop: Number(found[3]) });
    }
  }
  return { spec: subject[1] ?? '', first: subject[2] ?? '', boards, pages: pages.length, links };
}

/** @param {string} text @param {number} page @param {Map<number, PrintedBoard>} boards */
function readPage(text, page, boards) {
  // A board is its heading, followed by everything between q and Q.
  for (const [, before = '', inside = ''] of text.matchAll(/([^]*?)\nq\n([^]*?)\nQ(?=\n|$)/g)) {
    const heading = [...before.matchAll(/\((.*?)\) Tj/g)].map((m) => m[1] ?? '');
    const bold = [...before.matchAll(/\/F2 10 Tf [\d.]+ [\d.]+ Td \((\d+)\) Tj/g)].at(-1);
    if (!bold) throw new Error(`There is a board without a number on page ${page}.`);
    const number = Number(bold[1]);
    if (boards.has(number)) throw new Error(`Board ${number} is printed twice.`);
    const said = heading.slice(heading.lastIndexOf(String(number)) + 1).join(' ');
    const [square = 0, , , , left = 0, top = 0] = (inside.split(' cm')[0] ?? '').split(' ').map(Number);
    boards.set(number, { ...readBoard(inside), heading: said, page, left, top, square });
  }
}

/** @param {string} inside */
function readBoard(inside) {
  /** @type {Written[]} */
  const written = [];
  /** @type {string[]} */
  const marks = [];
  for (const row of inside.split('\n').slice(1)) {
    const text = /BT \/F1 ([\d.]+) Tf 1 0 0 -1 (-?[\d.]+) (-?[\d.]+) Tm \((.*)\) Tj ET$/.exec(row);
    if (text) {
      const [size, left, base] = /** @type {[number, number, number]} */ (text.slice(1, 4).map(Number));
      const words = text[4] ?? '';
      written.push({ text: words, x: left + textWidth(words, size) / 2, y: base - size * 0.36 });
      continue;
    }
    const line = / (-?[\d.]+) (-?[\d.]+) m (-?[\d.]+) (-?[\d.]+) l S$/.exec(row);
    const [x1, y1, x2, y2] = (line ?? []).slice(1).map(Number);
    if (x1 !== undefined && y1 !== undefined && x2 !== undefined && y2 !== undefined) {
      const slanting = x1 !== x2 && y1 !== y2;
      const middle = `${tidy((x1 + x2) / 2)} ${tidy((y1 + y2) / 2)}`;
      // The two strokes of a cross have the same middle, and count as one mark.
      marks.push(slanting ? `cross ${middle}` : `${/0\.03 w/.test(row) ? 'grid' : 'line'} ${middle}`);
      continue;
    }
    const round = / (-?[\d.]+) (-?[\d.]+) m ([^]*) c (S|f)$/.exec(row);
    if (!round) throw new Error(`Something unknown is drawn: ${row}`);
    const points = (round[3] ?? '').split(/[ c]+/).map(Number);
    const right = Number(round[1]);
    const left = Math.min(...points.filter((_, i) => i % 2 === 0));
    marks.push(`${round[4] === 'S' ? 'ring' : 'dot'} ${tidy((left + right) / 2)} ${tidy(Number(round[2]))}`);
  }
  return { written, marks: [...new Set(marks)].sort() };
}

/** @param {number} n */
const tidy = (n) => Math.round(n * 100) / 100;

/** @param {Uint8Array<ArrayBuffer>} packed */
async function unsqueeze(packed) {
  return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).text();
}
