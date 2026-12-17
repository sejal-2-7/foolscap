import assert from 'node:assert/strict';
import test from 'node:test';
import { makeBook, withoutSharing } from '../src/book/make.js';
import { Solver, TooBig } from '../src/book/solve.js';
import { refereeFor } from '../src/check/referee.js';
import { gameFor, NAMED } from '../src/games/index.js';
import { random } from './support/random.js';

const SMALL = ['line:3x3:3', 'line:3x3:3:drop', 'line:4x3:3', 'line:2x3:2', 'line:4x4:3:drop', 'line:4x4:4:drop', 'line:3x4:3', 'dots:1x1', 'dots:1x2', 'dots:2x2', 'dots:3x1', 'dots:3x2'];

/** The marks of a position, the way somebody sees them on paper. @param {import('../src/games/game.js').Game<any>} game @param {any} p */
function seen(game, p) {
  const marks = new Set();
  for (const ink of game.draw(p)) {
    const middle = (/** @type {number} */ a, /** @type {number} */ b) => Math.round(((a + b) / 2) * 100) / 100;
    if (ink.kind === 'ring') marks.add(`ring ${ink.x} ${ink.y}`);
    if (ink.kind === 'line' && ink.pen !== 'grid') {
      const slanting = ink.x1 !== ink.x2 && ink.y1 !== ink.y2;
      marks.add(`${slanting ? 'cross' : 'line'} ${middle(ink.x1, ink.x2)} ${middle(ink.y1, ink.y2)}`);
    }
  }
  return marks;
}

test('the games and the referee agree on every move of 3,000 random games', () => {
  const next = random(1);
  for (const spec of SMALL) {
    const game = gameFor(spec);
    const referee = refereeFor(spec);
    assert.equal(game.spec, spec);
    for (let i = 0; i < 250; i++) {
      let p = game.start(i % 2 ? 'reader' : 'book');
      /** @type {Set<string>} */
      let sheet = new Set(referee.empty);
      for (;;) {
        assert.equal(p.over, referee.winner(sheet), `${spec} ${p.key}`);
        if (p.over) {
          assert.deepEqual(game.moves(p), []);
          break;
        }
        const places = game.moves(p).map((m) => `${game.place(m).x} ${game.place(m).y}`);
        assert.deepEqual([...places].sort(), referee.free(sheet).sort());
        const at = Math.floor(next() * places.length);
        const by = p.turn;
        const move = game.moves(p)[at] ?? -1;
        const gain = game.gain(p, move);
        const result = referee.move(sheet, places[at] ?? '', by);
        const after = game.play(p, move);
        assert.deepEqual([...seen(game, after)].sort(), [...result.sheet].sort());
        if (!after.over) assert.equal(after.turn === by, result.again);
        // A move wins something exactly when it makes a line or closes a box.
        assert.equal(gain !== 0, spec.startsWith('dots') ? result.again : after.over === by);
        p = after;
        sheet = result.sheet;
      }
    }
  }
});

test('perfect play is the same as looking at everything without any shortcut', () => {
  for (const spec of ['line:3x3:3', 'line:3x3:3:drop', 'line:2x3:2', 'line:3x4:3:drop', 'dots:1x1', 'dots:1x2', 'dots:3x1']) {
    const game = gameFor(spec);
    /** @type {Map<string, number>} */
    const memory = new Map();
    /** @param {any} p @returns {number} what the reader wins in total, boxes or the game */
    const slow = (p) => {
      if (p.over) return spec.startsWith('dots') ? [...p.boxes].reduce((n, b) => n + (b === 'X' ? 1 : -1), 0) : { reader: 1, draw: 0, book: -1 }[/** @type {'draw'} */ (p.over)];
      const name = p.turn + p.key;
      const known = memory.get(name);
      if (known !== undefined) return known;
      const values = game.moves(p).map((m) => slow(game.play(p, m)));
      const value = p.turn === 'reader' ? Math.max(...values) : Math.min(...values);
      memory.set(name, value);
      return value;
    };
    for (const first of /** @type {const} */ (['reader', 'book'])) {
      const solver = new Solver(game);
      assert.equal(solver.value(game.start(first)), slow(game.start(first)), `${spec} ${first}`);
      // The best moves are also the same, a few moves into the game.
      const next = random(5);
      for (let i = 0; i < 60; i++) {
        let p = game.start(first);
        for (let n = Math.floor(next() * 6); n > 0 && !p.over; n--) p = game.play(p, game.moves(p)[Math.floor(next() * game.moves(p).length)] ?? -1);
        if (p.over) continue;
        const values = game.moves(p).map((m) => slow(game.play(p, m)));
        const best = p.turn === 'reader' ? Math.max(...values) : Math.min(...values);
        assert.deepEqual(solver.best(p), game.moves(p).filter((_, i) => values[i] === best));
      }
    }
  }
});

