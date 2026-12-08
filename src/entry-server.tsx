import React from 'react';
import { renderToString as renderToStringReact } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from './App';

export async function renderApp(url: string): Promise<string> {
  const html = renderToStringReact(
    <HelmetProvider>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </HelmetProvider>
  );
  
  return `<!DOCTYPE html>${html}`;
}

export async function renderToString(url: string): Promise<string> {
  return renderApp(url);
}