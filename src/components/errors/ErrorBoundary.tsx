import React from 'react';

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  /** Al cambiar este valor se descarta el error y se reintenta montar los hijos. */
  resetKey?: unknown;
}

interface State {
  hasError: boolean;
}

/**
 * Aísla fallos de render para que una sección rota no tumbe el resto de la
 * aplicación. Nunca muestra el mensaje técnico del error al usuario.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  handleRetry = () => this.setState({ hasError: false });

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div
          role="alert"
          className="flex flex-col items-center justify-center p-8 rounded-lg border border-red-200 bg-red-50 text-center"
        >
          <p className="text-red-700 font-medium mb-1">Algo salió mal en esta sección</p>
          <p className="text-red-600/80 text-sm mb-3">
            Puedes reintentar o seguir navegando por el resto del sitio.
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="px-4 py-1.5 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
          >
            Reintentar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
