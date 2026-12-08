import React from 'react';
import { FileText, ListChecks, Gauge } from 'lucide-react';

interface StructuredGuide {
  titulo?: string;
  icono?: string;
  descripcion?: string;
  rangoIdeal?: string;
  pasos?: string[];
  consejos?: string;
}

/**
 * Detecta y extrae un objeto JSON estructurado (manuales de instrumento)
 * incrustado en el cuerpo del documento Markdown.
 */
function parseStructuredGuide(raw: string): StructuredGuide | null {
  const text = String(raw);
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(text.slice(start, end + 1));
    if (obj && typeof obj === 'object' && (obj.pasos || obj.descripcion || obj.titulo)) {
      return obj as StructuredGuide;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Renderiza documentos tipo manual/instrumento:
 * - Si el cuerpo contiene un objeto JSON estructurado, lo muestra con formato legible.
 * - De lo contrario devuelve el texto crudo.
 */
export default function InstrumentGuide({ content }: { content: string }) {
  const guide = React.useMemo(() => parseStructuredGuide(content), [content]);

  if (!guide) {
    return <span className="whitespace-pre-wrap">{content}</span>;
  }

  return (
    <div className="space-y-4">
      {guide.rangoIdeal && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-sky-50 border border-sky-100">
          <Gauge className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-mono font-bold text-sky-900 uppercase tracking-wide">Rango Ideal</p>
            <p className="text-sm text-sky-800">{guide.rangoIdeal}</p>
          </div>
        </div>
      )}

      {Array.isArray(guide.pasos) && guide.pasos.length > 0 && (
        <div className="space-y-2">
          <h5 className="flex items-center gap-1.5 text-xs font-serif font-bold text-stone-900 uppercase tracking-tight">
            <ListChecks className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Pasos de uso
          </h5>
          <ol className="space-y-2">
            {guide.pasos.map((paso, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-stone-800 leading-relaxed">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                  {i + 1}
                </span>
                <span>{paso}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {guide.consejos && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-100">
          <FileText className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-mono font-bold text-amber-900 uppercase tracking-wide">Consejos</p>
            <p className="text-sm text-amber-800">{guide.consejos}</p>
          </div>
        </div>
      )}
    </div>
  );
}