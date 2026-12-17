import assert from 'node:assert/strict';
import test from 'node:test';
import { makeBook } from '../src/book/make.js';
import { checkPdf } from '../src/check/play.js';
import { readPdf } from '../src/check/read.js';
import { refereeFor } from '../src/check/referee.js';
import { gameFor } from '../src/games/index.js';
import { HEADING, layOut, MARGIN, PAPERS, thickness } from '../src/print/layout.js';
import { textWidth, writePdf } from '../src/print/pdf.js';

/** @typedef {import('../src/book/make.js').Book} Book */

const WHO = /** @type {const} */ (['reader', 'book']);

test('playing every game from the printed pages finds nothing wrong', async () => {
  for (const spec of ['line:3x3:3', 'line:3x3:3:drop', 'line:2x3:2', 'line:4x3:3', 'line:4x4:3:drop', 'line:4x4:4:drop', 'dots:1x1', 'dots:1x2', 'dots:2x2', 'dots:3x1', 'dots:3x2']) {
    for (const first of WHO) {
      for (const paper of [PAPERS.A5, PAPERS.A4]) {
        const book = makeBook(gameFor(spec), { first });
        const report = await checkPdf(await writePdf(book, paper));
        assert.equal(report.boards, book.boards.length);
        assert.equal(report.pages, layOut(book.game, book.boards.length, paper).pages);
        // With perfect play, the reader gets exactly what the book promises.
        assert.equal(report.best, book.value > 0 ? 'reader' : book.value < 0 ? 'book' : 'draw', `${spec} ${first}`);
        if (book.value <= 0) assert.ok(!report.results.has('reader'), 'a book that should not lose was beaten');
      }
    }
  }
});

/** Changes a fresh copy of a small book. @param {(book: Book) => void} change @param {string} [spec] */
async function spoiled(change, spec = 'line:3x3:3') {
  const book = structuredClone({ ...makeBook(gameFor(spec)), game: null });
  const whole = /** @type {Book} */ (/** @type {unknown} */ ({ ...book, game: gameFor(spec) }));
  change(whole);
  return checkPdf(await writePdf(whole));
}

/** @template T @param {T | undefined} value @returns {T} */
const must = (value) => {
  assert.ok(value !== undefined);
  return value;
};

test('a book with one mistake in it does not pass', async () => {
  await spoiled(() => {});
  /** @type {[string, (b: Book) => void, RegExp][]} */
  const mistakes = [
    ['a number that leads elsewhere', ({ boards }) => Object.assign(must(must(boards[0]).choices[0]), { to: 3 }), /cannot come next/],
    ['a missing move', ({ boards }) => must(boards[4]).choices.pop(), /has nothing written on the move/],
    ['a move on a taken square', ({ boards }) => must(boards[1]).choices.push({ move: 0, to: 2 }), /not allowed|same place/],
    ['a win that is none', ({ boards }) => (must(boards[2]).choices[0] = { move: must(must(boards[2]).choices[0]).move, over: 'reader' }), /but the game goes on/],
    ['the wrong word', ({ boards }) => {
      const board = must(boards.find((b) => b.choices.some((c) => 'over' in c)));
      const i = board.choices.findIndex((c) => 'over' in c);
      board.choices[i] = { move: must(board.choices[i]).move, over: 'book' };
    }, /should say "draw", but says "loss"/],
    ['a board nobody can get to', ({ boards }) => boards.push({ ...must(boards[5]), number: boards.length + 1 }), /No game ever gets to board/],
    ['the wrong ending', ({ boards }) => (must(boards.find((b) => b.position.over)).position.over = 'draw'), /should say "The book wins"/],
    ['a book that starts in the middle', ({ boards }) => (must(boards[0]).position = must(boards[1]).position), /does not start at the beginning/],
  ];
  for (const [what, change, message] of mistakes) await assert.rejects(spoiled(change), message, what);
});

