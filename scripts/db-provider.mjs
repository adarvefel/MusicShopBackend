#!/usr/bin/env node
// Selector de proveedor de BD (sqlite | postgresql) segun DATABASE_URL.
// Fuente unica del modelo: prisma/schema.template.prisma. Genera:
//   prisma/schema.prisma           (sqlite,     migraciones en prisma/migrations)
//   prisma/postgres/schema.prisma  (postgresql, migraciones en prisma/postgres/migrations)
// Uso: node scripts/db-provider.mjs [print|sync|ensure|check|prisma <args...>]
// Nunca imprime el contenido de .env ni la URL.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const SCHEMAS = {
  sqlite: 'prisma/schema.prisma',
  postgresql: 'prisma/postgres/schema.prisma',
};
export const MIGRATIONS = {
  sqlite: 'prisma/migrations',
  postgresql: 'prisma/postgres/migrations',
};
const TEMPLATE = 'prisma/schema.template.prisma';

/** 'file:...' -> sqlite; 'postgresql://' o 'postgres://' -> postgresql. Si no, lanza Error. */
export function detectProvider(url) {
  if (typeof url !== 'string' || url.trim() === '') {
    throw new Error('DATABASE_URL no esta definida (usa "file:./dev.db" o "postgresql://...").');
  }
  const u = url.trim().replace(/^["']|["']$/g, '');
  if (/^file:/i.test(u)) return 'sqlite';
  if (/^postgres(ql)?:\/\//i.test(u)) return 'postgresql';
  throw new Error('DATABASE_URL no reconocida: debe empezar por "file:" (sqlite) o "postgresql://" (postgres).');
}

/** Lee DATABASE_URL de process.env o, si falta, de .env (sin imprimirlo). */
export function loadDatabaseUrl(env = process.env, envFile = path.join(root, '.env')) {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (!fs.existsSync(envFile)) return undefined;
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?DATABASE_URL\s*=\s*(.*?)\s*$/);
    if (m) return m[1].replace(/^(["'])(.*)\1$/, '$2');
  }
  return undefined;
}

export function renderSchema(template, provider) {
  const header = `// GENERADO desde prisma/schema.template.prisma (provider ${provider}). NO editar: ejecuta "npm run db:sync".\n`;
  return header + template.replaceAll('__PROVIDER__', provider);
}

const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const lf = (s) => s.replace(/\r\n/g, '\n');
const normalize = (s) => s.replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ').trim();

export function sync() {
  const template = lf(read(TEMPLATE));
  for (const [provider, rel] of Object.entries(SCHEMAS)) {
    const out = path.join(root, rel);
    const content = renderSchema(template, provider);
    if (!fs.existsSync(out) || lf(fs.readFileSync(out, 'utf8')) !== content) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, content);
    }
  }
}

const activeProvider = () => detectProvider(loadDatabaseUrl());
const prismaBin = () => path.join(root, 'node_modules', 'prisma', 'build', 'index.js');

function runPrisma(provider, args) {
  const env = { ...process.env, DATABASE_URL: loadDatabaseUrl() };
  const r = spawnSync(process.execPath, [prismaBin(), ...args, '--schema', SCHEMAS[provider]], {
    cwd: root, env, stdio: 'inherit',
  });
  return r.status ?? 1;
}

/** Sincroniza schemas y genera el cliente solo si el actual no corresponde al schema activo
 *  (evita regenerar, y bloquear el engine en Windows, cuando no hace falta). */
function ensure() {
  const provider = activeProvider();
  sync();
  const generated = path.join(root, 'node_modules', '.prisma', 'client', 'schema.prisma');
  const want = normalize(read(SCHEMAS[provider]));
  if (fs.existsSync(generated) && normalize(fs.readFileSync(generated, 'utf8')) === want) return;
  const code = runPrisma(provider, ['generate']);
  if (code !== 0) process.exit(code);
}

const stripTs = (name) => name.replace(/^\d+_/, '');
function listMigrations(rel) {
  const dir = path.join(root, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
}

/** Devuelve la lista de problemas (vacia = coherente). */
export function check() {
  const problems = [];
  const template = lf(read(TEMPLATE));
  for (const [provider, rel] of Object.entries(SCHEMAS)) {
    if (!fs.existsSync(path.join(root, rel)) || lf(read(rel)) !== renderSchema(template, provider)) {
      problems.push(`${rel} no deriva de ${TEMPLATE}: ejecuta "npm run db:sync".`);
    }
    const lock = path.join(MIGRATIONS[provider], 'migration_lock.toml');
    if (!fs.existsSync(path.join(root, lock)) || !read(lock).includes(`provider = "${provider}"`)) {
      problems.push(`${lock} falta o su provider no es "${provider}".`);
    }
  }
  const a = listMigrations(MIGRATIONS.sqlite).map(stripTs);
  const b = listMigrations(MIGRATIONS.postgresql).map(stripTs);
  if (a.join() !== b.join()) {
    problems.push(`Las migraciones divergen (sqlite: [${a}] vs postgresql: [${b}]). Cada cambio debe existir en ambas con el mismo nombre.`);
  }
  for (const [provider, rel] of Object.entries(SCHEMAS)) {
    const url = provider === 'sqlite' ? 'file:./check.db' : 'postgresql://u:p@localhost:5432/check';
    const r = spawnSync(process.execPath, [prismaBin(), 'validate', '--schema', rel], {
      cwd: root, encoding: 'utf8', env: { ...process.env, DATABASE_URL: url },
    });
    if (r.status !== 0) problems.push(`prisma validate fallo para ${provider}:\n${r.stderr || r.stdout}`);
  }
  return problems;
}

function main() {
  const [cmd = 'print', ...rest] = process.argv.slice(2);
  try {
    switch (cmd) {
      case 'print':
        console.log(activeProvider());
        break;
      case 'sync':
        sync();
        console.log('schemas sincronizados desde prisma/schema.template.prisma');
        break;
      case 'ensure':
        ensure();
        break;
      case 'check': {
        const problems = check();
        if (problems.length) {
          console.error(problems.join('\n'));
          process.exit(1);
        }
        console.log('OK: ambos schemas derivan del template y las migraciones son coherentes.');
        break;
      }
      case 'prisma': {
        const provider = activeProvider();
        sync();
        process.exit(runPrisma(provider, rest));
        break;
      }
      default:
        console.error(`Comando desconocido: ${cmd}`);
        process.exit(2);
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
