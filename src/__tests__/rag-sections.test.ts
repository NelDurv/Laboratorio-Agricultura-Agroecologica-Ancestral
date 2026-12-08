import { describe, expect, it } from 'vitest';
import { extractMarkdownSections } from '../../server/rag/sections';
import { buildSectionedDocumentChunks } from '../../server/rag/chunker';

describe('Markdown section locations', () => {
  it('tracks heading hierarchy and only assigns pages from explicit markers', () => {
    const markdown = `---
id: manual-suelo
type: manual
---
## Preparación
Mezclar el material y revisar su humedad.

### Dilución
Agregar agua poco a poco.
<!-- page: 14 -->
Aplicar la mezcla en el suelo.
`;

    expect(extractMarkdownSections(markdown)).toEqual([
      {
        title: 'Preparación',
        text: 'Mezclar el material y revisar su humedad.',
      },
      {
        title: 'Preparación > Dilución',
        text: 'Agregar agua poco a poco.',
      },
      {
        title: 'Preparación > Dilución',
        page: '14',
        text: 'Aplicar la mezcla en el suelo.',
      },
    ]);
  });

  it('does not fabricate a page number when the Markdown has no page marker', () => {
    expect(extractMarkdownSections('Texto de una fuente sin numeración.')).toEqual([
      { title: '', text: 'Texto de una fuente sin numeración.' },
    ]);
  });

  it('persists section, source path, explicit page, and document chunk position', () => {
    const markdown = `---
id: manual-suelo
type: manual
---
## Preparación
Mezclar el material y revisar su humedad.

### Dilución
Agregar agua poco a poco.
<!-- page: 14 -->
Aplicar la mezcla en el suelo.
`;

    const chunks = buildSectionedDocumentChunks({
      id: 'manual-suelo',
      type: 'manual',
      title: 'Manual de suelo',
      description: 'Prácticas de preparación.',
      path: 'library/content/manuals/manual-suelo.md',
    }, markdown, 'biblioteca');

    expect(chunks).toHaveLength(3);
    expect(chunks.map(chunk => chunk.metadata.section)).toEqual([
      'Preparación',
      'Preparación > Dilución',
      'Preparación > Dilución',
    ]);
    expect(chunks[2].metadata).toMatchObject({
      source_path: 'library/content/manuals/manual-suelo.md',
      page_number: '14',
      chunk_index: '2',
      total_chunks: '3',
    });
  });
});
