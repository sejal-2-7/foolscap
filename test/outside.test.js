import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { makeBook } from '../src/book/make.js';
import { gameFor } from '../src/games/index.js';
import { layOut } from '../src/print/layout.js';
import { fileFor, makeServer } from '../src/server/server.js';
import { coverLines, tellSharing, tellSize, tellValue } from '../src/view/tell.js';

const CLI = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = promisify(execFile);

/** @param {number} port @param {string} path @param {{host?: string, method?: string}} [options] */
function ask(port, path, { host = `127.0.0.1:${port}`, method = 'GET' } = {}) {
  return new Promise((resolve, reject) => {
    const r = request({ port, host: '127.0.0.1', path, method, headers: { host } }, async (response) => {
      let body = '';
      for await (const part of response) body += part;
      resolve({ status: response.statusCode, headers: response.headers, body });
    });
    r.on('error', reject);
    r.end();
  });
}

test('a book is described in plain sentences', () => {
  const book = makeBook(gameFor('dots-and-boxes'));
  const layout = layOut(book.game, book.boards.length);
  assert.equal(tellSize(book, layout), '287 boards on 16 pages, 1 mm thick.');
  assert.equal(tellSharing(book), 'If no board were shared, it would take 18,855: 66 times as many.');
  assert.equal(tellValue(book), 'You can win by 2 boxes, if you make no mistake.');
  assert.equal(tellValue(makeBook(gameFor('dots:1x1'))), 'The book wins by 1 box, even if you make no mistake.');
  assert.equal(tellValue(makeBook(gameFor('tic-tac-toe'))), 'If you make no mistake, it is a draw.');
  const lines = coverLines(book, layout, (text) => text.length < 60);
  assert.ok(lines.every((l) => l.text.length < 60));
  assert.equal(lines.at(-1)?.text, 'Start at number 1.');
});

test('the server gives out the page and nothing else', async (t) => {
  const server = makeServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const home = await ask(port, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<title>Foolscap<\/title>/);
  assert.match(home.headers['content-security-policy'], /default-src 'none'/);
  assert.equal((await ask(port, '/src/book/make.js')).status, 200);
  assert.equal((await ask(port, '/', { method: 'HEAD' })).body, '');
  assert.equal((await ask(port, '/', { method: 'POST' })).status, 405);
  assert.equal((await ask(port, '/', { host: 'evil.example' })).status, 421);
  for (const path of ['/package.json', '/web/../package.json', '/web/%2e%2e/package.json', '/src/..%2fpackage.json', '/.git/config', '/web', '/web/missing.js', '/%', '/web/%00.js']) {
    assert.equal((await ask(port, path)).status, 404, path);
  }
  for (const path of ['/../etc/passwd.js', '/web/../../x.js', '/webby/x.js', '/web\\..\\x.js', '/test/games.test.js']) assert.equal(fileFor(path), undefined);
});

test('the command line prints a book and checks it', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'foolscap-'));
  const out = join(folder, 'dots.pdf');
  const made = await run('node', [CLI, 'make', 'dots-and-boxes', '--first', 'book', '--out', out]);
  assert.match(made.stdout, /119 boards on 7 pages/);
  assert.match((await run('node', [CLI, 'check', out])).stdout, /Played all 3,024 games[^]*best you can get is a loss\. Nobody ever beats this book\./);
  await run('node', [CLI, 'make', 'tic-tac-toe', '--paper', 'A4'], { cwd: folder });
  assert.equal((await readFile(join(folder, 'tic-tac-toe.pdf'))).subarray(0, 5).toString(), '%PDF-');
  assert.match((await run('node', [CLI, 'facts', 'dots:3x1'])).stdout, /81 boards on/);
});

test('mistakes on the command line are explained', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'foolscap-'));
  await writeFile(join(folder, 'x.pdf'), 'hello');
  /** @type {[string[], RegExp][]} */
  const mistakes = [
    [['mkae'], /no command called "mkae"/],
    [['make'], /Which game/],
    [['make', 'chess'], /no game called "chess"/],
    [['make', 'tic-tac-toe', '--first', 'me'], /reader or the book/],
    [['make', 'tic-tac-toe', '--paper', 'A9'], /no paper called "A9"/],
    [['check'], /Which book/],
    [['check', join(folder, 'x.pdf')], /not a PDF/],
  ];
  for (const [args, message] of mistakes) {
    await assert.rejects(run('node', [CLI, ...args]), (/** @type {any} */ e) => e.code === 1 && message.test(e.stderr));
  }
});
