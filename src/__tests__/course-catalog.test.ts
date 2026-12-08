import { describe, it, expect } from 'vitest';
import { buildCoursesCatalog, findCatalogCourse } from '../../server/knowledge/catalog';

const exportData = {
  academia: [
    {
      id: 'suelo-vivo',
      title: 'Suelo Vivo',
      extendedDescription: 'Descripción larga',
      level: 'Principiante',
      category: 'Suelos',
      duration: '12 horas',
      lessonsCount: 1,
      rating: 4.9,
      modules: [{ id: 'sv-m1', title: 'La red alimentaria', content: 'Texto', type: 'lecture' }],
    },
  ],
  campus: [
    {
      id: 'abonos-fermentados',
      title: 'Abonos Fermentados',
      objective: 'Preparar bokashi',
      studyContent: [
        { topic: 'Fermentación', body: 'Mezclar insumos', farmerNote: 'Oler a bosque' },
        { topic: 'Maduración', body: 'Esperar 15 días' },
      ],
    },
    {
      id: 'c4',
      title: 'Biofábrica avanzada',
      objective: 'Retener nutrientes',
      questions: [
        { q: '¿Qué es la Estación 4?', a: 'El Biol Avanzado.' },
        { q: '¿Qué es la quelatación?', a: 'Encapsular minerales.' },
      ],
      practicalTests: ['Mezclar tierra con agua', 'Preparar un quelato casero'],
    },
  ],
};

describe('catálogo docente de la Academia', () => {
  it('une cursos base y avanzados en un solo catálogo', () => {
    const catalog = buildCoursesCatalog(exportData);

    expect(catalog.map(c => c.id)).toEqual(['suelo-vivo', 'abonos-fermentados', 'c4']);
  });

  it('conserva los módulos ya definidos por la Academia', () => {
    const course = findCatalogCourse(exportData, 'suelo-vivo');

    expect(course?.modules).toHaveLength(1);
    expect(course?.modules[0].id).toBe('sv-m1');
    expect(course?.description).toBe('Descripción larga');
  });

  it('convierte studyContent del Campus en módulos con id estable', () => {
    const course = findCatalogCourse(exportData, 'abonos-fermentados');

    expect(course?.modules.map(m => m.id)).toEqual([
      'abonos-fermentados-m1',
      'abonos-fermentados-m2',
    ]);
    expect(course?.modules[0].title).toBe('Fermentación');
    expect(course?.modules[0].content).toContain('Nota del agricultor: Oler a bosque');
    expect(course?.lessonsCount).toBe(2);
  });

  it('convierte preguntas y prácticas en módulos cuando no hay studyContent', () => {
    const course = findCatalogCourse(exportData, 'c4');

    expect(course?.modules.map(m => m.id)).toEqual([
      'c4-q1',
      'c4-q2',
      'c4-practicas',
    ]);
    expect(course?.modules[0].content).toBe('El Biol Avanzado.');
    expect(course?.modules[2].content).toContain('1. Mezclar tierra con agua');
    expect(course?.lessonsCount).toBe(3);
  });

  it('no duplica un id presente en ambas fuentes', () => {
    const catalog = buildCoursesCatalog({
      academia: exportData.academia,
      campus: [{ id: 'suelo-vivo', title: 'Duplicado', studyContent: [] }, exportData.campus[0]],
    });

    expect(catalog.filter(c => c.id === 'suelo-vivo')).toHaveLength(1);
  });

  it('devuelve un catálogo vacío si no hay export', () => {
    expect(buildCoursesCatalog(null)).toEqual([]);
    expect(findCatalogCourse(null, 'suelo-vivo')).toBeNull();
  });

  it('no inventa un curso inexistente', () => {
    expect(findCatalogCourse(exportData, 'no-existe')).toBeNull();
  });
});
