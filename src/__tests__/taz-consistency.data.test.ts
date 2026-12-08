import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const TAZ_DIR = path.join(ROOT, 'TAZ');

interface TAZConfig {
  version: string;
  ultima_actualizacion: string;
  estructura: {
    archivos_requeridos: string[];
    archivos_opcionales?: string[];
  };
  stats: {
    patrones: number;
    bugs_registrados: number;
    lecciones: number;
    decisiones_documentadas: number;
  };
  changelog: Array<{ version: string; fecha: string }>;
}

function readConfig(): TAZConfig {
  return JSON.parse(fs.readFileSync(path.join(TAZ_DIR, 'taz_config.json'), 'utf-8')) as TAZConfig;
}

describe('TAZ consistency', () => {
  const requiredFiles = ['TAZ.md', 'patrones.md', 'bugs.md', 'arquitectura.md', 'lecciones.md', 'taz_config.json'];

  it('todos los archivos requeridos existen', () => {
    const missing = requiredFiles.filter(f => !fs.existsSync(path.join(TAZ_DIR, f)));
    expect(missing).toEqual([]);
  });

  it('config es JSON valido y stats son consistentes', () => {
    const config: TAZConfig = JSON.parse(fs.readFileSync(path.join(TAZ_DIR, 'taz_config.json'), 'utf-8'));
    expect(config.version).toBeDefined();
    expect(config.ultima_actualizacion).toBeDefined();
    expect(config.stats.patrones).toBeGreaterThan(0);
    expect(config.stats.bugs_registrados).toBeGreaterThan(0);
    expect(config.stats.lecciones).toBeGreaterThan(0);
  });

  it('numero de patrones en archivo coincide con config', () => {
    const config: TAZConfig = JSON.parse(fs.readFileSync(path.join(TAZ_DIR, 'taz_config.json'), 'utf-8'));
    const content = fs.readFileSync(path.join(TAZ_DIR, 'patrones.md'), 'utf-8');
    const matches = content.match(/### P-\d+:/g);
    expect(matches ? matches.length : 0).toBe(config.stats.patrones);
  });

  it('numero de bugs en archivo coincide con config', () => {
    const config: TAZConfig = JSON.parse(fs.readFileSync(path.join(TAZ_DIR, 'taz_config.json'), 'utf-8'));
    const content = fs.readFileSync(path.join(TAZ_DIR, 'bugs.md'), 'utf-8');
    const matches = content.match(/^\| \d+ /gm);
    expect(matches ? matches.length : 0).toBe(config.stats.bugs_registrados);
  });

  it('numero de lecciones en archivo coincide con config', () => {
    const config = readConfig();
    const content = fs.readFileSync(path.join(TAZ_DIR, 'lecciones.md'), 'utf-8');
    const matches = content.match(/## Lecci\u00f3n \d+:/g);
    expect(matches ? matches.length : 0).toBe(config.stats.lecciones);
  });

  it('los archivos requeridos por la configuracion existen (N-31)', () => {
    const config = readConfig();
    const missing = config.estructura.archivos_requeridos.filter(f => !fs.existsSync(path.join(TAZ_DIR, f)));
    expect(missing).toEqual([]);
    expect(requiredFiles.every(f => config.estructura.archivos_requeridos.includes(f) || f === 'taz_config.json')).toBe(true);
  });

  it('la version del manifiesto coincide con la configuracion (N-31)', () => {
    const config = readConfig();
    const manifest = fs.readFileSync(path.join(TAZ_DIR, 'TAZ.md'), 'utf-8');
    expect(manifest).toContain(`Versi\u00f3n ${config.version}`);
  });

  it('el changelog empieza por la version y fecha actuales (N-31)', () => {
    const config = readConfig();
    expect(config.changelog[0].version).toBe(config.version);
    expect(config.changelog[0].fecha).toBe(config.ultima_actualizacion);
  });

  it('las decisiones documentadas coinciden con config (N-31)', () => {
    const config = readConfig();
    const content = fs.readFileSync(
      path.join(TAZ_DIR, 'proyectos/agricultura-antigua/decisiones.md'),
      'utf-8',
    );
    const matches = content.match(/^## D-\d+:/gm);
    expect(matches ? matches.length : 0).toBe(config.stats.decisiones_documentadas);
  });
});
