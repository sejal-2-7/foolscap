/**
 * Perfect play. Looks at everything that can still happen, and remembers
 * every position it has seen, so each one is worked out only once.
 *
 * @template {import('../games/game.js').Position} P
 */
export class Solver {
  /** @param {import('../games/game.js').Game<P>} game @param {number} [limit] the most positions to remember */
  constructor(game, limit = 3_000_000) {
    this.game = game;
    this.limit = limit;
    /** @type {Map<string, number>} */
    this.known = new Map();
  }

  /** How much more the reader will win than the book from here, if both play perfectly. @param {P} p @returns {number} */
  value(p) {
    if (p.over) return 0;
    const reader = p.turn === 'reader';
    const name = (reader ? 'r' : 'b') + this.game.ahead(p);
    const known = this.known.get(name);
    if (known !== undefined) return known;

    // Nobody can do better than this, so there is no need to look further.
    const most = reader ? this.game.most(p) : -this.game.most(p);
    let best = -most;
    for (const move of this.game.moves(p)) {
      const value = this.after(p, move);
      if (reader ? value > best : value < best) best = value;
      if (best === most) break;
    }
    if (this.known.size >= this.limit) {
      throw new TooBig(`This game has more than ${this.limit.toLocaleString('en')} positions to think about, which is too many for now.`);
    }
    this.known.set(name, best);
    return best;
  }

  /** The same, if this move is made. @param {P} p @param {number} move */
  after(p, move) {
    return this.game.gain(p, move) + this.value(this.game.play(p, move));
  }

  /** Every move that is as good as any other. @param {P} p @returns {number[]} */
  best(p) {
    const moves = this.game.moves(p);
    const values = moves.map((m) => this.after(p, m));
    const best = p.turn === 'reader' ? Math.max(...values) : Math.min(...values);
    return moves.filter((_, i) => values[i] === best);
  }
}

export class TooBig extends Error {}
