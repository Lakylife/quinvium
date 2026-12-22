// The rounds of a version 3 pool on disk. A committed round can only be proven with the exact shares of its commit; a pool
// server that forgot them (a crash or a restart between the commit and the proof) would lose the pool's bond, and the
// miners the shares of a round that was not committed yet (audit of 22 December 2026, Q-5).
//
// One text file per round, only ever appended to:
//   s <header>          an accepted share; the header carries its miner and credit in extraData
//   c <hash> <hash>…    the shares of a commit, on disk before its transaction leaves
// A line cut off by a crash is skipped.
import { appendFileSync, closeSync, fsyncSync, openSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export class RoundStore {
  /** @param {string} prefix path of the files without the round number, for example <data folder>/pool-0x…-round- */
  constructor(prefix) {
    this.prefix = prefix;
  }

  _file(round) {
    return `${this.prefix}${round}.log`;
  }

  /** @param {string} header encoded header, hex */
  addShare(round, header) {
    // The line break comes first: a line cut off by a crash then cannot swallow the next one.
    appendFileSync(this._file(round), `\ns ${header}\n`, { mode: 0o600 });
  }

  /** Returns once the commit and every share before it are on the disk. */
  addCommit(round, hashes) {
    const fd = openSync(this._file(round), 'a', 0o600);
    try {
      appendFileSync(fd, `\nc ${hashes.join(' ')}\n`);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }

  delete(round) {
    rmSync(this._file(round), { force: true });
  }

  /** @returns {{ round: bigint, shares: string[], commits: string[][] }[]} */
  load() {
    const start = basename(this.prefix);
    const out = [];
    for (const name of readdirSync(dirname(this.prefix))) {
      const number = name.startsWith(start) && /^(\d+)\.log$/.exec(name.slice(start.length))?.[1];
      if (!number) continue;
      const round = { round: BigInt(number), shares: [], commits: [] };
      const text = readFileSync(join(dirname(this.prefix), name), 'utf8');
      // Without the line break at its end the last line is incomplete.
      for (const line of text.slice(0, text.lastIndexOf('\n') + 1).split('\n')) {
        const [kind, ...values] = line.split(' ');
        if (!values.length || !values.every((v) => /^0x[0-9a-f]+$/.test(v))) continue;
        if (kind === 's') round.shares.push(values[0]);
        else if (kind === 'c') round.commits.push(values);
      }
      out.push(round);
    }
    return out;
  }
}
