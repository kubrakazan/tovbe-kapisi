// Kullanım:
//   node scripts/render.mjs <konu> [--music=music/fon.mp3] [--still=<kare>]
// Örnek:
//   node scripts/render.mjs chick
//   node scripts/render.mjs butterfly --music=music/fon.mp3
//   node scripts/render.mjs chick --still=300        (tek kare PNG)
import {spawnSync} from 'node:child_process';
import {mkdirSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const topic = args.find((a) => !a.startsWith('--')) ?? 'chick';
const musicArg = args.find((a) => a.startsWith('--music='));
const stillArg = args.find((a) => a.startsWith('--still='));

const defaultMusic = existsSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'music', 'fon.mp3')) ? 'music/fon.mp3' : null;
const props = {topicId: topic, musicFile: musicArg ? musicArg.slice('--music='.length) : defaultMusic};
const outDir = join(root, 'out');
mkdirSync(outDir, {recursive: true});

const remotion = join(root, 'node_modules', '.bin', 'remotion');
const entry = 'src/index.ts';
const common = [`--props=${JSON.stringify(props)}`];

let result;
if (stillArg) {
  const frame = stillArg.slice('--still='.length);
  const out = join(outDir, `${topic}-frame-${frame}.png`);
  result = spawnSync(remotion, ['still', entry, 'ColoringShort', out, `--frame=${frame}`, ...common], {
    cwd: root,
    stdio: 'inherit',
  });
  if (existsSync(out)) console.log(`Kare kaydedildi: ${out}`);
} else {
  const out = join(outDir, `${topic}.mp4`);
  result = spawnSync(remotion, ['render', entry, 'ColoringShort', out, ...common], {
    cwd: root,
    stdio: 'inherit',
  });
  if (existsSync(out)) console.log(`Video hazır: ${out}`);
}
process.exit(result.status ?? 1);
