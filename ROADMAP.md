# Roadmap

**How big a game fits in a book of 300 pages, and does the book still play
perfectly?** Every session makes a bigger game fit or a book better, and ends
with a PDF that can be opened and played.

The numbers are from this repository on a two-core machine. Where it says
"quick trial", I tried the idea in a throwaway script to see whether the goal
makes sense.

## The first four sessions

### 1. Share more boards (4 to 5 hours)

Turn the book round, or read it in a mirror, and two boards become one.
Choose between equally good answers so that the book comes back to boards it
already has. Do not print a board only to say that the game is over.

- **Now:** four in a row on 5 by 4 needs 18,715 boards. A quick trial of all
  three ideas together got to 5,001.
- **Done when:** it needs fewer than 4,500, and the checker still plays every
  game. On 200 small games, the number of boards equals the fewest possible,
  found by trying every choice of answers.
- **See it:** the same game as two books, before and after, side by side.

### 2. Give the reader a pencil (4 to 5 hours)

In dots and boxes the reader can draw on their own sheet and keep the score.
Then the book only needs to print what it cannot know: its next move.

- **Now:** dots and boxes on 3 by 3 is refused. It has 16.7 million positions.
  A quick trial with a pencil, turning and shared answers got to 15,767
  boards.
- **Done when:** the 3 by 3 book is thought through in under 30 seconds and
  1 GB, has fewer than 15,000 boards, and passes a checker that keeps its own
  pencil sheet through every game.
- **See it:** play it on the page, with the pencil sheet next to the book.

### 3. Print smaller (4 to 5 hours)

Most boards differ from their neighbours by one mark. Print families of
boards as one picture with several rows of numbers, and choose a page size and
order that keep the number of page turns low.

- **Now:** 5 by 4 takes 2,341 pages, with 8 boards on each.
- **Done when:** the 5 by 4 book has 300 pages or fewer, with no text below 6
  points. A second checker that only sees the pages as pixels, drawn by
  pypdfium2, reads the same numbers from every page. `qpdf --check` passes.
- **See it:** the finished 300-page book in Chrome.

### 4. Think further (4 to 6 hours)

Bigger boards need far better thinking: positions packed into bits, good
moves first, all four cores, and no need to remember everything.

- **Now:** 5 by 4 takes 7.5 seconds and 719 MB, and 5 by 5 is refused.
- **Done when:** four in a row on 6 by 5 is solved within 20 minutes and 8 GB,
  every answer for 5 by 4 is the same as before, and 1,000 random positions
  agree with a slow solver.
- **See it:** a page that shows what it is thinking about, and how much it can
  skip.

## The next four

### 5. Your own rules (4 to 5 hours)

A small language for games on paper, with errors that point at the word.
**Done when** 15 games are written in it, each in under 40 lines, the built-in
ones give exactly the same books as before, and the checker takes its rules
from the same text through a separate reader.

### 6. A worthy opponent (3 to 4 hours)

A book that loses should at least make you work for it, and a beginner should
have a chance. **Done when** a losing book always holds out for the most moves
possible, and books for beginners win, draw and lose in shares that were asked
for, within 3% over every game that can be played.

### 7. Luck and secrets (4 to 5 hours)

Roll a die by opening a page at random. Hide the book's cards on pages you are
told not to look at. **Done when** one dice game and one card game play as
perfect books, and the results of every possible game add up to the odds
worked out separately.

### 8. A library (4 to 5 hours)

Some games will never fit in one book. Split them into volumes that send you
to each other as rarely as possible. **Done when** four in a row on 6 by 5,
with the book going first, is a shelf of volumes that the checker can play
through, with fewer than one change of volume in a typical game.

## Later

- Booklets: pages in the right order for folding and stapling.
- Hints, and a page that explains why a move was bad.
- Hindi and other scripts, which need fonts inside the PDF.
- The real four in a row, 7 by 6. I would love to know how thick that book is.
