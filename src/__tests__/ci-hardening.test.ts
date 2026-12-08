import { readFileSync } from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

const workflow = readFileSync(path.join(process.cwd(), '.github/workflows/ci.yml'), 'utf8');

function job(name: string): string {
  const start = workflow.indexOf(`\n  ${name}:`);
  expect(start, `job ${name} no encontrado`).toBeGreaterThan(-1);
  const rest = workflow.slice(start + 1);
  const next = rest.search(/\n {2}[a-zA-Z0-9_-]+:\n/);
  return next === -1 ? rest : rest.slice(0, next);
}

describe('Endurecimiento del workflow CI (D-04/D-05/D-06)', () => {
  it('declara permisos mínimos de solo lectura a nivel global', () => {
    expect(workflow).toMatch(/^permissions:\n {2}contents: read$/m);
  });

  it('cancela ejecuciones redundantes de la misma rama sin matar main ni los tags', () => {
    expect(workflow).toMatch(/^concurrency:$/m);
    expect(workflow).toContain('group: ${{ github.workflow }}-${{ github.ref }}');
    expect(workflow).toContain('cancel-in-progress:');
    expect(workflow).toContain("github.ref != 'refs/heads/main'");
    expect(workflow).toContain("!startsWith(github.ref, 'refs/tags/v')");
  });

  it('dispara también en tags v*', () => {
    expect(workflow).toContain("tags: ['v*']");
    expect(workflow).toMatch(/on:\n {2}push:/);
  });

  it('solo publica imágenes Docker desde main o tags de versión', () => {
    const docker = job('docker');
    expect(docker).toContain("github.event_name == 'push'");
    expect(docker).toContain("github.ref == 'refs/heads/main'");
    expect(docker).toContain("startsWith(github.ref, 'refs/tags/v')");
    expect(docker).toContain('packages: write');
  });

  it('no compara refs con comodines (comparación literal que nunca coincide)', () => {
    expect(workflow).not.toContain("github.ref == 'refs/heads/feature/*'");
    expect(workflow).not.toContain("github.ref == 'refs/heads/improve/*'");
  });

  it('despliega a staging únicamente desde main', () => {
    const deploy = job('deploy-staging');
    expect(deploy).toContain("github.event_name == 'push'");
    expect(deploy).toContain("github.ref == 'refs/heads/main'");
    expect(deploy).toContain('environment: staging');
  });

  it('etiqueta las imágenes con la versión semántica del tag', () => {
    expect(workflow.match(/type=semver,pattern=\{\{version\}\}/g)).toHaveLength(2);
    expect(workflow).not.toContain('prefix={{branch}}-');
  });
});
