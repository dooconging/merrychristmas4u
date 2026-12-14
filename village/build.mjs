// 소복소복 마을 빌드: public을 dist로 복사하고 화면 코드를 묶습니다.
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
const dev = process.argv.includes('--dev');
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true, filter: (p) => !p.endsWith('.DS_Store') });
await build({
  entryPoints: { app: 'client/main.js', 'admin/admin': 'client/admin.js' },
  outdir: 'dist', bundle: true, minify: !dev, sourcemap: dev, format: 'esm',
  target: ['safari16', 'chrome110'], legalComments: 'linked',
});
console.log('소복소복 마을 빌드 완료 → dist/');
