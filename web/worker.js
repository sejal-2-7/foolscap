/** Thinking about a game can take many seconds. It happens here, so the page never freezes. */

import { makeBook } from '../src/book/make.js';
import { gameFor } from '../src/games/index.js';

addEventListener('message', ({ data: { spec, first } }) => {
  try {
    const { boards, value, thought } = makeBook(gameFor(spec), { first });
    // A game is made of functions, which cannot be sent. The page makes its own.
    postMessage({ boards, value, thought });
  } catch (error) {
    postMessage({ problem: error instanceof Error ? error.message : String(error) });
  }
});

