import { useMemo, useCallback, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BookOpen, FlaskConical, GraduationCap, FileText,
  Clock, User, Sparkles, Tag, RefreshCw,
} from 'lucide-react';
import { useBrain, type Layer } from '../contexts/BrainContext';
import { searchNodes, getNode } from '../core/knowledge/graph';
import { libraryService } from '../services/library.service';

interface ResourceData {
  courses32: any[];
  biblioteca: any[];
  recetas: any[];
}

const EMPTY_DATA: ResourceData = { courses32: [], biblioteca: [], recetas: [] };

type LoadStatus = 'loading' | 'ready' | 'error';

/**
 * Carga los datos de biblioteca con estado de React, cancelación al desmontar
 * y reintento explícito. Antes se rellenaban arrays de módulo sin re-render,
 * así que la primera apertura mostraba "no disponible".
 */
function useResourceData() {
  const [data, setData] = useState<ResourceData>(EMPTY_DATA);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');

    Promise.all([
      libraryService.getCourses32(),
      libraryService.getDocuments(),
      libraryService.getRecetasHome(),
    ])
      .then(([courses32, biblioteca, recetas]) => {
        if (cancelled) return;
        setData({ courses32, biblioteca, recetas });
        setStatus('ready');
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Error cargando datos de ResourceLayer:', error);
        setStatus('error');
      });

    return () => { cancelled = true; };
  }, [attempt]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);

  return { data, status, retry };
}

function LoadingPanel() {
  return (
    <div className="p-6 flex flex-col items-center gap-2" role="status" aria-live="polite">
      <span
        className="h-4 w-4 rounded-full border-2 border-stone-300 border-t-sunset animate-spin"
        aria-hidden="true"
      />
      <p className="text-xs text-stone-500">Cargando recurso…</p>
    </div>
  );
}

function ErrorPanel({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="card-warm p-6 text-center rounded-2xl" role="alert">
      <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto mb-2" aria-hidden="true" />
      <p className="text-xs text-stone-600">No se pudo cargar la información del recurso.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-gold"
      >
        <RefreshCw className="h-3 w-3" aria-hidden="true" />
        Reintentar
      </button>
    </div>
  );
}

