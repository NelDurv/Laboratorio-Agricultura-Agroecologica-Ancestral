import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import ResourceLayer from '../components/ResourceLayer';
import { libraryService } from '../services/library.service';
import type { Layer } from '../contexts/BrainContext';

vi.mock('../services/library.service', () => ({
  libraryService: {
    getCourses32: vi.fn(),
    getDocuments: vi.fn(),
    getRecetasHome: vi.fn(),
  },
}));

vi.mock('../core/knowledge/graph', () => ({
  getNode: vi.fn((id: string) =>
    id === 'course-test'
      ? { id: 'course-test', type: 'course', title: 'Curso de prueba', taxons: [], description: '' }
      : null,
  ),
  searchNodes: vi.fn(() => []),
}));

const courseLayer: Layer = {
  id: 'layer-1',
  type: 'side',
  title: 'Curso de prueba',
  component: 'course',
  params: {},
  resourceId: 'course-test',
};

const courseData = [{
  id: 'course-test',
  title: 'Curso de prueba',
  number: 1,
  objective: 'Objetivo del curso',
  questions: [],
  practicalTests: [],
}];

const mocked = vi.mocked(libraryService);

describe('ResourceLayer — carga con estado de React', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.getDocuments.mockResolvedValue([]);
    mocked.getRecetasHome.mockResolvedValue([]);
  });

  it('muestra el estado de carga y luego los datos sin remontar', async () => {
    let resolveCourses!: (value: any[]) => void;
    mocked.getCourses32.mockReturnValue(new Promise((resolve) => { resolveCourses = resolve; }));

    render(<MemoryRouter><ResourceLayer layer={courseLayer} /></MemoryRouter>);

    expect(screen.getByRole('status')).toHaveTextContent(/Cargando recurso/);

    resolveCourses(courseData);

    expect(await screen.findByText('Curso de prueba')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('muestra error y permite reintentar', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocked.getCourses32
      .mockRejectedValueOnce(new Error('fallo de red'))
      .mockResolvedValueOnce(courseData);

    render(<MemoryRouter><ResourceLayer layer={courseLayer} /></MemoryRouter>);

    expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo cargar/);

    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));

    expect(await screen.findByText('Curso de prueba')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();

    consoleSpy.mockRestore();
  });

  it('no bloquea las vistas que no leen la biblioteca', () => {
    mocked.getCourses32.mockReturnValue(new Promise(() => {}));

    render(
      <MemoryRouter>
        <ResourceLayer layer={{ ...courseLayer, component: 'resource', params: {} }} />
      </MemoryRouter>,
    );

    expect(screen.getByText('No se encontraron resultados')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
