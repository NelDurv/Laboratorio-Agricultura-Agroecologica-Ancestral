import { readFileSync } from 'fs';
import path from 'path';
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StructuredData from '../components/StructuredData';
import { ROUTE_META } from '../constants/routeMeta';

const ROOT = process.cwd();

function read(relative: string): string {
  return readFileSync(path.join(ROOT, relative), 'utf8');
}

/** Lee ancho/alto de un JPEG sin dependencias externas (marcador SOF). */
function jpegSize(buffer: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = buffer.readUInt16BE(offset + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isSof) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

afterEach(() => {
  cleanup();
  for (const id of ['ld-org', 'ld-website', 'ld-breadcrumb', 'ld-page']) {
    document.getElementById(id)?.remove();
  }
});

describe('SEO estático en index.html (N-62)', () => {
  const html = read('index.html');

  it('declara las imágenes Open Graph y Twitter con dimensiones', () => {
    expect(html).toContain('property="og:image"');
    expect(html).toContain('https://agriculturaantigua.com/og-default.jpg');
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('property="og:image:alt"');
    expect(html).toContain('property="og:site_name"');
    expect(html).toContain('name="twitter:image"');
    expect(html).toContain('name="twitter:image:alt"');
  });

  it('publica Organization y WebSite una sola vez, sin depender de JavaScript', () => {
    expect(html.match(/"@type": "Organization"/g)).toHaveLength(1);
    expect(html.match(/"@type": "WebSite"/g)).toHaveLength(1);
    expect(html).toContain('"url": "https://agriculturaantigua.com"');
  });

  it('la imagen por defecto existe y es un JPEG de 1200x630', () => {
    const buffer = readFileSync(path.join(ROOT, 'public/og-default.jpg'));
    expect(buffer[0]).toBe(0xff);
    expect(buffer[1]).toBe(0xd8);
    expect(buffer.length).toBeGreaterThan(10_000);
    expect(jpegSize(buffer)).toEqual({ width: 1200, height: 630 });
  });
});

describe('StructuredData por ruta (N-63)', () => {
  it('no duplica Organization/WebSite y sí emite breadcrumb y WebPage', async () => {
    render(
      <MemoryRouter initialEntries={['/campus']}>
        <StructuredData />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(document.getElementById('ld-breadcrumb')).not.toBeNull();
    });

    expect(document.getElementById('ld-org')).toBeNull();
    expect(document.getElementById('ld-website')).toBeNull();

    const breadcrumb = JSON.parse(document.getElementById('ld-breadcrumb')!.textContent!);
    const page = JSON.parse(document.getElementById('ld-page')!.textContent!);

    expect(breadcrumb['@type']).toBe('BreadcrumbList');
    expect(page['@type']).toBe('WebPage');
    expect(page.name).toBe(ROUTE_META['/campus'].title);
  });

  it('actualiza título, descripción y metadatos de imagen al navegar', async () => {
    render(
      <MemoryRouter initialEntries={['/campus']}>
        <StructuredData />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(document.title).toBe(ROUTE_META['/campus'].title);
    });

    const ogImage = document.querySelector('meta[property="og:image"]');
    const twImage = document.querySelector('meta[name="twitter:image"]');
    expect(ogImage?.getAttribute('content')).toBe('https://agriculturaantigua.com/og-default.jpg');
    expect(twImage?.getAttribute('content')).toBe('https://agriculturaantigua.com/og-default.jpg');

    const ogAlt = document.querySelector('meta[property="og:image:alt"]');
    expect(ogAlt?.getAttribute('content')).toMatch(/campus agroecológico/i);
  });
});