test('the referee knows what the book may do in one turn of dots and boxes', () => {
  const { answered, empty } = refereeFor('dots:2x1');
  const sheet = (/** @type {string[]} */ ...marks) => new Set(marks);
  const [top, bottom, left, middle] = ['line 0.5 0', 'line 0.5 1', 'line 0 0.5', 'line 1 0.5'];
  assert.ok(answered(empty, sheet(top)));
  assert.ok(!answered(empty, empty), 'passing');
  assert.ok(!answered(empty, sheet(top, bottom)), 'two lines without closing a box');
  assert.ok(!answered(sheet(top), sheet(bottom)), 'rubbing out a line');
  const three = sheet(top, bottom, left);
  assert.ok(!answered(three, sheet(...three, middle)), 'closing a box without marking it');
  assert.ok(!answered(three, sheet(...three, middle, 'ring 0.5 0.5')), 'closing a box and stopping');
  assert.ok(answered(three, sheet(...three, middle, 'ring 0.5 0.5', 'line 1.5 0')));
  assert.ok(!answered(three, sheet(...three, middle, 'cross 0.5 0.5', 'line 1.5 0')), 'giving the box away');
  assert.ok(!answered(three, sheet(...three, middle, 'ring 0.5 0.5', 'line 1.5 0', 'line 1.5 1')), 'one line too many');
  // At the very end, the last line may close a box.
  const last = sheet(...three, middle, 'ring 0.5 0.5', 'line 1.5 0', 'line 1.5 1');
  assert.ok(answered(last, sheet(...last, 'line 2 0.5', 'ring 1.5 0.5')));
});

test('a link that leads to the wrong board is noticed', async () => {
  const file = await writePdf(makeBook(gameFor('line:3x3:3')));
  const raw = Buffer.from(file).toString('latin1');
  // The tenth link now goes to the top of another page. The length stays the same.
  let n = 0;
  const changed = raw.replace(/\/Dest\[(\d+) 0 R/g, (all, page) => {
    const other = String(Number(page) + 3);
    return other.length === page.length && ++n === 10 ? `/Dest[${other} 0 R` : all;
  });
  assert.notEqual(changed, raw);
  await assert.rejects(checkPdf(Buffer.from(changed, 'latin1')), /does not lead to board/);
});

test('a file that is not one of our books is refused', async () => {
  await assert.rejects(readPdf(Buffer.from('hello')), /not a PDF/);
  await assert.rejects(readPdf(Buffer.from('%PDF-1.7\n')), /not made by Foolscap/);
});

test('every object is where the list at the end says it is', async () => {
  const raw = Buffer.from(await writePdf(makeBook(gameFor('dots:2x2')))).toString('latin1');
  const table = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(raw)?.[1]);
  assert.ok(raw.startsWith('xref\n', table));
  const rows = raw.slice(table).split('\n').slice(3).filter((r) => / 00000 n $/.test(r));
  assert.equal(rows.length, (raw.match(/^\d+ 0 obj$/gm) ?? []).length);
  rows.forEach((row, i) => assert.ok(raw.startsWith(`${i + 1} 0 obj\n`, Number(row.slice(0, 10)))));
});

test('boards stay on the paper and never touch each other', () => {
  for (const spec of ['line:3x3:3', 'line:4x4:4:drop', 'line:5x4:4:drop', 'line:9x9:5', 'line:2x2:2', 'dots:1x1', 'dots:2x2', 'dots:3x2', 'dots:6x6']) {
    const { width, height, edge } = gameFor(spec);
    for (const paper of [PAPERS.A5, PAPERS.A4]) {
      const layout = layOut({ width, height, edge }, 1000, paper);
      const boxes = Array.from({ length: layout.perPage }, (_, i) => {
        const { page, x, y } = layout.where(i + 1);
        assert.equal(page, 2);
        const room = edge * layout.square;
        return { left: x - room, top: y - room - HEADING, right: x + width * layout.square + room, bottom: y + height * layout.square + room };
      });
      const near = 1e-6;
      for (const b of boxes) {
        assert.ok(b.left >= MARGIN - near && b.right <= paper.width - MARGIN + near, spec);
        assert.ok(b.top >= MARGIN - near && b.bottom <= paper.height - MARGIN + near, spec);
      }
      // They are in the order that people read in.
      boxes.slice(1).forEach((b, i) => {
        const before = must(boxes[i]);
        assert.ok(b.top > before.top + 1 || (Math.abs(b.top - before.top) < near && b.left > before.left), spec);
      });
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top, spec)));
      assert.ok(layout.square >= (8 * 72) / 25.4 - near);
      assert.equal(layout.where(layout.perPage + 1).page, 3);
      assert.equal(layout.pages, 1 + Math.ceil(1000 / layout.perPage));
    }
  }
});

test('small sums about paper', () => {
  assert.equal(thickness(300), 15);
  assert.equal(thickness(1), 1);
  assert.equal(textWidth('0000', 10), 22.24);
  assert.ok(textWidth('ill', 10) < textWidth('WWW', 10) / 3);
});
