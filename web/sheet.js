import { boardInk, ENDINGS, labelSize, label } from '../src/print/board.js';
import { PENS } from '../src/print/ink.js';
import { MARGIN } from '../src/print/layout.js';
import { textWidth } from '../src/print/pdf.js';
import { coverLines } from '../src/view/tell.js';
import { svg } from './svg.js';

/**
 * @typedef {import('../src/book/make.js').Book} Book
 * @typedef {import('../src/book/make.js').Choice} Choice
 * @typedef {import('../src/print/layout.js').Layout} Layout
 * @typedef {import('../src/print/ink.js').Ink} Ink
 */

/**
 * Draws one page of the book, from the same ink as the PDF.
 * @param {SVGSVGElement} target @param {Book} book @param {Layout} layout
 * @param {number} page  0 is the inside of the cover
 * @param {number | undefined} here  the board the reader is on
 * @param {(choice: Choice) => void} choose
 */
export function drawSheet(target, book, layout, page, here, choose) {
  const { paper, perPage, pages, square, where } = layout;
  target.setAttribute('viewBox', `0 0 ${paper.width} ${paper.height}`);
  const blank = page < 1 || page > pages;
  target.classList.toggle('cover', blank);
  target.setAttribute('aria-label', blank ? 'The cover' : `Page ${page}`);
  if (blank) return target.replaceChildren();
  if (page === 1) return target.replaceChildren(...cover(book, layout));

  /** @type {SVGElement[]} */
  const parts = [];
  const from = (page - 2) * perPage;
  const shown = book.boards.slice(from, from + perPage);
  const { edge, width, height } = book.game;
  for (const board of shown) {
    const { x, y } = where(board.number);
    const current = board.number === here;
    const { over } = board.position;
    const left = x - edge * square;
    const base = y - edge * square - 4;
    if (current) {
      parts.push(svg('rect', { class: 'here', x: left - 5, y: base - 13, width: (width + 2 * edge) * square + 10, height: (height + 2 * edge) * square + 22 }));
    }
    const heading = [svg('text', { x: left, y: base, 'font-size': 10, 'font-weight': 700, fill: PENS.text }, [String(board.number)])];
    if (over) {
      const pen = over === 'draw' ? 'text' : over;
      heading.push(svg('text', { x: left + textWidth(String(board.number), 10) + 6, y: base, 'font-size': 8, fill: PENS[pen] }, [ENDINGS[over]]));
    }
    // On the board that is being played, every move is a button.
    const ink = current ? book.game.draw(board.position) : boardInk(book, board);
    const moves = current ? board.choices.map((choice) => move(book, choice, choose)) : [];
    parts.push(svg('g', current ? {} : { class: 'other' }, [
      ...heading,
      svg('g', { transform: `translate(${x} ${y}) scale(${square})` }, [...ink.map(inkToSvg), ...moves]),
    ]));
  }
  const last = from + shown.length;
  parts.push(svg('text', { x: paper.width / 2, y: paper.height - MARGIN + 8, 'font-size': 8, 'text-anchor': 'middle', fill: PENS.text }, [shown.length === 1 ? String(last) : `${from + 1} to ${last}`]));
  target.replaceChildren(...parts);
}

/** @param {Book} book @param {Choice} choice @param {(choice: Choice) => void} choose */
function move({ game }, choice, choose) {
  const text = label(choice);
  const at = game.place(choice.move);
  const size = labelSize(text, game.edge > 0 ? 0.34 : 0.42);
  // Moves on lines sit closer together than moves in squares.
  const [w, h] = game.edge > 0 ? [0.68, 0.42] : [0.94, 0.94];
  const button = svg('g', { class: 'move', tabindex: 0, role: 'button', 'aria-label': 'to' in choice ? `Turn to ${text}` : `Ends the game: ${text}`, 'data-move': choice.move }, [
    svg('rect', { x: at.x - w / 2, y: at.y - h / 2, width: w, height: h, rx: 0.08 }),
    inkToSvg({ kind: 'text', pen: 'text', ...at, size, text }),
  ]);
  button.addEventListener('click', () => choose(choice));
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    choose(choice);
  });
  return button;
}

/** @param {Book} book @param {Layout} layout */
function cover(book, layout) {
  const room = layout.paper.width - 2 * MARGIN;
  let y = MARGIN + 30;
  return coverLines(book, layout, (text, size) => textWidth(text, size) <= room).map(({ text, size, bold, after }) => {
    const line = svg('text', { x: MARGIN, y, 'font-size': size, 'font-weight': bold ? 700 : 400, fill: PENS.text }, [text]);
    y += size * 1.35 + after;
    return line;
  });
}

/** @param {Ink} ink @returns {SVGElement} */
function inkToSvg(ink) {
  const colour = PENS[ink.pen];
  switch (ink.kind) {
    case 'line':
      return svg('line', { x1: ink.x1, y1: ink.y1, x2: ink.x2, y2: ink.y2, stroke: colour, 'stroke-width': ink.thick });
    case 'ring':
      return svg('circle', { cx: ink.x, cy: ink.y, r: ink.r, fill: 'none', stroke: colour, 'stroke-width': ink.thick });
    case 'dot':
      return svg('circle', { cx: ink.x, cy: ink.y, r: ink.r, fill: colour });
    case 'text':
      return svg('text', { x: ink.x, y: ink.y + ink.size * 0.36, 'font-size': ink.size, 'text-anchor': 'middle', fill: colour }, [ink.text]);
  }
}

