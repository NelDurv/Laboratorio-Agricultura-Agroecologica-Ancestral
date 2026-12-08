import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_LOG_MAX_BYTES,
  readLogMaxBytes,
  rotateLogFile,
} from '../../server/observability/log-rotation';

describe('rotación de logs por tamaño (D-12)', () => {
  it('no rota si el archivo está por debajo del límite', () => {
    const renameSync = vi.fn();

    const rotated = rotateLogFile('app.log', 100, { statSync: () => ({ size: 99 }), renameSync });

    expect(rotated).toBeNull();
    expect(renameSync).not.toHaveBeenCalled();
  });

  it('rota al alcanzar el límite con una marca de tiempo en el nombre', () => {
    const renameSync = vi.fn();

    const rotated = rotateLogFile('app.log', 100, { statSync: () => ({ size: 100 }), renameSync });

    expect(rotated).toMatch(/^app\.log\.\d{4}-\d{2}-\d{2}T/);
    expect(renameSync).toHaveBeenCalledWith('app.log', rotated);
  });

  it('devuelve null si el archivo no existe o falla el sistema de archivos', () => {
    const renameSync = vi.fn();
    const rotated = rotateLogFile('missing.log', 100, {
      statSync: () => {
        throw new Error('ENOENT');
      },
      renameSync,
    });

    expect(rotated).toBeNull();
    expect(renameSync).not.toHaveBeenCalled();
  });

  it('rota un archivo real en disco', () => {
    const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp-log-'));
    const file = path.join(dir, 'app.log');
    try {
      fs.writeFileSync(file, 'x'.repeat(64));

      const rotated = rotateLogFile(file, 32);

      expect(rotated).toBeTruthy();
      expect(fs.existsSync(file)).toBe(false);
      expect(fs.existsSync(rotated!)).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('lee LOG_MAX_BYTES con validación y default', () => {
    expect(readLogMaxBytes('2048')).toBe(2048);
    expect(readLogMaxBytes('0')).toBe(DEFAULT_LOG_MAX_BYTES);
    expect(readLogMaxBytes('no-numero')).toBe(DEFAULT_LOG_MAX_BYTES);
    expect(readLogMaxBytes(undefined)).toBe(DEFAULT_LOG_MAX_BYTES);
  });
});
