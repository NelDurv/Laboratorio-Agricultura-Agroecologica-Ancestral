import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import { describe, it, expect } from 'vitest';
import App from '../App';

describe('App - navegacion y estructura', () => {
  it('renderiza la barra de navegacion con el boton Inicio', () => {
    render(<App />);
    expect(screen.getByText('Inicio')).toBeInTheDocument();
  });

  it('renderiza el nombre del proyecto en la barra', () => {
    render(<App />);
    expect(screen.getAllByText('Laboratorio Respaldo Terra').length).toBeGreaterThan(0);
  });

  it('renderiza la seccion de inicio por defecto', () => {
    render(<App />);
    expect(screen.getByText(/Sabiduría milenaria para el cultivo del presente/i)).toBeInTheDocument();
  });
});

describe('App - funcionalidad de tabs', () => {
  it('tiene 6 tabs de navegacion', () => {
    render(<App />);
    const tabNames = ['Inicio', 'Campus', 'Biblioteca', 'Recursos', 'Comunidad', 'Instituciones'];
    tabNames.forEach(name => {
      expect(screen.getByText(name)).toBeInTheDocument();
    });
  });

  it('muestra los accesos de la barra lateral', () => {
    render(<App />);
    expect(screen.getByText('Inicio')).toBeInTheDocument();
    expect(screen.getByText('Campus')).toBeInTheDocument();
  });
});
