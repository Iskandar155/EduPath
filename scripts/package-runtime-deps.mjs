// Run on the target OS/architecture after npm ci and prisma generate.
// Produces a NEW dependencies-only directory. Never prune the build workspace.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
if (process.argv.length !== 3) throw Error('Specify a new, empty runtime output path');
const output = resolve(process.argv[2]);
assert.ok(!output.toLowerCase().split(sep).includes('node_modules'), 'Output must be outside node_modules');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const { packages } = read(join(root, 'package-lock.json'));
const excluded = new Set(['prisma','@prisma/config','cheerio','domutils','css-what','parse5','effect','deepmerge-ts']);
const generated = 'node_modules/.prisma/client';
// Prisma formats alignment and reorders block attributes during generation.
const schema = file => readFileSync(join(root,file),'utf8').split('}').map(block =>
  block.split(/\r?\n/).map(line=>line.trim().replace(/[ \t]+/g,' ')).filter(Boolean).sort().join('\n')
).join('}');
assert.ok(schema(join(generated,'schema.prisma')) === schema('prisma/schema.prisma'),
  'Regenerate the Prisma client before packaging');
mkdirSync(output);
let count = 0;
for (const [key, meta] of Object.entries(packages)) {
  // This lockfile's devOptional entries are Prisma CLI and its optional peer tree.
  if (!key || meta.dev || meta.devOptional) continue;
  assert.match(key, /^(?:node_modules\/(?:@[\w.-]+\/)?[\w-][\w.-]*\/?)+$/);
  const src = join(root, key);
  if (meta.optional && !existsSync(src)) continue;
  const pkg = read(join(src, 'package.json'));
  assert.equal(pkg.version,meta.version,key);
  assert.ok(!excluded.has(pkg.name), 'Unexpected runtime dependency: ' + pkg.name);
  cpSync(src, join(output, key), {recursive:true, filter:file => basename(file)!=='node_modules'});
  count++;
}
cpSync(join(root, generated), join(output, generated), {
  recursive:true, filter:file => !/\.tmp\d*$/.test(file)
});
// Inspect the actual output, not just the npm audit classification.
const modules = join(output, 'node_modules');
for (const file of readdirSync(modules,{recursive:true})) {
  if (basename(file) !== 'package.json') continue;
  const {name} = read(join(modules,file));
  assert.ok(!excluded.has(name),'Tooling found in output: '+name);
}
const runtime = createRequire(join(output,'runtime.cjs'));
for (const name of ['@prisma/client','sharp','express','pdfkit','zod']) {
  assert.ok(runtime.resolve(name).startsWith(modules + sep));
}
const {PrismaClient,Prisma} = runtime('@prisma/client');
assert.equal(Prisma.prismaVersion.client, packages['node_modules/@prisma/client'].version);
const client = new PrismaClient();
await client.$disconnect();
const sharp = runtime('sharp');
const bytes = await sharp({create:{width:4,height:4,channels:3,background:'navy'}}).webp().toBuffer();
assert.equal((await sharp(bytes).metadata()).format,'webp');
console.log('Verified runtime dependency tree:',count,'packages;',process.platform,process.arch,
  'Prisma Client',Prisma.prismaVersion.client,'sharp',sharp.versions.sharp);