test('what is known about these games is true here too', () => {
  const value = (/** @type {string} */ name) => makeBook(gameFor(name)).value;
  assert.equal(value('tic-tac-toe'), 0);
  assert.equal(value('line:4x3:3'), 1); // three in a row on a wider board is won by whoever starts
  assert.equal(value('four-in-a-row'), 0);
  assert.equal(value('dots:1x1'), -1); // the fourth line closes the only box, and the second player draws it
});

test('every board is printed once, and leads only to boards that exist', () => {
  for (const spec of SMALL) {
    for (const first of /** @type {const} */ (['reader', 'book'])) {
      const { game, boards } = makeBook(gameFor(spec), { first });
      assert.equal(new Set(boards.map((b) => b.position.key)).size, boards.length);
      boards.forEach(({ number, position, choices }, i) => {
        assert.equal(number, i + 1);
        assert.ok(position.over || position.turn === 'reader');
        assert.deepEqual(choices.map((c) => c.move), position.over ? [] : game.moves(position));
        for (const choice of choices) assert.ok('over' in choice || (choice.to >= 1 && choice.to <= boards.length));
      });
    }
  }
});

test('the sizes of the books have not changed by accident', () => {
  const sizes = ['tic-tac-toe', 'three-in-a-row', 'four-in-a-row', 'dots-and-boxes', 'dots:3x2'].map((name) => makeBook(gameFor(name)).boards.length);
  assert.deepEqual(sizes, [323, 344, 1685, 287, 2245]);
});

test('boards without sharing are counted as if every game were written out', () => {
  for (const spec of ['line:3x3:3', 'dots:1x2', 'dots:3x1']) {
    const book = makeBook(gameFor(spec));
    let all = 0;
    /** @param {number} number */
    const walk = (number) => {
      all++;
      for (const choice of book.boards[number - 1]?.choices ?? []) if ('to' in choice) walk(choice.to);
    };
    walk(1);
    assert.equal(withoutSharing(book), all);
  }
});

test('a game that is too big is refused, not waited for', () => {
  assert.throws(() => makeBook(gameFor('four-in-a-row'), { limit: 100 }), (e) => e instanceof TooBig && /more than 100 boards/.test(e.message));
  assert.throws(() => makeBook(gameFor('four-in-a-row'), { think: 100 }), (e) => e instanceof TooBig && /more than 100 positions/.test(e.message));
});

test('games are found by name or by spec, and nonsense is explained', () => {
  for (const [name, spec] of Object.entries(NAMED)) assert.equal(gameFor(name).spec, spec);
  assert.equal(gameFor('line:3x3:3').title, 'Tic-tac-toe');
  /** @type {[string, RegExp][]} */
  const wrong = [
    ['chess', /no game called "chess"/],
    ['line:1x9:3', /2 to 9 squares/],
    ['line:3x3:4', /line of 4 does not fit/],
    ['dots:7x1', /1 to 6 boxes/],
    ['toString', /no game called/],
  ];
  for (const [spec, message] of wrong) assert.throws(() => gameFor(spec), message);
  assert.throws(() => refereeFor('chess'), /Nobody knows the rules/);
});
