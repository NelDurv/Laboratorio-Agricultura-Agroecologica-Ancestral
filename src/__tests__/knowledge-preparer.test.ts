import { describe, expect, it } from 'vitest';
import { createKnowledgeDraft, validateKnowledgeDraft } from '../../scripts/lib/knowledge-preparer';

describe('local knowledge preparer', () => {
  const validDraft = createKnowledgeDraft({
    id: 'suelo-vivo',
    type: 'document',
    title: 'Suelo vivo',
    source: 'Manual de campo',
    author: 'Equipo Terra',
    date: '2026-12-08',
  }, 'Contenido original con información suficiente para revisar y preparar antes de su publicación.');

  it('creates a catalog-compatible draft without altering the source text', () => {
    expect(validateKnowledgeDraft(validDraft)).toEqual([]);
    expect(validDraft).toContain('Contenido original con información suficiente');
    expect(validDraft).toContain('source: "Manual de campo"');
  });

  it('allows traditional knowledge to be reviewed without requiring an individual author or scientific study', () => {
    expect(validDraft).toContain('no se exige estudio científico ni autor individual');
    expect(validDraft).toContain('Confirmar consentimiento, atribución preferida y restricciones');
    expect(validDraft).toContain('Distinguir tradición o experiencia local de validación científica');
  });

  it('rejects duplicate ids, unsupported types, and empty documents', () => {
    const invalidDraft = createKnowledgeDraft({
      id: 'suelo-vivo',
      type: 'document',
      title: 'Suelo vivo',
      source: 'Manual de campo',
      date: '2026-12-08',
    }, '');

    expect(validateKnowledgeDraft(invalidDraft, ['suelo-vivo'])).toEqual(expect.arrayContaining([
      'El id "suelo-vivo" ya existe en el catálogo.',
      'El documento no contiene texto fuente.',
    ]));
    expect(validateKnowledgeDraft(invalidDraft.replace('type: "document"', 'type: "desconocido"'))[0])
      .toContain('El type debe ser uno de:');
  });
});
