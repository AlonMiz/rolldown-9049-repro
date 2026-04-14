#!/usr/bin/env node
/**
 * Reproduction for rolldown#9049 — chunk optimizer regression from #8371
 * 
 * Generates a project with:
 *   - 1 main entry (statically imports 15 services, dynamically imports 200 routes)
 *   - 200 route modules (each imports 2-3 services + 1 util)
 *   - 50 service modules (each imports 2-3 utils)
 *   - 20 utility modules (leaf nodes)
 *
 * The overlapping service/util dependencies across routes create shared chunks.
 * PR #8371's overly-conservative cycle detection blocks legitimate merges,
 * creating ~35 extra common chunks.
 *
 * Expected results:
 *   rolldown@1.0.0-rc.4  → 236 chunks (35 common)  ← before #8371
 *   rolldown@1.0.0-rc.5  → 256 chunks (55 common)  ← after #8371, +20 extra
 *   rolldown@1.0.0-rc.15 → 271 chunks (70 common)  ← latest, +35 extra
 */
import fs from 'fs';
import path from 'path';

const OUTPUT = process.argv[2] || '.';
const ROUTES = 200;
const SERVICES = 50;
const UTILS = 20;

fs.mkdirSync(path.join(OUTPUT, 'src/routes'), { recursive: true });
fs.mkdirSync(path.join(OUTPUT, 'src/services'), { recursive: true });
fs.mkdirSync(path.join(OUTPUT, 'src/utils'), { recursive: true });

// Utility modules (leaf nodes)
for (let i = 0; i < UTILS; i++) {
  fs.writeFileSync(
    path.join(OUTPUT, 'src/utils/util' + i + '.js'),
    "export const val" + i + " = 'u" + i + "';\n" +
    "export function fn" + i + "(x) { return x + val" + i + "; }\n"
  );
}

// Service modules (each imports 2-3 utils, deduplicated)
for (let i = 0; i < SERVICES; i++) {
  const utilSet = new Set();
  utilSet.add(i % UTILS);
  let c = (i + 3) % UTILS;
  while (utilSet.has(c)) c = (c + 1) % UTILS;
  utilSet.add(c);
  c = (i + 7) % UTILS;
  while (utilSet.has(c)) c = (c + 1) % UTILS;
  utilSet.add(c);
  const utils = [...utilSet];

  let code = '';
  for (const u of utils) {
    code += "import { val" + u + ", fn" + u + " } from '../utils/util" + u + ".js';\n";
  }
  code += "export function svc" + i + "(d) { return " +
    utils.map(u => "fn" + u + "(d)").join(" + ':' + ") + "; }\n";
  code += "export const SVC" + i + " = 's" + i + "';\n";
  fs.writeFileSync(path.join(OUTPUT, 'src/services/svc' + i + '.js'), code);
}

// Route modules (each imports 2-3 services + 1 util)
for (let i = 0; i < ROUTES; i++) {
  const svcSet = new Set();
  svcSet.add(i % SERVICES);
  let c = (i + 11) % SERVICES;
  while (svcSet.has(c)) c = (c + 1) % SERVICES;
  svcSet.add(c);
  if (i % 2 === 0) {
    c = (i * 7 + 3) % SERVICES;
    while (svcSet.has(c)) c = (c + 1) % SERVICES;
    svcSet.add(c);
  }
  const svcs = [...svcSet];

  let code = '';
  for (const s of svcs) {
    code += "import { svc" + s + " } from '../services/svc" + s + ".js';\n";
  }
  const directUtil = (i + 5) % UTILS;
  code += "import { val" + directUtil + " } from '../utils/util" + directUtil + ".js';\n";
  code += "export function render() {\n";
  code += "  return " + svcs.map(s => "svc" + s + "('r" + i + "')").join(" + ") + " + val" + directUtil + ";\n";
  code += "}\n";
  fs.writeFileSync(path.join(OUTPUT, 'src/routes/route' + i + '.js'), code);
}

// Main entry
{
  let code = '';
  for (let i = 0; i < Math.min(15, SERVICES); i++) {
    code += "import { svc" + i + " } from './services/svc" + i + ".js';\n";
  }
  code += "\n// Side effect to prevent tree-shaking\n";
  code += "document.title = [" + Array.from({length: Math.min(15, SERVICES)}, (_, i) => "svc" + i + "('i')").join(', ') + "].join('');\n\n";
  code += "const routes = {};\n";
  for (let i = 0; i < ROUTES; i++) {
    code += "routes['r" + i + "'] = () => import('./routes/route" + i + ".js');\n";
  }
  code += "\nconst routeName = location.hash.slice(1) || 'r0';\n";
  code += "if (routes[routeName]) {\n";
  code += "  routes[routeName]().then(m => { document.body.textContent = m.render(); });\n";
  code += "}\n";
  fs.writeFileSync(path.join(OUTPUT, 'src/main.js'), code);
}

console.log('Generated: ' + ROUTES + ' routes, ' + SERVICES + ' services, ' + UTILS + ' utils');
