import { readFileSync } from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

const root = process.cwd();

function source(relative: string): string {
  return readFileSync(path.join(root, relative), 'utf8');
}

function job(workflow: string, name: string): string {
  const start = workflow.indexOf(`\n  ${name}:`);
  expect(start, `job ${name} no encontrado`).toBeGreaterThan(-1);
  const rest = workflow.slice(start + 1);
  const next = rest.search(/\n {2}[a-zA-Z0-9_-]+:\n/);
  return next === -1 ? rest : rest.slice(0, next);
}

describe('configuración de operación (D-07/D-08/D-15/N-15)', () => {
  const workflow = source('.github/workflows/ci.yml');

  it('da 60 minutos a la evaluación RAG (D-08)', () => {
    expect(job(workflow, 'rag-eval')).toContain('timeout-minutes: 60');
  });

  it('no usa sleeps para esperar servicios (D-07)', () => {
    expect(workflow).not.toMatch(/run:.*\bsleep\b/);
    expect(workflow).not.toMatch(/\bsleep \d+/);
  });

  it('Playwright publica list y html en CI (D-15)', () => {
    const config = source('playwright.config.ts');
    expect(config).toContain("reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'html'");
  });

  it('el boundary de Suspense envuelve al Outlet (N-15)', () => {
    const orchestrator = source('src/components/InterfaceOrchestrator.tsx');
    expect(orchestrator).toMatch(/<React\.Suspense[^>]*>\s*<Outlet \/>\s*<\/React\.Suspense>/);
  });

  it('ESLint espera a que pasen los tests (Q-09)', () => {
    expect(job(workflow, 'eslint')).toContain('needs: [test]');
  });

  it('Chroma y Redis usan volúmenes con nombre y no logs del host (N-57)', () => {
    const compose = source('docker-compose.yml');
    expect(compose).toContain('- chroma_data:/chroma/chroma');
    expect(compose).toContain('- redis_data:/data');
    expect(compose).not.toContain('./chroma_data');
    expect(compose).not.toContain('./redis_data');
    expect(compose).not.toContain('./logs');
    expect(compose).toMatch(/^volumes:\n(?: {2}\w+:\n)+/m);
  });
});
