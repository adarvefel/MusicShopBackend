import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { openApiSpec } from './spec';

const apiDir = path.resolve(__dirname, '../../app/api');
const undocumented = ['/docs', '/openapi.json']; // las propias rutas de documentacion
const methods = ['get', 'post', 'put', 'patch', 'delete'];

function routesInCode(): string[] {
  return (readdirSync(apiDir, { recursive: true }) as string[])
    .filter((f) => f.endsWith('route.ts'))
    .flatMap((file) => {
      const url = ('/' + path.dirname(file).replaceAll('\\', '/')).replace(/\[(?:\.\.\.)?(\w+)\]/g, '{$1}');
      if (undocumented.includes(url)) return [];
      const source = readFileSync(path.join(apiDir, file), 'utf8');
      return [...source.matchAll(/export (?:async )?function (GET|POST|PUT|PATCH|DELETE)\b/g)].map(
        (m) => `${m[1].toLowerCase()} ${url}`,
      );
    })
    .sort();
}

describe('openApiSpec', () => {
  it('documenta exactamente las rutas y metodos que existen', () => {
    const documented = Object.entries(openApiSpec.paths)
      .flatMap(([url, ops]) => Object.keys(ops).filter((k) => methods.includes(k)).map((m) => `${m} ${url}`))
      .sort();
    expect(documented).toEqual(routesInCode());
  });
});
