#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { makeBook, withoutSharing } from './book/make.js';
import { checkPdf } from './check/play.js';
import { gameFor, NAMED } from './games/index.js';
import { layOut, PAPERS } from './print/layout.js';
import { writePdf } from './print/pdf.js';
import { makeServer } from './server/server.js';
import { count, tellSharing, tellSize, tellValue } from './view/tell.js';

const HELP = `Foolscap: books that play against you

  foolscap serve                          open the books on http://127.0.0.1:4390
  foolscap make four-in-a-row             print a book to a PDF
  foolscap check four-in-a-row.pdf        play every game against a printed book
  foolscap facts                          how large each book is
  foolscap facts dots:3x2                 the same for one game

Games: ${Object.keys(NAMED).join(', ')}
  or line:WIDTHxHEIGHT:NEED, with :drop if marks fall down, such as line:5x4:4:drop
  or dots:WIDTHxHEIGHT, counted in boxes, such as dots:3x2

Options:
  --first reader|book     who goes first (default: reader)
  --paper A5|A4           (default: A5)
  --out my.pdf            where to write the book
`;

const { values, positionals } = readArguments();
const [command = 'help', argument] = positionals;

try {
  if (values.help || command === 'help') console.log(HELP);
  else if (command === 'serve') serve();
  else if (command === 'make') await make();
  else if (command === 'check') await check();
  else if (command === 'facts') facts();
  else fail(`There is no command called "${command}". Try: foolscap help`);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        first: { type: 'string', default: 'reader' },
        paper: { type: 'string', default: 'A5' },
        out: { type: 'string' },
        port: { type: 'string', default: '4390' },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

function first() {
  if (values.first !== 'reader' && values.first !== 'book') throw new Error('Either the reader or the book goes first.');
  return values.first;
}

function paper() {
  if (!Object.hasOwn(PAPERS, values.paper)) throw new Error(`There is no paper called "${values.paper}". Use A5 or A4.`);
  return PAPERS[/** @type {keyof typeof PAPERS} */ (values.paper)];
}

async function make() {
  if (!argument) throw new Error('Which game? For example: foolscap make four-in-a-row');
  const book = makeBook(gameFor(argument), { first: first() });
  const out = values.out ?? `${argument.replace(/[^a-z0-9]+/gi, '-')}.pdf`;
  await writeFile(out, await writePdf(book, paper()));
  console.log(`${book.game.title}: ${tellSize(book, layOut(book.game, book.boards.length, paper()))}\nWrote ${out}`);
}

async function check() {
  if (!argument) throw new Error('Which book? For example: foolscap check four-in-a-row.pdf');
  const { spec, boards, pages, games, best, results } = await checkPdf(await readFile(argument));
  console.log(`${gameFor(spec).title}: ${count(boards, 'board')} on ${count(pages, 'page')}.`);
  console.log(`Played all ${games.toLocaleString('en')} games that are possible. Every number leads to the right board.`);
  console.log(`The best you can get is a ${{ reader: 'win', draw: 'draw', book: 'loss' }[best]}.${results.has('reader') ? '' : ' Nobody ever beats this book.'}`);
}

function facts() {
  if (argument) {
    const book = makeBook(gameFor(argument), { first: first() });
    console.log([book.game.title, tellSize(book, layOut(book.game, book.boards.length, paper())), tellSharing(book), tellValue(book)].filter(Boolean).join('\n'));
    return;
  }
  console.log('Game                            boards   pages   if no board were shared');
  for (const game of Object.keys(NAMED)) {
    const book = makeBook(gameFor(game), { first: first() });
    const { pages } = layOut(book.game, book.boards.length, paper());
    const unshared = withoutSharing(book).toLocaleString('en');
    console.log(`${book.game.title.padEnd(28)} ${book.boards.length.toLocaleString('en').padStart(9)} ${pages.toLocaleString('en').padStart(7)} ${unshared.padStart(14)}`);
  }
}

function serve() {
  if (!/^\d{1,5}$/.test(values.port)) throw new Error('--port must be a whole number.');
  const port = Number(values.port);
  const server = makeServer();
  server.on('error', (error) => fail('code' in error && error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try --port ${port + 1}` : error.message));
  server.listen(port, '127.0.0.1', () => console.log(`Foolscap is on http://127.0.0.1:${port}`));
}

/** @param {string} message @returns {never} */
function fail(message) {
  console.error(message);
  process.exit(1);
}
