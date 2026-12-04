import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
await cp('public','dist',{recursive:true,filter:p=>!p.endsWith('.DS_Store')});
// 3D 카드(three)는 별도 파일로 나눠 첫 화면 뒤에 불러옵니다.
await build({entryPoints:{app:'src/main.jsx'},outdir:'dist',bundle:true,splitting:true,chunkNames:'chunks/[name]-[hash]',minify:true,format:'esm',target:['safari16','chrome110'],define:{'process.env.NODE_ENV':'"production"'},legalComments:'linked'});
console.log('초대장 빌드 완료 → dist/');
