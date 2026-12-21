// 소복소복 마을 빌드: public을 dist로 복사하고 화면 코드를 묶습니다.
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
const dev = process.argv.includes('--dev');
// 주소 옮기기(client/move.js): 옛 주소로 온 사람을 새 주소로 보내요. 로컬 시험에서는 localhost → 127.0.0.1
const MOVE_FROM = dev ? 'localhost:8787' : 'sobok-village.sobok-village.workers.dev,www.sobokvillage.com';
const MOVE_TO = dev ? 'http://127.0.0.1:8787' : 'https://sobokvillage.com';
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true, filter: (p) => !p.endsWith('.DS_Store') });
await build({
  entryPoints: { app: 'client/main.js', 'admin/admin': 'client/admin.js' },
  outdir: 'dist', bundle: true, minify: !dev, sourcemap: dev, format: 'esm',
  target: ['safari16', 'chrome110'], legalComments: 'linked',
  define: { MOVE_FROM: JSON.stringify(MOVE_FROM), MOVE_TO: JSON.stringify(MOVE_TO) },
});
console.log('소복소복 마을 빌드 완료 → dist/');
