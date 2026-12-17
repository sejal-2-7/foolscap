import { gameFor } from '../src/games/index.js';
import { layOut } from '../src/print/layout.js';
import { WORDS } from '../src/print/board.js';
import { writePdf } from '../src/print/pdf.js';
import { A_REAL_BOOK, count, tellSharing, tellSize, tellValue } from '../src/view/tell.js';
import { drawSheet } from './sheet.js';

/**
 * @typedef {import('../src/book/make.js').Book} Book
 * @typedef {import('../src/book/make.js').Choice} Choice
 * @typedef {import('../src/print/layout.js').Layout} Layout
 */

/** @template {Element} T @param {string} id @param {new () => T} type @returns {T} */
function get(id, type) {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`The page has no ${id}.`);
  return element;
}

const page = {
  game: get('game', HTMLSelectElement),
  first: get('first', HTMLSelectElement),
  headline: get('headline', HTMLElement),
  detail: get('detail', HTMLElement),
  used: get('used', HTMLElement),
  open: get('open', HTMLButtonElement),
  save: get('save', HTMLButtonElement),
  start: get('start', HTMLButtonElement),
  now: get('now', HTMLElement),
  trail: get('trail', HTMLOListElement),
  number: get('number', HTMLInputElement),
  back: get('back', HTMLButtonElement),
  forward: get('forward', HTMLButtonElement),
  left: get('left', SVGSVGElement),
  right: get('right', SVGSVGElement),
};
const spread = /** @type {HTMLElement} */ (page.left.parentElement);

const state = {
  /** @type {Book | undefined} */ book: undefined,
  /** @type {Layout | undefined} */ layout: undefined,
  /** Boards the reader has been to. @type {number[]} */ trail: [],
  /** How the game ended, if it did on the last board itself. @type {import('../src/games/game.js').Winner | undefined} */ ended: undefined,
  /** The page on the left: always even, and 0 is the cover. */ left: 0,
  /** @type {Worker | undefined} */ worker: undefined,
};

/* Making a book */

function make() {
  // A book that is still being made is not wanted any more.
  state.worker?.terminate();
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  state.worker = worker;
  const spec = page.game.value;
  const first = page.first.value === 'book' ? 'book' : 'reader';
  page.headline.textContent = 'Making the book…';
  page.detail.textContent = spec === 'line:5x4:4:drop' ? 'This one takes about ten seconds. There are millions of positions to think about.' : '';
  for (const button of [page.open, page.save, page.start]) button.disabled = true;

  worker.addEventListener('message', ({ data }) => {
    worker.terminate();
    if (data.problem) {
      page.headline.textContent = data.problem;
      return;
    }
    show({ ...data, game: gameFor(spec), first });
  });
  worker.postMessage({ spec, first });
}

/** @param {Book} book */
function show(book) {
  const layout = layOut(book.game, book.boards.length);
  state.book = book;
  state.layout = layout;
  page.headline.textContent = tellSize(book, layout);
  page.detail.textContent = [tellSharing(book), tellValue(book)].filter(Boolean).join(' ');
  page.used.style.width = `${Math.min(100, (layout.pages / A_REAL_BOOK) * 100)}%`;
  page.used.classList.toggle('over', layout.pages > A_REAL_BOOK);
  page.number.max = String(book.boards.length);
  for (const button of [page.open, page.save, page.start]) button.disabled = false;
  state.trail = [];
  state.ended = undefined;
  state.left = 0;
  draw();
}

/* Playing */

/** @param {number} number */
function turnTo(number) {
  if (!state.layout) return;
  state.trail.push(number);
  state.ended = undefined;
  const { page: at } = state.layout.where(number);
  state.left = at - (at % 2);
  draw();
}

/** @param {Choice} choice */
function choose(choice) {
  if ('to' in choice) {
    turnTo(choice.to);
    // Whoever plays with the keyboard goes on from the new board.
    const next = spread.querySelector('.move');
    if (next instanceof SVGElement) next.focus({ preventScroll: true });
    return;
  }
  state.ended = choice.over;
  draw();
}

function draw() {
  const { book, layout, left } = state;
  if (!book || !layout) return;
  const here = state.trail.at(-1);
  const at = here === undefined ? 1 : layout.where(here).page;
  for (const [sheet, number] of /** @type {const} */ ([[page.left, left], [page.right, left + 1]])) {
    drawSheet(sheet, book, layout, number, here, choose);
  }
  // A narrow screen has room for only one of the two.
  spread.classList.toggle('on-left', at === left);
  page.back.disabled = left === 0;
  page.forward.disabled = left + 2 > layout.pages;
  page.trail.replaceChildren(
    ...state.trail.map((number) => {
      const item = document.createElement('li');
      item.textContent = number.toLocaleString('en');
      return item;
    }),
  );
  page.start.textContent = here === undefined ? 'Start at number 1' : 'Start again';

  const over = state.ended ?? (here === undefined ? null : book.boards[here - 1]?.position.over ?? null);
  page.now.className = over ? WORDS[over] : '';
  page.now.textContent = over ? ending(over) : here === undefined ? 'Read the first page, then start at number 1.' : `You are on number ${here.toLocaleString('en')}. Choose a number on the yellow board.`;
}

/** @param {import('../src/games/game.js').Winner} over */
function ending(over) {
  const boards = count(state.trail.length, 'board');
  if (over === 'reader') return `You win, after ${boards}.`;
  if (over === 'book') return `The book wins, after ${boards}. A book, beating you!`;
  return `A draw, after ${boards}.`;
}

/* The PDF */

/** @param {(url: string, book: Book) => void} use */
async function withPdf(use) {
  if (!state.book) return;
  const url = URL.createObjectURL(new Blob([await writePdf(state.book)], { type: 'application/pdf' }));
  use(url, state.book);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

page.open.addEventListener('click', () => withPdf((url) => window.open(url, '_blank')));
page.save.addEventListener('click', () =>
  withPdf((url, { game, first }) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `${game.spec.replace(/:/g, '-')}-${first}-first.pdf`;
    link.click();
  }),
);

page.game.addEventListener('change', make);
page.first.addEventListener('change', make);
get('label', HTMLFormElement).addEventListener('submit', (event) => event.preventDefault());
page.start.addEventListener('click', () => {
  state.trail = [];
  turnTo(1);
});
get('turn', HTMLFormElement).addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.book) turnTo(page.number.valueAsNumber);
});
/** @param {number} by */
const leaf = (by) => {
  state.left += by;
  draw();
};
page.back.addEventListener('click', () => leaf(-2));
page.forward.addEventListener('click', () => leaf(2));

make();
