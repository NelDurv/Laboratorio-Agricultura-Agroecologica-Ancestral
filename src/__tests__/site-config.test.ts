import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { buildSitemap, SITE_URL, SITEMAP_ROUTES } from '../../shared/site';

const ROOT = process.cwd();

describe('configuración de sitio (N-64/N-68/N-69)', () => {
  it('usa un único dominio canónico .com', () => {
    expect(SITE_URL).toBe('https://agriculturaantigua.com');
  });

  it('el sitemap incluye todas las rutas públicas y el dominio', () => {
    const xml = buildSitemap('https://agriculturaantigua.com', '2026-11-17');

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    for (const route of SITEMAP_ROUTES) {
      expect(xml).toContain(`<loc>https://agriculturaantigua.com${route}</loc>`);
    }
  });

  it('robots.txt apunta a un sitemap existente en el build', () => {
    const robots = fs.readFileSync(path.join(ROOT, 'public', 'robots.txt'), 'utf-8');
    expect(robots).toContain('Sitemap: https://agriculturaantigua.com/sitemap.xml');
    expect(robots).not.toContain('sitemap-index.xml');
  });

  it('llms.txt no anuncia endpoints inexistentes', () => {
    const llms = fs.readFileSync(path.join(ROOT, 'public', 'llms.txt'), 'utf-8');
    for (const phantom of ['/api/courses', '/api/documents', '/api/recipes', '/api/campus', '/api/glossary', '/api/ai-manifest', '/api/recommend']) {
      expect(llms).not.toContain(phantom);
    }
    expect(llms).toContain('/api/status');
    expect(llms).toContain('/api/rag/search');
  });

  it('el árbol src/ no conserva el dominio antiguo .org', () => {
    const offenders: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(tsx?|html|txt)$/.test(entry.name)) {
          const content = fs.readFileSync(full, 'utf-8');
          if (content.includes('agricultura-antigua.org')) offenders.push(full);
        }
      }
    };

    walk(path.join(ROOT, 'src'));
    walk(path.join(ROOT, 'public'));

    expect(offenders).toEqual([]);
  });
});
