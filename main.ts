// Dewdrop Acres — the script that hands the game in.
//
// What it does, in order:
//   1. Stages a clean copy of game/ and screenshots/ into the hand-in folder.
//   2. Asks the vendored make.fun library to summarise that folder as dossier.json.
//   3. If the library refuses the entry, lists every reason it found and exits 1.
//
// The hand-in folder is MAKEFUN_OUTPUT_DIR when set, /output otherwise. Run it
// outside the grader with e.g. `MAKEFUN_OUTPUT_DIR=out node main.ts`.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Folder this script lives in — game/ and screenshots/ sit beside it.
const projectDir = fileURLToPath(new URL('.', import.meta.url));
const handInDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's limits (see the kit's reference/gate.json). Only text_max_bytes
// changes how big the dossier may be; the rest mirror rules the scorer itself
// enforces, so an entry that breaks one here would be refused there too.
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageGame(): void {
  mkdirSync(handInDir, { recursive: true });
  cpSync(join(projectDir, 'game'), join(handInDir, 'game'), { recursive: true });
  mkdirSync(join(handInDir, 'screenshots'), { recursive: true });
  const shots = join(projectDir, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(handInDir, 'screenshots'), { recursive: true });
}

function handIn(): void {
  stageGame();
  try {
    writeFileSync(join(handInDir, 'dossier.json'), buildDossier(handInDir, limits));
  } catch (thrown) {
    if (!(thrown instanceof DossierError)) throw thrown;
    // buildDossier gives up at the first problem it meets; walk the staged
    // folder ourselves so the player sees all of them at once instead of
    // fixing one, re-running, and meeting the next.
    console.error(refusalSummary(handInDir, thrown));
    process.exitCode = 1;
  }
}

handIn();

// ---------------------------------------------------------------------------
// Why the dossier was refused, every reason at once
// ---------------------------------------------------------------------------

const fmt = (n: number): string => n.toLocaleString('en-US');

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

interface TreeNote {
  files: { rel: string; bytes: number }[];
  dirs: string[];
  entries: number;
  problems: string[];
  perTopDir: Map<string, number>;
}

function walkGameTree(folder: string): TreeNote {
  const note: TreeNote = { files: [], dirs: [], entries: 0, problems: [], perTopDir: new Map() };
  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.shift()!;
    const abs = rel === '' ? folder : join(folder, rel);
    let children;
    try {
      children = readdirSync(abs, { withFileTypes: true });
    } catch {
      note.problems.push(`refused: game/${rel === '' ? '' : `${rel}/`} cannot be listed`);
      continue;
    }
    for (const child of children) {
      const childRel = rel === '' ? child.name : `${rel}/${child.name}`;
      const pathBytes = Buffer.byteLength(childRel);
      if (pathBytes > (limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        note.problems.push(
          `refused: game/${childRel} path is ${fmt(pathBytes)} bytes (limit ${fmt(limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`,
        );
      }
      note.entries++;
      const stats = lstatSync(join(folder, childRel));
      if (stats.isDirectory()) {
        note.dirs.push(childRel);
        pending.push(childRel);
      } else if (stats.isFile()) {
        note.files.push({ rel: childRel, bytes: stats.size });
      } else {
        note.problems.push(`refused: game/${childRel} is a link or special file, not a plain file or directory`);
      }
      if (rel !== '') {
        const top = childRel.split('/')[0]!;
        note.perTopDir.set(top, (note.perTopDir.get(top) ?? 0) + 1);
      }
    }
  }
  return note;
}

function gameComplaints(folder: string): string[] {
  const out: string[] = [];
  const gameDir = join(folder, 'game');
  if (!isDir(gameDir)) {
    out.push('refused: game/ is missing or not a directory (it holds the static files, index.html at its root)');
    return out;
  }
  const tree = walkGameTree(gameDir);
  out.push(...tree.problems.slice(0, 5));
  if (tree.problems.length > 5) {
    out.push(`refused: ... and ${fmt(tree.problems.length - 5)} more paths under game/ over the path limit`);
  }
  const maxEntries = limits.game_max_files ?? Infinity;
  if (tree.entries > maxEntries) {
    const busiest = [...tree.perTopDir.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
    out.push(
      `refused: game/ has ${fmt(tree.entries)} entries (limit ${fmt(maxEntries)})${busiest.length > 0 ? `; busiest: ${busiest.join(', ')}` : ''}`,
    );
  }
  const maxBytes = limits.game_max_bytes ?? Infinity;
  const totalBytes = tree.files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > maxBytes) {
    const biggest = [...tree.files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.rel} (${fmt(f.bytes)} bytes)`);
    out.push(`refused: game/ files total ${fmt(totalBytes)} bytes (limit ${fmt(maxBytes)}); largest: ${biggest.join(', ')}`);
  }
  const index = tree.files.find((f) => f.rel === 'index.html');
  if (tree.dirs.includes('index.html')) out.push('refused: game/index.html is a directory, not the page');
  else if (index === undefined) out.push('refused: game/index.html is missing (the page a browser opens, at game/ root)');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    out.push(`refused: game/index.html is ${fmt(index.bytes)} bytes (limit ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
  return out;
}

function screenshotComplaints(folder: string): string[] {
  const out: string[] = [];
  const shotsDir = join(folder, 'screenshots');
  const shotLimit = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const shotBytesLimit = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    out.push('refused: screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, first by name is the cover)');
    return out;
  }
  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    out.push('refused: screenshots/ cannot be listed');
    return out;
  }
  if (names.length === 0) out.push('refused: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > shotLimit) {
    out.push(`refused: screenshots/ has ${fmt(names.length)} files (limit ${fmt(shotLimit)}): ${names.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      out.push(`refused: screenshots/${name}: names are letters, digits and . _ -, 1 to 128 characters, never starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > shotBytesLimit) {
      out.push(`refused: screenshots/${name} is ${fmt(bytes)} bytes (limit ${fmt(shotBytesLimit)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      out.push(`refused: screenshots/${name} is neither PNG nor JPEG (screenshots/ holds images only)`);
    }
  }
  return out;
}

/** Everything wrong with the staged folder, game tree plus screenshots. */
function allComplaints(folder: string): string[] {
  return [...gameComplaints(folder), ...screenshotComplaints(folder)];
}

/** The text printed on stderr when buildDossier refuses: each problem found, then its own message. */
function refusalSummary(folder: string, err: Error): string {
  let problems: string[] = [];
  try {
    problems = allComplaints(folder);
  } catch {
    // A file vanished mid-walk; the library's own message below still names the refusal.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: the dossier was refused (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(the library stopped at the first problem it met: ${err.message})`,
  ].join('\n');
}
