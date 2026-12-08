import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCatalog } from '../../scripts/lib/catalog';
import { createKnowledgeDraft, validateKnowledgeDraft } from '../../scripts/lib/knowledge-preparer';
import { subtitleTranscriptToMarkdown } from '../../scripts/lib/media-transcript';
import { buildSectionedDocumentChunks, isRagLibraryItem } from '../../server/rag/chunker';
import { isLocalSearchLibraryItem } from '../services/index-data';

describe('audio/video transcript ingestion', () => {
  it('converts WebVTT cues to searchable Markdown with timestamps and speaker text', () => {
    const markdown = subtitleTranscriptToMarkdown(`WEBVTT

cue-1
00:00:01.000 --> 00:00:02.500 align:start
<v Ana>Hola &amp; bienvenidos.</v>

00:00:03.000 --> 00:00:04.000
Prepare el suelo.
`);

    expect(markdown).toContain('[00:00:01.000 - 00:00:02.500] Ana: Hola & bienvenidos.');
    expect(markdown).toContain('[00:00:03.000 - 00:00:04.000] Prepare el suelo.');
    expect(markdown).not.toContain('WEBVTT');
  });

  it('normalizes SRT decimal commas and rejects malformed or empty transcripts', () => {
    expect(subtitleTranscriptToMarkdown(`1
00:00:01,000 --> 00:00:02,250
Aplicar el preparado al suelo.
`)).toContain('[00:00:01.000 - 00:00:02.250] Aplicar el preparado al suelo.');

    expect(() => subtitleTranscriptToMarkdown('00:00 --> incorrecto\nTexto'))
      .toThrow(/Marca de tiempo de subtítulo inválida/);
    expect(() => subtitleTranscriptToMarkdown(`00:00:04.000 --> 00:00:03.000
Rango invertido.`)).toThrow(/Rango de tiempo de subtítulo inválido/);
    expect(() => subtitleTranscriptToMarkdown('WEBVTT\n\nSin cues'))
      .toThrow(/No se encontraron subtítulos/);
  });

  it('accepts audio/video catalog types and derives searchable transcript text', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'terra-media-catalog-'));
    const transcript = subtitleTranscriptToMarkdown(`WEBVTT

00:00:01.000 --> 00:00:05.000
La cobertura del suelo conserva humedad y protege los microorganismos beneficiosos.
`);

    try {
      for (const type of ['audio', 'video'] as const) {
        const id = `entrevista-${type}`;
        const markdown = createKnowledgeDraft({
          id,
          type,
          title: `Entrevista ${type}`,
          source: 'Transcripción revisada',
          date: '2026-12-08',
        }, transcript);
        expect(validateKnowledgeDraft(markdown)).toEqual([]);

        const filePath = path.join(root, 'library', 'content', 'media', `${id}.md`);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, markdown, 'utf8');
      }

      const catalog = buildCatalog(root);
      for (const type of ['audio', 'video'] as const) {
        const item = catalog.items.find(candidate => candidate.type === type);
        expect(item?.fullText).toContain('[00:00:01.000 - 00:00:05.000]');
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('includes transcript-backed media in the RAG library and keeps timestamp locations', () => {
    for (const type of ['audio', 'video']) {
      expect(isRagLibraryItem({ type, fullText: 'transcripción con contenido' })).toBe(true);
      expect(isRagLibraryItem({ type, fullText: '  ' })).toBe(false);
      expect(isLocalSearchLibraryItem({ type, fullText: 'transcripción con contenido' })).toBe(true);
      expect(isLocalSearchLibraryItem({ type, fullText: '  ' })).toBe(false);
    }
    expect(isRagLibraryItem({ type: 'video', role: 'home-view', fullText: 'transcripción' })).toBe(false);
    expect(isLocalSearchLibraryItem({ type: 'audio', role: 'home-view', fullText: 'transcripción' })).toBe(false);

    const chunks = buildSectionedDocumentChunks({
      id: 'video-suelo',
      type: 'video',
      title: 'Video sobre suelo vivo',
      path: 'library/content/media/video-suelo.md',
    }, `## Transcripción

[00:00:01.000 - 00:00:05.000] La cobertura del suelo conserva humedad y protege los microorganismos beneficiosos.
`, 'biblioteca');

    expect(chunks[0].text).toContain('[00:00:01.000 - 00:00:05.000]');
    expect(chunks[0].metadata).toMatchObject({
      source_path: 'library/content/media/video-suelo.md',
      section: 'Transcripción',
    });
  });
});
