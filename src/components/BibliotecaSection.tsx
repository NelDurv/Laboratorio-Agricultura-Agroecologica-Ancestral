/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { 
  Search, 
  Download, 
  Heart, 
  ArrowRight, 
  X, 
  Info, 
  BookmarkCheck,
  Sprout,
  CheckCircle
} from "lucide-react";
// import { BIBLIOTECA, PILARES, SUBTEMAS } from "../data"; // Legacy fallback
import { libraryService } from "../services/library.service";
import { useProgress } from "../contexts";
import { getRelatedNodes } from "../core/knowledge/graph";
import InstrumentGuide from "./InstrumentGuide";
import { PageRenderer } from "./blocks";
import type { PageBlock } from "./blocks";
import { useViewAction } from "../hooks/useViewAction";
import { Carousel } from "./Carousel";

const DOC_CATEGORY_CONFIG: Record<string, { label: string; emoji: string; gradient: string }> = {
  "Fichas Técnicas": { label: "Fichas Técnicas", emoji: "🗂️", gradient: "from-emerald-600 to-teal-700" },
  "Protocolos": { label: "Protocolos", emoji: "⚗️", gradient: "from-sky-600 to-indigo-700" },
  "Guías": { label: "Guías", emoji: "📘", gradient: "from-amber-500 to-orange-700" },
  "Manuales": { label: "Manuales", emoji: "🛠️", gradient: "from-rose-600 to-red-700" },
  "Artículos": { label: "Artículos", emoji: "📄", gradient: "from-purple-600 to-fuchsia-700" },
};

const DOC_CATEGORY_ORDER = ["Fichas Técnicas", "Protocolos", "Guías", "Manuales", "Artículos"];

const PILAR_ORDER = ["suelo-vivo", "nutricion-vegetal", "bioinsumos", "agricultura-tradicional", "ciencia-moderna"];

const PILAR_GRADIENT: Record<string, string> = {
  "suelo-vivo": "from-emerald-600 to-teal-700",
  "nutricion-vegetal": "from-amber-500 to-orange-700",
  "bioinsumos": "from-lime-600 to-green-700",
  "agricultura-tradicional": "from-stone-600 to-yellow-800",
  "ciencia-moderna": "from-sky-600 to-blue-800",
};

const PILAR_EMOJI: Record<string, string> = {
  "suelo-vivo": "🌱",
  "nutricion-vegetal": "🌾",
  "bioinsumos": "⚗️",
  "agricultura-tradicional": "🏛️",
  "ciencia-moderna": "🔬",
};

function DocCard({ doc, onOpen }: { doc: any; onOpen: (doc: any) => void }) {
  return (
    <div onClick={() => onOpen(doc)} className="card-warm rounded-2xl p-5 hover-lift cursor-pointer h-full">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[9px] font-mono tracking-wider font-semibold text-sunset bg-sunset/10 border border-sunset/20 px-2 py-0.5 rounded">
          {doc.category}
        </span>
        <span className="text-[10px] font-mono text-stone-400">Dificultad: <strong className="text-stone-600 font-semibold">{doc.difficulty || "—"}</strong></span>
      </div>
      <h4 className="font-serif text-sm font-bold text-stone-900 leading-snug line-clamp-2 mb-1">{doc.title}</h4>
      <p className="text-[11px] text-stone-500 font-mono mb-2 line-clamp-1">Por: {doc.author || "Centro de Investigación Agroecológica"}</p>
      <p className="text-xs text-stone-600 leading-relaxed line-clamp-3">{doc.description}</p>
    </div>
  );
}

function getDocCategory(doc: any): string {
  if (doc.type === 'manual') return 'Manuales';
  if (doc.category && typeof doc.category === 'string') {
    const mapped = DOC_CATEGORY_ORDER.find(c => c === doc.category);
    if (mapped) return mapped;
  }
  if (doc.category && Array.isArray(doc.category) && doc.category.length > 0) {
    const mapped = DOC_CATEGORY_ORDER.find(c => c === doc.category[0]);
    if (mapped) return mapped;
  }
  return 'Artículos';
}

