import { readFileSync } from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

const root = process.cwd();
const css = readFileSync(path.join(root, 'src/index.css'), 'utf8');

function selectorCount(selector: string): number {
  return css.split('\n').filter((line) => line.trim() === selector).length;
}

function source(relative: string): string {
  return readFileSync(path.join(root, relative), 'utf8');
}

describe('endurecimiento del front (N-10/F-09)', () => {
  it('no duplica las utilidades de gradiente', () => {
    expect(selectorCount('.mesh-gradient-warm {')).toBe(1);
    expect(selectorCount('.border-gradient {')).toBe(1);
    expect(selectorCount('.text-gradient {')).toBe(1);
  });

  it('declara la media query de movimiento reducido', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('animation-duration: 0.01ms !important');
    expect(css).toContain('scroll-behavior: auto !important');
  });

  it('todos los scrolls suaves respetan la preferencia', () => {
    const files = [
      'src/layouts/Layout.tsx',
      'src/contexts/BrainContext.tsx',
      'src/components/Chat/ChatInterface.tsx',
      'src/components/RecursosSection.tsx',
      'src/components/Carousel.tsx',
    ];

    for (const file of files) {
      const code = source(file);
      expect(code, `${file} debe importar el helper`).toContain('scrollBehavior');
      expect(code, `${file} no debe fijar behavior: 'smooth'`).not.toContain("behavior: 'smooth'");
    }
  });
});
