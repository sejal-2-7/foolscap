# Foolscap

A book that plays games against you. No screen, no battery, only paper.

You open it at number 1 and choose a move. The number printed on that move
tells you which board to turn to, and there the book has already answered.
Foolscap takes a pen-and-paper game, works out perfect play, and prints the
whole thing as a PDF.

We used to play a lot of games with pen and paper, before the internet. It is
a lost art now, and this is my way of bringing some of it back.

![Playing four in a row against the book](docs/four-in-a-row.png)

## Try it

Node 20.11 or newer. There is nothing to install and nothing to build.

```sh
npm start                                 # the books, on http://127.0.0.1:4390
node src/cli.js make dots-and-boxes       # print a book to a PDF
node src/cli.js check dots-and-boxes.pdf  # play every game against it
node src/cli.js facts                     # how thick each book is
node src/cli.js help
```

On the page you can play by clicking the numbers, as if turning the pages, and
open the PDF. The numbers in the PDF are links too.

## How big is a book?

The question behind all this: **how big a game fits in a book of 300 pages?**

| Game, you go first | Boards | Pages | If no board were shared |
| --- | ---: | ---: | ---: |
| Tic-tac-toe | 323 | 18 | 937 |
| Four in a row, 4 by 4 | 1,685 | 142 | 7,679 |
| Four in a row, 5 by 4 | 18,715 | 2,341 | 191,549 |
| Dots and boxes, 2 by 2 | 287 | 16 | 18,855 |
| Dots and boxes, 3 by 2 | 2,245 | 151 | 2,568,132 |

Two games that reach the same position share a board, and that is the only
trick the book knows so far. One more column already makes four in a row
eleven times as big. [ROADMAP.md](ROADMAP.md) is about closing that gap.

## How it works

| Part | What it does |
| --- | --- |
| `src/games` | The rules, for games won by a line and for dots and boxes. Any size can be asked for. |
| `src/book/solve.js` | Perfect play, by looking at everything that can happen. |
| `src/book/make.js` | Numbers one board for everything the reader can be shown. |
| `src/print` | Places the boards on paper and writes the PDF, byte by byte, without a library. |
| `src/check` | Reads a finished PDF and plays every possible game against it. |

The checker is the important part. It looks only at what is printed: marks,
numbers and links. It has its own copy of the rules, written separately, so a
mistake in the game cannot hide itself. It follows every number, and makes
sure that each board can really come next, that every allowed move has a
number, and that the book never does worse than it promised. For the 3 by 2
dots and boxes that is 2,035,097 different games.

## Checks

```sh
npm install          # only TypeScript, for the type check
npm run check        # strict type check and 20 tests
npm run bench        # time, memory and size of every book
npm install --no-save playwright && npm run test:browser
```

## Limits

- Games of more than 3 million positions are refused. That rules out four in
  a row on 5 by 5 and dots and boxes on 3 by 3.
- When the book is going to lose, it does not try to make it hard for you.
- Boards that are mirror images of each other are printed twice.
- The PDF can only print plain English letters.
- There is no luck and nothing hidden: no dice and no cards.

## Licence

MIT
