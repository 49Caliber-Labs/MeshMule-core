import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'dist-lib');

fs.rmSync(outDir, { recursive: true, force: true });

// 1. Emit TypeScript .d.ts declarations
const tscBin = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
execFileSync(process.execPath, [tscBin, '-p', 'tsconfig.lib.json', '--emitDeclarationOnly'], {
  cwd: root,
  stdio: 'inherit',
});

// 2. Bundle clean ESM entrypoints so both Node.js ESM (vite.config.ts) and browser bundlers resolve without extension friction
const externals = [
  'react',
  'react-dom',
  'react/jsx-runtime',
  'lucide-react',
  '@capacitor/core',
  '@capacitor-community/bluetooth-le',
];

const entries = [
  { in: 'src/lib.ts', out: 'dist-lib/lib.js' },
  { in: 'src/mesh-core/index.ts', out: 'dist-lib/mesh-core/index.js' },
  { in: 'src/utils/radioEncoder.ts', out: 'dist-lib/utils/radioEncoder.js' },
  { in: 'src/services/meshtasticRadioService.ts', out: 'dist-lib/services/meshtasticRadioService.js' },
  { in: 'src/components/TacticalRadioModal.tsx', out: 'dist-lib/components/TacticalRadioModal.js' },
];

for (const entry of entries) {
  await esbuild.build({
    entryPoints: [path.join(root, entry.in)],
    outfile: path.join(root, entry.out),
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    jsx: 'automatic',
    external: externals,
  });
}

console.log('Built @49caliber-labs/meshmule-core dist-lib ESM + .d.ts');