function cleanMarkdownForModal(text: string): string {
  return text
    .split('\n')
    .map(line => {
      let l = line;
      l = l.replace(/^#{1,6}\s*/, '');
      l = l.replace(/^\s*[-*+]\s+/, '• ');
      l = l.replace(/^\s*\d+[.)]\s+/, (m) => m.trim() + ' ');
      l = l.replace(/\*\*([^*]+)\*\*/g, '$1');
      l = l.replace(/__([^_]+)__/g, '$1');
      l = l.replace(/`([^`]+)`/g, '$1');
      return l;
    })
    .join('\n')
    .trim();
}

export default function BibliotecaSection() {
  const [searchParams] = useSearchParams();
  const { docId } = useParams();
  const navigate = useNavigate();
  const { favorites, toggleFavorite } = useProgress();

  const initialSearch = searchParams.get("q") || "";
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("Todos");
  const [selectedDoc, setSelectedDoc] = useState<any | null>(null);
  const [selectedDocFullText, setSelectedDocFullText] = useState<string | null>(null);
  const [libraryDocs, setLibraryDocs] = useState<any[] | null>(null);
  const [bibliotecaFallback, setBibliotecaFallback] = useState<any[]>([]);
  const [pilares, setPilares] = useState<any[]>([]);
  const [subtemas, setSubtemas] = useState<any>({});
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"documentos" | "pilares">("documentos");

  // Sync initialSearch if it changes from navigation
  useEffect(() => {
    if (initialSearch) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSearchQuery(initialSearch);
    }
  }, [initialSearch]);

  // Fetch documents from libraryService (Strangler Fig)
  useEffect(() => {
    libraryService.getAll().then(data => {
      const items = (data || []).filter((i: any) =>
        (i.type === 'document' || i.type === 'article' || i.type === 'manual' || i.type === 'audio' || i.type === 'video') &&
        !/^home-/.test(i.id) &&
        !/inicio/i.test(String(i.category))
      );
      // Quality gate: solo usa datos del API si tienen los campos esenciales
      if (items.length > 0 && items.every((d: any) => d.title)) {
        setLibraryDocs(items);
      }
    }).catch(() => {});
  }, []);

  // Deep link: /biblioteca/:docId abre ese documento. La ruta existía pero el
  // componente ignoraba el parámetro, así que mostraba el catálogo sin avisar.
  useEffect(() => {
    if (!docId) return;
    const pool = libraryDocs || bibliotecaFallback;
    if (pool.length === 0) return;
    const found = pool.find((d: any) => String(d.id) === docId);
    if (found) {
      if (selectedDoc?.id !== found.id) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedDoc(found);
      }
      return;
    }
    // Un id inexistente no debe dejar una URL muerta mostrando el catálogo.
    navigate('/biblioteca', { replace: true });
  }, [docId, libraryDocs, bibliotecaFallback, selectedDoc, navigate]);

  const closeDoc = () => {
    setSelectedDoc(null);
    if (docId) navigate('/biblioteca', { replace: true });
  };

  // Close modal with Esc + lock background scroll while open
  useEffect(() => {
    if (!selectedDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDoc();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedDoc]);

  // Load full document content when modal opens
  useEffect(() => {
    if (!selectedDoc) {
      setSelectedDocFullText(null);
      return;
    }
    setSelectedDocFullText(null);
    const hasFullText = (selectedDoc.fullText && String(selectedDoc.fullText).trim().length > 0);
    if (hasFullText) {
      setSelectedDocFullText(cleanMarkdownForModal(String(selectedDoc.fullText)));
      return;
    }
    libraryService.getDocument(selectedDoc.id).then(doc => {
      if (doc?.fullText) setSelectedDocFullText(cleanMarkdownForModal(String(doc.fullText)));
    }).catch(() => {});
  }, [selectedDoc]);

  // Fetch remaining datasets (biblioteca fallback, pilares, subtemas)
  useEffect(() => {
    Promise.all([
      libraryService.getDocuments(),
      libraryService.getHomeData(),
      libraryService.getSubtemas()
    ]).then(([biblioData, homeData, subtemasData]) => {
      if (biblioData.length > 0) setBibliotecaFallback(biblioData);
      if (homeData.pilares?.length > 0) {
        setPilares(homeData.pilares);
      }
      if (Object.keys(subtemasData).length > 0) setSubtemas(subtemasData);
    }).catch(err => console.error('Error cargando datasets Biblioteca:', err));
  }, []);

  // Listen for view actions from chat
  useViewAction('biblioteca-filter', (action) => {
    const search = action.payload?.search || '';
    setSearchQuery(search);
    // Navigate to biblioteca if not already there
    if (!window.location.pathname.startsWith('/biblioteca')) {
      navigate('/biblioteca');
    }
  });

  const docs = libraryDocs || bibliotecaFallback;

  const filteredDocs = docs.filter((doc) => {
    const text = [
      doc.title,
      doc.description,
      doc.summary,
      doc.fullText,
      ...(Array.isArray(doc.tags) ? doc.tags : []),
    ].filter(Boolean).join(' ').toLowerCase();
    const matchesSearch = searchQuery === '' || text.includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === "Todos" || doc.category === selectedCategory;
    const matchesDifficulty = selectedDifficulty === "Todos" || doc.difficulty === selectedDifficulty;

    return matchesSearch && matchesCategory && matchesDifficulty;
  });

  const handleDownloadSimulate = (docTitle: string) => {
    setDownloadSuccess(docTitle);
    setTimeout(() => {
      setDownloadSuccess(null);
    }, 4000);
  };

  const heroBlock: PageBlock = {
    type: 'hero',
    id: 'biblioteca-hero',
    props: {
      badge: 'Base de Saberes',
      title: 'Biblioteca Agroecológica',
      subtitle: 'Nuestra biblioteca no es una simple carpeta de PDFs. Es una base documental estructurada donde cada artículo, protocolo y guía técnica está interconectado con cursos de la academia y validado por fuentes científicas de confianza.',
      backgroundImage: 'https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&q=100&w=2400',
      gradient: 'bg-gradient-to-r from-cabernet-deep/70 via-cabernet/60 to-grainsand-deep/45 shadow-[0_12px_48px_rgba(60,20,30,0.45)]',
    },
  };

  return (
    <div className="min-h-screen bg-scientific-cabernet relative overflow-hidden space-y-8 py-4" id="biblioteca-section">
      {/* Capas de luces y brillos cristalinos */}
      <div className="sci-grid" aria-hidden="true" />
      <div className="sci-orbs" aria-hidden="true">
        <div className="sci-orb sci-orb--1" />
        <div className="sci-orb sci-orb--2" />
        <div className="sci-orb sci-orb--3" />
        <div className="sci-orb sci-orb--4" />
        <div className="sci-sparkle" style={{ left: '8%', top: '16%' }} />
        <div className="sci-sparkle" style={{ left: '26%', top: '38%', animationDelay: '-1.2s' }} />
        <div className="sci-sparkle" style={{ left: '42%', top: '10%', animationDelay: '-2.4s' }} />
        <div className="sci-sparkle" style={{ left: '58%', top: '30%', animationDelay: '-0.6s' }} />
        <div className="sci-sparkle" style={{ left: '76%', top: '14%', animationDelay: '-1.8s' }} />
        <div className="sci-sparkle" style={{ left: '90%', top: '42%', animationDelay: '-3s' }} />
        <div className="sci-sparkle" style={{ left: '12%', top: '72%', animationDelay: '-2.1s' }} />
        <div className="sci-sparkle" style={{ left: '68%', top: '82%', animationDelay: '-1.5s' }} />
        <div className="sci-sparkle" style={{ left: '44%', top: '90%', animationDelay: '-0.9s' }} />
      </div>
      <PageRenderer blocks={[heroBlock]} />

      {/* View mode toggle */}
      <div className="flex gap-2 border-b border-cabernet-mist/30 pb-1">
        {[
          { id: "documentos", label: "Documentos", icon: Search },
          { id: "pilares", label: "Pilares del Saber", icon: Sprout },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id as any)}
              className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold rounded-t-xl transition-all border-b-2 -mb-[2px] ${
                isActive 
                  ? "border-cabernet-light text-white bg-white/20 backdrop-blur-sm shadow-[0_0_16px_rgba(240,228,228,0.2)]" 
                  : "border-transparent text-cabernet-mist/90 hover:text-white hover:bg-white/10"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* PILARES DEL SABER — carousels per pilar */}
      {viewMode === "pilares" && (
        <div className="space-y-10" id="section-pilares">
          {PILAR_ORDER.map(pilarId => {
            const pilar = pilares.find(p => p.id === pilarId);
            if (!pilar) return null;
            return (
              <section key={pilar.id}>
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${PILAR_GRADIENT[pilar.id] || 'from-emerald-600 to-teal-700'} flex items-center justify-center text-white text-lg shadow-md shrink-0`}>
                    {PILAR_EMOJI[pilar.id] || '🌱'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-bold font-serif text-white [text-shadow:0_0_20px_rgba(240,228,228,0.3)]">{pilar.titulo}</h2>
                    <p className="text-xs text-cabernet-mist/90 line-clamp-1">{pilar.subtitulo} • {pilar.temas.length} temas</p>
                  </div>
                </div>
                <Carousel cardWidth="w-[300px] sm:w-[320px]">
                  {pilar.temas.map((tema) => {
                    const detail = subtemas[tema];
                    return (
                      <div key={tema} className="border-warm-soft rounded-2xl p-5 hover-lift cursor-pointer h-full bg-white">
                        <div className="flex items-start gap-3">
                          <span className="text-2xl shrink-0">{detail?.icono || "📍"}</span>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-serif text-sm font-bold text-stone-900 leading-snug mb-1">{tema}</h4>
                            {detail?.descripcion && (
                              <p className="text-xs text-stone-600 leading-relaxed line-clamp-3">{detail.descripcion}</p>
                            )}
                            {detail?.subtemas && detail.subtemas.length > 0 && (
                              <ul className="mt-2 space-y-1">
                                {detail.subtemas.slice(0, 3).map((st, sidx) => (
                                  <li key={sidx} className="flex items-start gap-1.5 text-[11px] text-stone-500">
                                    <CheckCircle className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                                    <span className="line-clamp-1">{st}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </Carousel>
              </section>
            );
          })}
        </div>
      )}

      {/* Documentos */}
      {viewMode === "documentos" ? (<div>
        {downloadSuccess && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl bg-stone-900 text-stone-50 p-4 shadow-xl border border-emerald-500/30 flex items-center gap-3 animate-bounce">
          <div className="h-8 w-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Download className="h-4 w-4" />
          </div>
          <div>
            <h5 className="text-xs font-bold font-serif">¡Descarga Iniciada!</h5>
            <p className="text-[10px] text-stone-400 mt-0.5">La ficha técnica &quot;{downloadSuccess}&quot; ha sido exportada en formato PDF para uso sin conexión.</p>
          </div>
        </div>
      )}

      {/* Docs Grid list */}
      {searchQuery || selectedCategory !== "Todos" || selectedDifficulty !== "Todos" ? (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="biblioteca-grid">
        {filteredDocs.length > 0 ? (
          filteredDocs.map((doc) => {
            const isFav = favorites.includes(doc.id);
            return (
              <div 
                key={doc.id}
                className="card-warm rounded-2xl p-6 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono tracking-wider font-semibold text-sunset bg-sunset/10 border border-sunset/20 px-2 py-0.5 rounded">
                      {doc.category}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(doc.id);
                      }}
                      className={`p-1.5 rounded-full border transition-all ${
                        isFav 
                          ? "bg-red-50 border-red-200 text-red-500" 
                          : "bg-stone-100 border-stone-200 text-stone-400 hover:text-red-500 hover:bg-red-50"
                      }`}
                      title={isFav ? "Quitar de favoritos" : "Guardar en favoritos"}
                    >
                      <Heart className="h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <h4 className="font-serif text-sm font-bold text-stone-900 leading-snug group-hover:text-emerald-700 transition-colors">
                      {doc.title}
                    </h4>
                    <p className="text-[11px] text-stone-500 font-mono">Por: {doc.author}</p>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed line-clamp-3">
                    {doc.description}
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {doc.tags.slice(0, 3).map((tag, i) => (
                      <span key={i} className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-md font-mono">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-stone-200 flex items-center justify-between text-xs">
                  <span className="text-[11px] font-mono text-stone-400">
                    Dificultad: <strong className="text-stone-600 font-semibold">{doc.difficulty}</strong>
                  </span>
                  <button
                    onClick={() => {
                      setSelectedDoc(doc);
                      navigate(`/biblioteca/${encodeURIComponent(doc.id)}`, { replace: true });
                    }}
                    className="text-xs font-semibold text-sunset hover:text-terracotta flex items-center gap-1 group-hover:translate-x-1 transition-transform"
                  >
                    <span>Ver documento</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-12 text-center space-y-3 card-warm rounded-3xl">
            <Info className="h-8 w-8 text-stone-400 mx-auto" />
            <h4 className="font-serif text-base font-bold text-stone-800">No se encontraron documentos</h4>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Intenta reduciendo los filtros de búsqueda o verificando que no haya errores de ortografía. Nuestra base está centrada exclusivamente en saberes validados de agricultura limpia.
            </p>
            <button 
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("Todos");
                setSelectedDifficulty("Todos");
              }} 
              className="text-xs font-semibold text-sunset hover:underline"
            >
              Restablecer todos los filtros
            </button>
          </div>
        )}
      </div>
      ) : (
        /* Carousels grouped by category */
        <div className="space-y-10">
          {DOC_CATEGORY_ORDER.map(cat => {
            const catDocs = docs.filter(d => getDocCategory(d) === cat);
            if (catDocs.length === 0) return null;
            const config = DOC_CATEGORY_CONFIG[cat];
            return (
              <section key={cat}>
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${config.gradient} flex items-center justify-center text-white text-lg shadow-md shrink-0`}>
                    {config.emoji}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold font-serif text-white [text-shadow:0_0_20px_rgba(240,228,228,0.3)]">{config.label}</h2>
                    <p className="text-xs text-cabernet-mist/90">{catDocs.length} documentos</p>
                  </div>
                </div>
                <Carousel onViewAll={() => setSelectedCategory(cat)}>
                  {catDocs.map(doc => (
                    <DocCard key={doc.id} doc={doc} onOpen={(d) => setSelectedDoc(d)} />
                  ))}
                </Carousel>
              </section>
            );
          })}
        </div>
      )}

      {/* Full Document Detail Modal */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 sm:p-6 backdrop-blur-xs overflow-y-auto" id="biblioteca-doc-modal">
          <div className="card-warm w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden my-4 rounded-2xl shadow-2xl">
            
            {/* Header image / info block */}
            <div className="p-6 sm:p-8 gradient-sunset text-white relative shrink-0">
              <button 
                onClick={closeDoc}
                className="absolute top-4 right-4 sm:top-5 sm:right-5 h-10 w-10 rounded-full bg-stone-900/40 text-stone-100 hover:bg-stone-900/60 hover:scale-105 active:scale-95 flex items-center justify-center transition-all border border-stone-100/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                id="close-modal-btn"
                aria-label="Cerrar documento"
                title="Cerrar (Esc)"
                type="button"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="space-y-3 pr-12 sm:pr-14">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-[10px] font-mono tracking-wider font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-2 py-0.5 rounded uppercase">
                    {selectedDoc.category}
                  </span>
                  <span className="text-[10px] font-mono text-stone-300">Versión: {selectedDoc.version || "v1.0"}</span>
                  <span className="text-[10px] font-mono text-stone-300">| Licencia: {selectedDoc.licencia || "Creative Commons BY-NC-SA 4.0"}</span>
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-stone-100 leading-tight">
                  {selectedDoc.title}
                </h3>
                <p className="text-xs text-stone-300 max-w-xl">
                  {selectedDoc.description || "Documento técnico de la Biblioteca Agroecológica."}
                </p>
              </div>
            </div>

            {/* Document Body */}
            <div className="p-6 sm:p-8 flex-1 overflow-y-auto space-y-6 min-h-0">
              {/* Main text content */}
                  <div className="space-y-4 text-stone-800 text-sm leading-relaxed whitespace-pre-wrap font-sans">
                    {selectedDocFullText
                      ? (selectedDoc.type === 'manual'
                          ? <InstrumentGuide content={selectedDocFullText} />
                          : <span className="whitespace-pre-wrap">{selectedDocFullText}</span>)
                      : <span className="whitespace-pre-wrap">{selectedDoc.description || "Contenido disponible próximamente."}</span>}
                  </div>

              {/* Related Courses (Chapter 2 principle - relational architecture) */}
              {Array.isArray(selectedDoc.relatedCourses) && selectedDoc.relatedCourses.length > 0 && (
                <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl space-y-2">
                  <h5 className="font-serif text-xs font-bold text-emerald-900 flex items-center gap-1">
                    <BookmarkCheck className="h-4 w-4" />
                    <span>Cursos Académicos Relacionados:</span>
                  </h5>
                  <p className="text-[11px] text-emerald-800 leading-normal">
                    Este documento es lectura mandatoria o de apoyo para asimilar profundamente las lecciones prácticas de:
                  </p>
                  <div className="flex gap-2 mt-1">
                    {selectedDoc.relatedCourses.map((courseId) => (
                      <button
                        key={courseId}
                        onClick={() => {
                          setSelectedDoc(null);
                          navigate("/academia/" + courseId);
                        }}
                        className="px-3 py-1 bg-emerald-600 text-stone-50 hover:bg-emerald-700 text-[10px] font-semibold rounded-lg transition-colors flex items-center gap-1"
                      >
                        <span>Ir al Curso en Academia</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Knowledge Graph: Related Content */}
              {(() => {
                const related = getRelatedNodes(selectedDoc.id);
                if (related.length === 0) return null;
                return (
                  <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl space-y-2">
                    <h5 className="font-serif text-xs font-bold text-amber-900 flex items-center gap-1">
                      <Sprout className="h-4 w-4" />
                      <span>Contenido Relacionado</span>
                    </h5>
                    <p className="text-[11px] text-amber-800">Otros recursos vinculados a este documento:</p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {related.slice(0, 6).map((node) => {
                        const badgeClass = {
                          course: 'bg-emerald-100 text-emerald-800',
                          recipe: 'bg-orange-100 text-orange-800',
                          glossary: 'bg-indigo-100 text-indigo-800',
                          protocol: 'bg-purple-100 text-purple-800',
                          guide: 'bg-teal-100 text-teal-800',
                          article: 'bg-amber-100 text-amber-800',
                          audio: 'bg-violet-100 text-violet-800',
                          video: 'bg-red-100 text-red-800',
                        }[node.type] || 'bg-stone-100 text-stone-800';
                        return (
                          <button
                            key={node.id}
                            onClick={() => {
                              setSelectedDoc(null);
                              if (node.type === 'course') {
                                navigate(`/academia/${node.id}`);
                              } else if (node.type === 'news') {
                                navigate('/comunidad');
                              } else if (['article', 'manual', 'guide', 'protocol', 'infographic', 'audio', 'video'].includes(node.type)) {
                                navigate(`/biblioteca/${node.id}`);
                              } else if (node.type === 'glossary') {
                                navigate('/recursos', { state: { tab: 'glosario', term: node.title } });
                              } else {
                                navigate('/recursos');
                              }
                            }}
                            className={`px-3 py-1.5 text-[10px] font-semibold rounded-lg transition-colors flex items-center gap-1.5 border border-transparent hover:border-amber-300 ${badgeClass}`}
                          >
                            <span>{node.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Verifiable scientific sources (Chapter 2 principle - verifiable source) */}
              <div className="space-y-2 pt-4 border-t border-stone-200">
                <h5 className="font-serif text-xs font-bold text-stone-900 uppercase tracking-tight">Fuentes Verificables y Bibliografía:</h5>
                <ul className="space-y-1 list-disc pl-4 text-stone-600 text-xs font-sans">
                  {Array.isArray(selectedDoc.sources) && selectedDoc.sources.length > 0 ? selectedDoc.sources.map((source, idx) => (
                    <li key={idx}>{source}</li>
                  )) : (
                    <li>Contenido elaborado por el Centro de Investigación Agroecológica de Laboratorio Respaldo Terra a partir de saberes validados de agricultura limpia.</li>
                  )}
                </ul>
              </div>
            </div>

            {/* Footer with actions */}
            <div className="p-4 bg-stone-100 border-t border-stone-200 flex items-center justify-between shrink-0">
              <button
                onClick={() => toggleFavorite(selectedDoc.id)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  favorites.includes(selectedDoc.id)
                    ? "bg-red-50 text-red-800 border border-red-200"
                    : "bg-stone-200 text-stone-700 hover:bg-stone-300 border border-stone-300"
                }`}
              >
                <Heart className={`h-4 w-4 ${favorites.includes(selectedDoc.id) ? "fill-current text-red-500" : ""}`} />
                <span>{favorites.includes(selectedDoc.id) ? "Guardado en Favoritos" : "Guardar en Favoritos"}</span>
              </button>

              <button
                onClick={() => handleDownloadSimulate(selectedDoc.title)}
                className="px-4 py-2 gradient-sunset text-white text-xs font-semibold rounded-xl hover-lift transition-all flex items-center gap-1.5 shadow-3d-sm"
              >
                <Download className="h-4 w-4" />
                <span>Descargar Ficha en PDF</span>
              </button>
            </div>

          </div>
        </div>
      )}
      </div>) : null}

    </div>
  );
}