function CourseView({ resourceId, courses32 }: { resourceId?: string; courses32: any[] }) {
  const navigate = useNavigate();
  const course = useMemo(() => {
    if (!resourceId) return null;
    return courses32.find(c => c.id === resourceId) || null;
  }, [resourceId, courses32]);

  const nodeInfo = useMemo(() => {
    if (!resourceId) return null;
    return getNode(resourceId);
  }, [resourceId]);

  if (!course || !nodeInfo) {
    return (
      <div className="card-warm p-6 text-center rounded-2xl">
        <GraduationCap className="h-8 w-8 text-stone-300 mx-auto mb-2" aria-hidden="true" />
        <p className="text-xs text-stone-500">Información del curso no disponible</p>
        {resourceId && (
          <button
            type="button"
            onClick={() => navigate(`/campus/${resourceId}`)}
            className="mt-3 text-xs text-primary hover:text-gold font-medium inline-flex items-center gap-1"
          >
            Ver en campus <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-sunset/10 flex items-center justify-center shrink-0">
          <GraduationCap className="h-5 w-5 text-sunset" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-bold font-serif text-stone-900 line-clamp-2">{course.title}</h4>
          <p className="text-[10px] text-stone-500 mt-1 font-mono">Curso {course.number} de 32</p>
        </div>
      </div>

      <p className="text-xs text-stone-600 leading-relaxed">{course.objective}</p>

      {(course.questions?.length || 0) > 0 && (
        <div className="space-y-2">
          <h5 className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider">Preguntas clave</h5>
          {course.questions.slice(0, 3).map((q, i) => (
            <div key={i} className="p-2.5 card-warm rounded-xl">
              <p className="text-[10px] font-medium text-stone-800 leading-snug">{q.q}</p>
              <p className="text-[9px] text-stone-500 mt-1 leading-snug line-clamp-2">{q.a}</p>
            </div>
          ))}
        </div>
      )}

      {(course.practicalTests?.length || 0) > 0 && (
        <div className="space-y-1.5">
          <h5 className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider">Pruebas prácticas</h5>
          {course.practicalTests.slice(0, 2).map((t, i) => (
            <div key={i} className="flex items-start gap-2 text-[10px] text-stone-600">
              <span className="h-4 w-4 rounded bg-sunset/10 text-sunset flex items-center justify-center text-[8px] font-bold shrink-0 mt-0.5">{i + 1}</span>
              <span className="leading-snug">{t}</span>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate(`/campus`)}
        className="w-full py-2.5 gradient-sunset text-white text-xs font-semibold rounded-xl transition-all hover:opacity-90 inline-flex items-center justify-center gap-1.5"
      >
        <span>Ir al curso completo</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function DocumentView({ resourceId, biblioteca }: { resourceId?: string; biblioteca: any[] }) {
  const navigate = useNavigate();
  const { closeWorkspace } = useBrain();
  const doc = useMemo(() => {
    if (!resourceId) return null;
    return biblioteca.find(d => d.id === resourceId) || null;
  }, [resourceId, biblioteca]);

  const handleLeer = useCallback(() => {
    closeWorkspace();
    navigate(`/biblioteca/${doc?.id}`);
  }, [closeWorkspace, navigate, doc]);

  if (!doc) {
    return (
      <div className="card-warm p-6 text-center rounded-2xl">
        <FileText className="h-8 w-8 text-stone-300 mx-auto mb-2" aria-hidden="true" />
        <p className="text-xs text-stone-500">Documento no disponible</p>
        <button
          type="button"
          onClick={() => navigate(`/biblioteca`)}
          className="mt-3 text-xs text-primary hover:text-gold font-medium inline-flex items-center gap-1"
        >
          Ir a biblioteca <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-sunset/10 flex items-center justify-center shrink-0">
          <FileText className="h-5 w-5 text-sunset" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-stone-500 card-warm px-1.5 py-0.5 rounded">{doc.category}</span>
            <span className="text-[9px] text-stone-400 font-mono">v{doc.version}</span>
          </div>
          <h4 className="text-sm font-bold font-serif text-stone-900 mt-1 line-clamp-2">{doc.title}</h4>
        </div>
      </div>

      <p className="text-xs text-stone-600 leading-relaxed line-clamp-4">{doc.description}</p>

      <div className="flex items-center gap-3 text-[10px] text-stone-500 font-mono">
        <span className="flex items-center gap-1"><User className="h-3 w-3" aria-hidden="true" />{doc.author}</span>
        <span className="flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{doc.date}</span>
        <span className="px-2 py-0.5 rounded-full card-warm text-stone-600">{doc.difficulty}</span>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleLeer}
          className="flex-1 py-2.5 gradient-sunset text-white text-xs font-semibold rounded-xl transition-all hover:opacity-90 inline-flex items-center justify-center gap-1"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Leer</span>
        </button>
      </div>
    </div>
  );
}

function RecipeView({ resourceId, recetas }: { resourceId?: string; recetas: any[] }) {
  const navigate = useNavigate();
  const recipe = useMemo(() => {
    if (!resourceId) return null;
    return recetas.find(r => r.id === resourceId) || null;
  }, [resourceId, recetas]);

  if (!recipe) {
    return (
      <div className="card-warm p-6 text-center rounded-2xl">
        <FlaskConical className="h-8 w-8 text-stone-300 mx-auto mb-2" aria-hidden="true" />
        <p className="text-xs text-stone-500">Receta no disponible</p>
        <button
          type="button"
          onClick={() => navigate(`/recursos`)}
          className="mt-3 text-xs text-primary hover:text-gold font-medium inline-flex items-center gap-1"
        >
          Ver recetas <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-sunset/10 flex items-center justify-center shrink-0">
          <FlaskConical className="h-5 w-5 text-sunset" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-sunset bg-sunset/10 px-1.5 py-0.5 rounded">{recipe.categoria}</span>
          <h4 className="text-sm font-bold font-serif text-stone-900 mt-1">{recipe.titulo}</h4>
          <p className="text-[10px] text-stone-500 mt-0.5">{recipe.tiempo} • {recipe.ingredientes.length} ingredientes</p>
        </div>
      </div>

      <p className="text-xs text-stone-600 leading-relaxed">{recipe.descripcion}</p>

      {recipe.ingredientes.length > 0 && (
        <div className="space-y-1.5">
          <h5 className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider">Ingredientes</h5>
          <ul className="space-y-1">
            {recipe.ingredientes.slice(0, 6).map((ing, i) => (
              <li key={i} className="flex items-center gap-2 text-[10px] text-stone-700">
                <span className="h-1.5 w-1.5 rounded-full bg-sunset shrink-0" />
                {ing}
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate(`/recursos`)}
        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5"
      >
        <span>Ver receta completa</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function ResourceListView({ params }: { params: Record<string, string> }) {
  const navigate = useNavigate();
  const results = useMemo(() => {
    if (!params.query) return [];
    return searchNodes(params.query).slice(0, 5);
  }, [params.query]);

  if (results.length === 0) {
    return (
      <div className="card-warm p-6 text-center rounded-2xl">
        <p className="text-xs text-stone-500">No se encontraron resultados</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-2">
      {results.map((node) => {
        const isCourse = node.type === 'course';
        const isDoc = node.taxons.some(t => t === 'biblioteca');
        return (
          <button
            key={node.id}
            type="button"
            onClick={() => {
              const route = isCourse ? '/campus' : isDoc ? '/biblioteca' : '/recursos';
              navigate(route);
            }}
            className="w-full p-3 rounded-xl card-warm hover:border-gold/30 text-left transition-all group"
          >
            <div className="flex items-start gap-2.5">
              <span className="text-lg" aria-hidden="true">{isCourse ? '📚' : isDoc ? '📄' : '📋'}</span>
              <div className="min-w-0">
                <h5 className="text-xs font-bold font-serif text-stone-900 line-clamp-1 group-hover:text-sunset transition-colors">
                  {node.title}
                </h5>
                <p className="text-[10px] text-stone-500 mt-0.5 line-clamp-2 leading-snug">{node.description}</p>
                <span className="text-[9px] text-primary font-mono font-medium mt-1 inline-flex items-center gap-0.5">
                  Ver más <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
                </span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function NodeDetailView({ resourceId }: { resourceId?: string }) {
  const node = useMemo(() => {
    if (!resourceId) return null;
    return getNode(resourceId);
  }, [resourceId]);

  if (!node) {
    return (
      <div className="card-warm p-6 text-center rounded-2xl">
        <Sparkles className="h-8 w-8 text-stone-300 mx-auto mb-2" aria-hidden="true" />
        <p className="text-xs text-stone-500">Información no disponible</p>
      </div>
    );
  }

  const categoryLabel: Record<string, string> = {
    glossary: 'Glosario',
    research: 'Investigación',
    statistic: 'Dato Clave',
    article: 'Artículo',
    audio: 'Audio',
    video: 'Video',
    news: 'Comunidad',
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-sunset/10 flex items-center justify-center shrink-0">
          <Sparkles className="h-5 w-5 text-sunset" aria-hidden="true" />
        </div>
        <div className="min-w-0">
            <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-sunset bg-sunset/10 px-1.5 py-0.5 rounded">
            {categoryLabel[node.type] || node.type}
          </span>
          <h4 className="text-sm font-bold font-serif text-stone-900 mt-1">{node.title}</h4>
        </div>
      </div>

      <div className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap">
        {node.fullText || node.description}
      </div>

      {node.keywords && node.keywords.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {node.keywords.slice(0, 8).map((kw, i) => (
            <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full card-warm text-[9px] font-mono text-stone-600">
              <Tag className="h-2.5 w-2.5" aria-hidden="true" />
              {kw}
            </span>
          ))}
        </div>
      )}

    </div>
  );
}

const LIBRARY_COMPONENTS: ReadonlySet<Layer['component']> = new Set(['course', 'document', 'recipe']);

export default function ResourceLayer({ layer }: { layer: Layer }) {
  const { data, status, retry } = useResourceData();
  const needsLibrary = LIBRARY_COMPONENTS.has(layer.component);

  if (needsLibrary && status === 'loading') return <LoadingPanel />;
  if (needsLibrary && status === 'error') return <ErrorPanel onRetry={retry} />;

  switch (layer.component) {
    case 'course':
      return <CourseView resourceId={layer.resourceId} courses32={data.courses32} />;
    case 'document':
      return <DocumentView resourceId={layer.resourceId} biblioteca={data.biblioteca} />;
    case 'recipe':
      return <RecipeView resourceId={layer.resourceId} recetas={data.recetas} />;
    case 'node':
      return <NodeDetailView resourceId={layer.resourceId} />;
    case 'resource':
      return <ResourceListView params={layer.params} />;
    default:
      return (
        <div className="card-warm p-6 text-center rounded-2xl">
          <p className="text-xs text-stone-500">Tipo de recurso no disponible</p>
        </div>
      );
  }
}
