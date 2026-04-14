#!/usr/bin/env node
import { rolldown } from 'rolldown';
import path from 'path';

const srcDir = path.resolve('src');
const bundle = await rolldown({
  input: { main: path.join(srcDir, 'main.js') },
});

const output = await bundle.write({ dir: 'dist', format: 'esm' });
const chunks = output.output.filter(o => o.type === 'chunk');
const entry = chunks.filter(c => c.isEntry).length;
const dynamic = chunks.filter(c => c.isDynamicEntry).length;
const common = chunks.filter(c => !c.isEntry && !c.isDynamicEntry).length;
console.log('Total: ' + chunks.length + ' chunks (entry=' + entry + ', dynamic=' + dynamic + ', common=' + common + ')');
await bundle.close();
