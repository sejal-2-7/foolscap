/** How long it takes to think a book through and to print it, and how large it gets. */

import { cpus } from 'node:os';
import { makeBook } from '../src/book/make.js';
import { gameFor, NAMED } from '../src/games/index.js';
import { layOut } from '../src/print/layout.js';
import { writePdf } from '../src/print/pdf.js';

console.log(`Node ${process.version}, ${cpus().length} cores\n`);
console.log('game                 positions    boards   pages     think     print      PDF   memory');
const games = process.argv.length > 2 ? process.argv.slice(2) : [...Object.keys(NAMED), 'dots:3x2'];
for (const name of games) {
  const start = performance.now();
  const book = makeBook(gameFor(name));
  const made = performance.now();
  const file = await writePdf(book);
  const printed = performance.now();
  const cells = [
    book.thought.toLocaleString('en').padStart(11),
    book.boards.length.toLocaleString('en').padStart(9),
    layOut(book.game, book.boards.length).pages.toLocaleString('en').padStart(7),
    `${((made - start) / 1000).toFixed(1)} s`.padStart(9),
    `${((printed - made) / 1000).toFixed(1)} s`.padStart(9),
    `${(file.length / 1e6).toFixed(1)} MB`.padStart(8),
    `${Math.round(process.memoryUsage().heapUsed / 1e6)} MB`.padStart(8),
  ];
  console.log(`${name.padEnd(18)} ${cells.join(' ')}`);
}
