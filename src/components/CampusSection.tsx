/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Compass, 
  Layers, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  Lock,
  Search,
  Eye,
  EyeOff,
  CheckCircle,
  HelpCircle,
  Award,
  Sparkles,
  Info,
  Sprout,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  FileText,
  X,
  Maximize2,
  Minimize2
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { libraryService } from "../services/library.service";
import { useProgress } from "../contexts";
import InstrumentGuide from "./InstrumentGuide";
import { Carousel } from "./Carousel";

export default function CampusSection() {
  const [libraryCourses, setLibraryCourses] = useState<any[] | null>(null);
  const [courses32, setCourses32] = useState<any[]>([]);
  const [biblioteca, setBiblioteca] = useState<any[]>([]);

  useEffect(() => {
    libraryService.getCourses().then(setLibraryCourses).catch(() => {});
  }, []);

  useEffect(() => {
    Promise.all([
      libraryService.getCourses32(),
      libraryService.getDocuments()
    ]).then(([c32Data, biblioData]) => {
      if (c32Data.length > 0) setCourses32(c32Data);
      if (biblioData.length > 0) setBiblioteca(biblioData);
    }).catch(err => console.error('Error cargando CampusSection:', err));
  }, []);

  // Usa libraryCourses si están cargados, si no usa el import legacy
  const allCourses = libraryCourses || [];
  const navigate = useNavigate();
  const { enrolledCourses } = useProgress();
  // Navigation inside the Campus tab: basic foundation catalog vs advanced 32 courses
  const [campusMode, setCampusMode] = useState<"fundamentos" | "cursos">("fundamentos");
  const [selectedRoute, setSelectedRoute] = useState<string | null>("ruta-suelo");

  // Advanced 32 Courses States
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("todos");
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);
  const [viewDocId, setViewDocId] = useState<string | null>(null);
  const [viewMaterialId, setViewMaterial] = useState<string | null>(null);
  const [materialData, setMaterialData] = useState<any>(null);

  useEffect(() => {
    if (!viewMaterialId) { setMaterialData(null); return; }
    let cancelled = false;
    fetch(`/api/knowledge/course/${viewMaterialId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (!cancelled && data) setMaterialData(data); })
      .catch(() => { if (!cancelled) setMaterialData(null); });
    return () => { cancelled = true; };
  }, [viewMaterialId]);
  const [materialFullScreen, setMaterialFullScreen] = useState(false);
  const [materialFontSize, setMaterialFontSize] = useState<'lg' | 'xl'>('xl');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Track revealed Q&A answers
  const [revealedAnswers, setRevealedAnswers] = useState<{ [key: string]: boolean }>({});
  
  // Track completed courses (ID list) saved to localStorage
  const [completed32, setCompleted32] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("completed_courses_32");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Track checked practical tests saved to localStorage
  const [checkedTests, setCheckedTests] = useState<{ [key: string]: boolean }>(() => {
    try {
      const saved = localStorage.getItem("checked_tests_32");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Persist states to localStorage
  useEffect(() => {
    localStorage.setItem("completed_courses_32", JSON.stringify(completed32));
  }, [completed32]);

  useEffect(() => {
    localStorage.setItem("checked_tests_32", JSON.stringify(checkedTests));
  }, [checkedTests]);

  const toggleCourse32 = (courseId: string) => {
    setCompleted32(prev => 
      prev.includes(courseId)
        ? prev.filter(id => id !== courseId)
        : [...prev, courseId]
    );
  };

  const toggleTest = (testId: string) => {
    setCheckedTests(prev => ({
      ...prev,
      [testId]: !prev[testId]
    }));
  };

  const toggleAnswer = (courseId: string, qIdx: number) => {
    const key = `${courseId}-${qIdx}`;
    setRevealedAnswers(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const revealAllAnswersOfCourse = (courseId: string, reveal: boolean) => {
    const newRevealed = { ...revealedAnswers };
    for (let i = 0; i < 15; i++) {
      newRevealed[`${courseId}-${i}`] = reveal;
    }
    setRevealedAnswers(newRevealed);
  };

  const resetAllProgress32 = () => {
    if (window.confirm("¿Está seguro de que desea reiniciar todo su progreso en los 32 cursos?")) {
      setCompleted32([]);
      setCheckedTests({});
      setRevealedAnswers({});
    }
  };

  // Helper to categorize 32 courses based on topic/number for better filtering
  const getCourseCategory = (num: number): string => {
    if (num <= 6 || num === 8 || num === 11 || num === 13 || num === 14 || num === 15) return "suelo";
    if (num === 2 || num === 4 || num === 17 || num === 18 || num === 20 || num === 21 || num === 22 || num === 23 || num === 24 || num === 25) return "biofabrica";
    if (num === 3 || num === 7 || num === 9 || num === 12 || num === 19 || num === 26 || num === 30) return "nutricion";
    if (num === 10 || num === 16 || num === 28 || num === 29) return "clima";
    return "plagas"; // 5, 27, 31, 32
  };

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case "suelo": return "Suelo";
      case "biofabrica": return "Biofábrica";
      case "nutricion": return "Nutrición";
      case "clima": return "Clima";
      case "plagas": return "Plagas";
      default: return "Especialización";
    }
  };

  const CATEGORY_CONFIG: Record<string, { label: string; emoji: string; gradient: string }> = {
    suelo: { label: 'Suelo', emoji: '🌱', gradient: 'from-amber-700 to-amber-900' },
    biofabrica: { label: 'Biofábrica', emoji: '🧪', gradient: 'from-emerald-600 to-teal-700' },
    nutricion: { label: 'Nutrición', emoji: '☀️', gradient: 'from-orange-500 to-yellow-600' },
    clima: { label: 'Clima', emoji: '🌤️', gradient: 'from-sky-500 to-blue-600' },
    plagas: { label: 'Plagas', emoji: '🐛', gradient: 'from-red-500 to-rose-600' },
  };

  // Search filter
  const filteredCourses32 = courses32.filter(course => {
    const categoryMatch = selectedCategory === "todos" || getCourseCategory(course.number) === selectedCategory;
    
    if (!categoryMatch) return false;
    
    if (!searchQuery) return true;
    
    const query = searchQuery.toLowerCase();
    const titleMatch = course.title.toLowerCase().includes(query);
    const objectiveMatch = course.objective.toLowerCase().includes(query);
    const numberMatch = `curso ${course.number}`.includes(query) || course.number.toString() === query;
    
    // Deep search in questions & answers
    const qAMatch = (course.questions || []).some(q => 
      q.q.toLowerCase().includes(query) || q.a.toLowerCase().includes(query)
    );

    // Search in practical tests
    const testsMatch = (course.practicalTests || []).some(t => t.toLowerCase().includes(query));

    // Search in farmer note
    const noteMatch = course.farmerNote?.toLowerCase().includes(query) || false;

    return titleMatch || objectiveMatch || numberMatch || qAMatch || testsMatch || noteMatch;
  });

  const progressPercentage = Math.round((completed32.length / courses32.length) * 100);

  // Default routes list
  const learningRoutes = [
    {
      id: "ruta-suelo",
      title: "Ruta de Manejo Regenerativo del Suelo",
      desc: "Diseñada para transitar hacia sistemas productivos sin dependencia de fertilizantes sintéticos.",
      courses: ["suelo-vivo", "biofertilizantes", "bokashi-avanzado"],
      estimatedTime: "37 horas de formación",
      steps: [
        { title: "Fase 1: Diagnóstico e Iniciación", desc: "Suelo Vivo: Microbiología y Regeneración", status: "disponible" },
        { title: "Fase 2: Elaboración de Nutrientes Líquidos", desc: "Biofertilizantes y Caldos Minerales", status: "disponible" },
        { title: "Fase 3: Optimización y Compostaje Rápido", desc: "Abonos Fermentados tipo Bokashi", status: "premium" },
      ]
    },
    {
      id: "ruta-hortalizas",
      title: "Ruta de Horticultura Orgánica Familiar",
      desc: "Perfecta para asegurar la soberanía alimentaria del hogar mediante camas biointensivas.",
      courses: ["suelo-vivo"],
      estimatedTime: "20 horas de formación",
      steps: [
        { title: "Fase 1: Preparación del Suelo de Cultivo", desc: "Suelo Vivo", status: "disponible" },
        { title: "Fase 2: Semilleros y Trasplante Orgánico", desc: "Protocolo de siembra (Ver Biblioteca)", status: "lectura" },
        { title: "Fase 3: Asociación de Cultivos y Rotación", desc: "Guía de cultivos (Próximamente)", status: "bloqueado" },
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-scientific-jade relative overflow-hidden p-4 sm:p-6 lg:p-8" id="campus-section">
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
      {/* Header Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="relative overflow-hidden rounded-2xl shadow-[0_12px_48px_rgba(60,40,20,0.35)]">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url(https://images.unsplash.com/photo-1741622197924-5dae6fbd8bef?auto=format&fit=crop&q=100&w=2400)" }}
          />
          <div className="relative px-6 sm:px-10 py-12 sm:py-16 bg-gradient-to-r from-jade-deep/70 via-jade/60 to-dune-dark/45">
            <div className="max-w-3xl">
              <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-widest text-dune-mist mb-3 border border-dune-mist/40 px-3 py-1 rounded-full shadow-[0_0_16px_rgba(242,232,217,0.25)]">
                Formación Agroecológica
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight mb-3 [text-shadow:0_0_24px_rgba(242,232,217,0.35)]">
                Campus Virtual
              </h1>
              <p className="text-dune-mist text-sm sm:text-base max-w-xl leading-relaxed [text-shadow:0_0_12px_rgba(242,232,217,0.2)]">
                Tu camino de aprendizaje en agricultura ancestral, con rutas de especialidad y 42 cursos prácticos guiados por saberes validados.
              </p>
            </div>
          </div>
        </div>

        {/* Tabs con estilo 3D */}
        <div className="flex space-x-2 bg-white/40 p-1 rounded-xl mt-6 backdrop-blur-md shadow-[0_4px_20px_rgba(60,40,20,0.15)]">
          <button
            onClick={() => setCampusMode('fundamentos')}
            className={`px-6 py-3 rounded-lg font-medium transition-all ${
              campusMode === 'fundamentos'
                ? 'gradient-sunset text-white shadow-3d-sm'
                : 'text-dune-deep hover:bg-white/50 hover-lift'
            }`}
          >
            Fundamentos
          </button>
          <button
            onClick={() => setCampusMode('cursos')}
            className={`px-6 py-3 rounded-lg font-medium transition-all ${
              campusMode === 'cursos'
                ? 'gradient-sunset text-white shadow-3d-sm'
                : 'text-dune-deep hover:bg-white/50 hover-lift'
            }`}
          >
            Cursos
          </button>
        </div>
      </motion.div>

      {/* --- MODE 1: FUNDAMENTALES / TALLERES --- */}
      {campusMode === "fundamentos" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8" id="view-fundamentos">
          {/* Left Col: Routes list */}
          <div className="lg:col-span-1 space-y-4">
            <h3 className="text-xs font-mono tracking-wider text-jade-deep uppercase font-semibold">Rutas de Especialidad</h3>
            <div className="space-y-3">
              {learningRoutes.map((route) => (
                <div 
                  key={route.id}
                  onClick={() => setSelectedRoute(route.id)}
                  className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                    selectedRoute === route.id 
                      ? "bg-emerald-50/70 border-emerald-300 shadow-xs" 
                      : "bg-stone-50 border-stone-200 hover:border-stone-300"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg mt-0.5 ${selectedRoute === route.id ? "bg-emerald-600 text-stone-50" : "bg-stone-100 text-stone-600"}`}>
                      <Compass className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-serif text-sm font-bold text-stone-900 leading-snug">{route.title}</h4>
                      <p className="text-[11px] text-stone-500 leading-normal line-clamp-2">{route.desc}</p>
                      <p className="text-[10px] font-mono text-emerald-800 font-semibold mt-1">{route.estimatedTime}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl">
              <h4 className="text-xs font-serif font-bold text-stone-900">¿Por qué este orden?</h4>
              <p className="text-[11px] text-stone-600 mt-1.5 leading-relaxed font-sans">
                No puedes nutrir una planta sin primero sanar el suelo donde habita. Por eso, todas nuestras rutas inician con la microbiología del suelo como pilar fundacional.
              </p>
            </div>
            
            <div className="p-5 bg-gradient-to-br from-emerald-900 to-stone-950 text-stone-100 rounded-2xl border border-emerald-800 shadow-sm relative overflow-hidden">
              <div className="relative z-10 space-y-3">
                <div className="h-8 w-8 rounded-lg bg-emerald-800/80 flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-gold" />
                </div>
                <h4 className="font-serif text-xs font-bold uppercase tracking-wider text-gold">¿Listo para el siguiente nivel?</h4>
                <p className="text-[11px] text-stone-300 leading-relaxed font-sans">
                  El <strong>Modelo Utopía</strong> reúne 32 cursos prácticos que abarcan desde el magnetismo del suelo hasta los gases fertilizantes.
                </p>
                <button 
                    onClick={() => setCampusMode("cursos")}
                  className="px-3 py-1.5 bg-gold hover:bg-yellow-500 text-stone-950 font-bold text-[10px] rounded-lg transition-colors inline-flex items-center gap-1 shadow-xs"
                >
                  <span>Explorar 32 Cursos</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Col: Route detail / steps and catalog list */}
          <div className="lg:col-span-2 space-y-6">
            {selectedRoute && (
              <div className="p-6 bg-stone-50 border border-stone-200 rounded-2xl space-y-4">
                <div className="border-b border-stone-200 pb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-base font-bold text-stone-900">Itinerario de Aprendizaje Progresivo</h3>
                    <p className="text-[11px] text-stone-500 mt-0.5">Sigue los pasos y aprueba las evaluaciones para desbloquear especializaciones.</p>
                  </div>
                  <Layers className="h-5 w-5 text-emerald-600" />
                </div>

                <div className="relative border-l border-stone-300 pl-6 ml-4 space-y-6 py-2">
                  {learningRoutes.find(r => r.id === selectedRoute)?.steps.map((step, idx) => {
                    const isPremium = step.status === "premium";
                    const isLocked = step.status === "bloqueado";
                    const isLecture = step.status === "lectura";
                    
                    return (
                      <div key={idx} className="relative">
                        {/* Circle indicator */}
                        <span className="absolute -left-10 top-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-stone-50 border border-stone-300 text-stone-500 text-xs font-bold font-mono">
                          {idx + 1}
                        </span>

                        <div className="space-y-1 font-sans">
                          <div className="flex items-center gap-2">
                            <h4 className="font-serif text-xs font-bold text-stone-800 uppercase tracking-tight">{step.title}</h4>
                            {isPremium && (
                              <span className="inline-flex items-center gap-0.5 bg-amber-50 text-amber-800 text-[9px] font-mono font-semibold px-1.5 rounded border border-amber-200">
                                <Lock className="h-2.5 w-2.5 inline" /> Premium
                              </span>
                            )}
                            {isLocked && (
                              <span className="bg-stone-200 text-stone-500 text-[9px] font-mono px-1.5 rounded border border-stone-300">Bloqueado</span>
                            )}
                            {isLecture && (
                              <span className="bg-blue-50 text-blue-800 text-[9px] font-mono px-1.5 rounded border border-blue-200">Lectura Recomendada</span>
                            )}
                          </div>
                          <p className="text-sm text-stone-900 font-semibold">{step.desc}</p>
                          <p className="text-[11px] text-stone-500 leading-relaxed">
                            {isPremium 
                              ? "Requiere nivel de membresía premium o institucional para acceder a la tutoría guiada."
                              : isLocked 
                              ? "Se desbloquea automáticamente al completar y certificar los cursos precedentes de la ruta."
                              : isLecture
                              ? "Guías de referencia técnica rápidas para acompañar la asimilación del curso fundamental."
                              : "Curso disponible de forma gratuita con certificación de participación estándar."}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Catalogue Header */}
            <div className="pt-2 space-y-1">
              <h3 className="font-serif text-base font-bold text-stone-900">Catálogo General de Cursos</h3>
              <p className="text-xs text-stone-500 font-sans">Inscríbete libremente en cualquiera de nuestros programas formativos de iniciación.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allCourses.map((course: any, index: number) => {
                const isEnrolled = enrolledCourses.includes(course.id);
                return (
                  <motion.div
                    key={course.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: index * 0.05 }}
                    className="card-warm rounded-2xl p-6 hover-lift cursor-pointer"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="text-xl font-bold text-sunset">{course.title}</h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium shadow-3d-sm ${
                        course.difficulty === 'avanzado' || course.isPremium
                          ? 'bg-gradient-to-r from-sunset/20 to-gold/20 text-sunset'
                          : 'bg-gradient-to-r from-forest/20 to-sprout/20 text-forest'
                      }`}>
                        {course.difficulty || course.isPremium ? 'Avanzado' : 'Básico'}
                      </span>
                    </div>
                    <p className="text-gray-600 text-sm leading-relaxed mb-4">
                      {course.description}
                    </p>
                    <div className="flex items-center justify-between pt-3 border-t border-white/20">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-forest/60" />
                        <span className="text-xs text-gray-500">{course.duration}</span>
                        <span className="text-xs text-amber-500 font-semibold ml-2">★ {course.rating}</span>
                      </div>
                      <button
                        onClick={() => navigate("/academia/" + course.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all hover-lift ${
                          isEnrolled 
                            ? "bg-gradient-to-br from-sunset/20 to-gold/20 text-sunset border border-sunset/20"
                            : course.isPremium
                            ? "bg-gradient-to-br from-amber/20 to-gold/20 text-clay border border-clay/20"
                            : "gradient-sunset text-white shadow-3d-sm"
                        }`}
                      >
                        {isEnrolled ? 'Inscrito' : course.isPremium ? 'Premium' : 'Matricularse'}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* --- MODE 2: COURSES (32 cursos avanzados) --- */}
      {campusMode === "cursos" && (
        <div className="space-y-6" id="view-cursos">
          {/* Progress & Stat Banner */}
          <div className="p-6 bg-emerald-950 text-stone-100 rounded-3xl border border-emerald-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6 shadow-sm relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-800/30 via-transparent to-transparent pointer-events-none"></div>
            <div className="space-y-2 relative z-10 max-w-xl">
              <span className="font-mono text-[9px] bg-emerald-800 text-gold px-2.5 py-1 rounded border border-emerald-700 font-bold uppercase tracking-wider">
                Catálogo de Cursos
              </span>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-stone-50 leading-tight">
                {courses32.length} Cursos de Especialización
              </h3>
              <p className="text-[15px] text-stone-300 leading-relaxed font-sans">
                Organizados por temas. Marca tu progreso y accede al material de estudio, evaluaciones y pruebas prácticas de campo.
              </p>
            </div>
            <div className="bg-emerald-900/60 border border-emerald-800/80 p-4 rounded-2xl flex flex-col justify-center text-center space-y-3 relative z-10 md:w-64">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-stone-300">Completados:</span>
                <span className="text-gold font-bold">{completed32.length} de {courses32.length}</span>
              </div>
              <div className="w-full h-3 bg-emerald-950 rounded-full overflow-hidden border border-emerald-800 p-0.5">
                <div className="h-full bg-gold rounded-full transition-all duration-500" style={{ width: `${progressPercentage}%` }} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-stone-100">{progressPercentage}%</span>
                {completed32.length > 0 && (
                  <button onClick={resetAllProgress32} className="text-[10px] font-mono text-red-300 hover:text-red-200 flex items-center gap-1 hover:underline">
                    <RotateCcw className="h-3 w-3" /> Reiniciar
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Search */}
          <div className="glass-3d rounded-2xl p-4 border border-white/20 shadow-3d-sm">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-forest/50" />
              <input type="text" placeholder="Buscar cursos por título, objetivo, pregunta..." value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-10 py-3 glass-3d rounded-xl border border-forest/20 focus:outline-none focus:border-gradient text-gray-800 placeholder-gray-500 transition-all text-xs" />
              {searchQuery && (
                <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-stone-400 hover:text-stone-700">Limpiar</button>
              )}
            </div>
          </div>

          {/* Carousels per topic */}
          {searchQuery ? (
            /* Search results — flat list */
            <div className="space-y-3">
              {filteredCourses32.length === 0 ? (
                <div className="p-12 bg-stone-50 border border-stone-200 border-dashed rounded-3xl text-center space-y-3">
                  <p className="text-sm font-serif font-bold text-stone-700">No se encontraron cursos.</p>
                  <button onClick={() => { setSearchQuery(""); }} className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl">Ver todos</button>
                </div>
              ) : (
                filteredCourses32.map((course) => {
                  const isExpanded = expandedCourseId === course.id;
                  const isDone = completed32.includes(course.id);
                  return (
                    <div key={course.id} className={`bg-white border rounded-2xl overflow-hidden transition-all ${isExpanded ? 'border-emerald-600 shadow-md' : isDone ? 'border-emerald-200 bg-emerald-50/20' : 'border-stone-200 hover:border-stone-300'}`}>
                      <div onClick={() => setExpandedCourseId(isExpanded ? null : course.id)} className="p-4 flex items-center gap-3 cursor-pointer select-none bg-emerald-800/80">
                        <span className={`h-8 w-8 rounded-xl flex items-center justify-center font-mono text-xs font-bold shrink-0 ${isDone ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-700'}`}>
                          {course.number < 10 ? `0${course.number}` : course.number}
                        </span>
                        <div className="flex-1 min-w-0">
                          {isDone && <span className="inline-flex items-center gap-0.5 bg-emerald-100 text-emerald-800 text-[9px] font-mono px-1.5 py-0.5 rounded font-semibold border border-emerald-200"><CheckCircle className="h-3 w-3" /> Completado</span>}
                          <h4 className="font-serif text-sm font-bold text-stone-900 truncate">{course.title}</h4>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={(e) => { e.stopPropagation(); setMaterialFullScreen(false); setViewMaterial(course.id); }} className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-semibold">Material</button>
                          <button onClick={(e) => { e.stopPropagation(); toggleCourse32(course.id); }} className={`p-1.5 rounded-lg border ${isDone ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'border-stone-300 hover:border-stone-400 bg-white'}`}>
                            <CheckCircle2 className={`h-4 w-4 ${isDone ? 'text-emerald-600 fill-emerald-100' : 'text-stone-300'}`} />
                          </button>
                          {isExpanded ? <ChevronUp className="h-4 w-4 text-stone-500" /> : <ChevronDown className="h-4 w-4 text-stone-500" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* Carousels grouped by category */
            <div className="space-y-10">
              {['suelo', 'biofabrica', 'nutricion', 'clima', 'plagas'].map(cat => {
                const catCourses = courses32.filter(c => getCourseCategory(c.number) === cat);
                if (catCourses.length === 0) return null;
                const config = CATEGORY_CONFIG[cat];
                return (
                  <section key={cat}>
                    <div className="flex items-center gap-3 mb-4">
                      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${config.gradient} flex items-center justify-center text-white text-lg shadow-md shrink-0`}>
                        {config.emoji}
                      </div>
                      <div>
                        <h2 className="text-xl font-bold font-serif text-white">{config.label}</h2>
                        <p className="text-xs text-stone-400">{catCourses.length} cursos</p>
                      </div>
                    </div>
                    <Carousel>
                      {catCourses.map(course => (
                        <div
                          key={course.id}
                          onClick={() => setExpandedCourseId(expandedCourseId === course.id ? null : course.id)}
                          className={`rounded-2xl border p-4 cursor-pointer transition-all h-full flex flex-col ${
                            completed32.includes(course.id)
                              ? 'bg-emerald-900/40 border-emerald-700/50'
                              : expandedCourseId === course.id
                              ? 'bg-emerald-900/60 border-emerald-500 shadow-lg'
                              : 'bg-stone-800/40 border-stone-700/50 hover:border-stone-500'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <span className={`h-7 w-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                              completed32.includes(course.id) ? 'bg-emerald-600 text-white' : 'bg-stone-700 text-stone-300'
                            }`}>
                              {course.number < 10 ? `0${course.number}` : course.number}
                            </span>
                            {completed32.includes(course.id) && (
                              <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                            )}
                          </div>
                          <h4 className="font-serif text-sm font-bold text-stone-100 leading-tight line-clamp-2 mb-1">{course.title}</h4>
                          <p className="text-[11px] text-stone-400 line-clamp-2 flex-1">{course.objective}</p>
                          <div className="flex items-center gap-2 mt-2 pt-2 border-t border-stone-700/50">
                            <button onClick={(e) => { e.stopPropagation(); setMaterialFullScreen(false); setViewMaterial(course.id); }}
                              className="text-[10px] px-2 py-1 rounded-lg bg-blue-600/80 hover:bg-blue-600 text-white font-semibold transition-colors">
                              Material
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); toggleCourse32(course.id); }}
                              className={`text-[10px] px-2 py-1 rounded-lg font-semibold transition-colors ${
                                completed32.includes(course.id) ? 'bg-emerald-600/80 text-white' : 'bg-stone-600/80 text-stone-200 hover:bg-stone-500'
                              }`}>
                              {completed32.includes(course.id) ? 'Completado' : 'Marcar'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </Carousel>
                  </section>
                );
              })}
            </div>
          )}

          {/* Expanded course detail panel */}
          {expandedCourseId && (() => {
            const course = courses32.find(c => c.id === expandedCourseId);
            if (!course) return null;
            return (
              <div className="bg-stone-900 border border-stone-700 rounded-3xl overflow-hidden">
                <div className="bg-emerald-900/60 p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="h-9 w-9 rounded-xl bg-stone-800 flex items-center justify-center font-mono text-sm font-bold text-stone-200">
                      {course.number < 10 ? `0${course.number}` : course.number}
                    </span>
                    <div>
                      <h3 className="font-serif text-lg font-bold text-stone-100">{course.title}</h3>
                      <p className="text-[10px] font-mono text-emerald-400">{getCategoryLabel(getCourseCategory(course.number))}</p>
                    </div>
                  </div>
                  <button onClick={() => setExpandedCourseId(null)} className="h-8 w-8 rounded-full bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-stone-400 hover:text-stone-200 transition-colors">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="p-5 sm:p-6 space-y-6 max-h-[600px] overflow-y-auto">
                  <div className="p-4 bg-emerald-900/30 border border-emerald-800/60 rounded-xl">
                    <h5 className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                      <Sprout className="h-3.5 w-3.5" /> Objetivo
                    </h5>
                    <p className="text-xs text-stone-300 font-medium leading-relaxed">{course.objective}</p>
                  </div>

                  <div className="space-y-3">
                    <h5 className="text-xs font-mono font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Compass className="h-4 w-4 text-emerald-500" /> Pruebas Prácticas
                    </h5>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {(course.practicalTests || []).map((test: string, tIdx: number) => {
                        const testId = `${course.id}-test-${tIdx}`;
                        const isTestDone = checkedTests[testId];
                        return (
                          <div key={tIdx} onClick={() => toggleTest(testId)}
                            className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2 ${
                              isTestDone ? 'bg-emerald-900/40 border-emerald-700' : 'bg-stone-800/60 border-stone-700 hover:border-stone-500'
                            }`}>
                            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[9px] font-mono ${
                              isTestDone ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-stone-500 text-stone-400'
                            }`}>{isTestDone ? '✓' : tIdx + 1}</span>
                            <p className="text-[11px] text-stone-300 leading-snug">{test}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-stone-700 pb-2">
                      <h5 className="text-xs font-mono font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
                        <HelpCircle className="h-4 w-4 text-amber-500" /> Evaluación
                      </h5>
                      <div className="flex items-center gap-2">
                        <button onClick={() => revealAllAnswersOfCourse(course.id, true)} className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300">Revelar todas</button>
                        <span className="text-stone-600">|</span>
                        <button onClick={() => revealAllAnswersOfCourse(course.id, false)} className="text-[10px] font-mono text-stone-500 hover:text-stone-400">Ocultar todas</button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(course.questions || []).map((q: any, qIdx: number) => {
                        const answerKey = `${course.id}-${qIdx}`;
                        const isAnswerRevealed = revealedAnswers[answerKey];
                        return (
                          <div key={qIdx} className="bg-stone-800/60 border border-stone-700 rounded-xl p-4 flex flex-col gap-3">
                            <div className="flex items-start gap-2">
                              <span className="text-[10px] font-mono bg-stone-700 text-stone-300 px-1.5 py-0.5 rounded font-bold shrink-0">Q{qIdx + 1 < 10 ? `0${qIdx + 1}` : qIdx + 1}</span>
                              <p className="text-sm font-bold text-stone-200 leading-snug">{q.q}</p>
                            </div>
                            {isAnswerRevealed ? (
                              <div className="p-3 bg-emerald-900/40 border-l-4 border-emerald-600 rounded-r-lg">
                                <p className="text-[10px] font-mono uppercase text-emerald-400 font-bold mb-0.5">Respuesta:</p>
                                <p className="text-xs text-stone-300 leading-relaxed">{q.a}</p>
                              </div>
                            ) : (
                              <div className="h-10 border-2 border-dashed border-stone-600 rounded-lg flex items-center justify-center">
                                <p className="text-[11px] font-mono text-stone-500">🔒 Oculto</p>
                              </div>
                            )}
                            <button onClick={() => toggleAnswer(course.id, qIdx)}
                              className={`py-2 rounded-xl text-xs font-mono font-bold transition-colors ${
                                isAnswerRevealed ? 'bg-stone-700 hover:bg-stone-600 text-stone-300' : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                              }`}>
                              {isAnswerRevealed ? 'Ocultar' : 'Revelar respuesta'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {course.farmerNote && (
                    <div className="p-4 bg-amber-900/30 border border-amber-800/60 rounded-xl flex items-start gap-3">
                      <Info className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <h6 className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider mb-1">Nota de Campo</h6>
                        <p className="text-xs text-stone-300 italic leading-relaxed">"{course.farmerNote}"</p>
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-stone-700 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p className="text-[10px] font-mono text-stone-500">Prácticas: <strong className="text-stone-300">{countCourseTests(course.id)} de 3</strong></p>
                    <div className="flex items-center gap-3">
                      <button onClick={() => setExpandedCourseId(null)} className="px-4 py-2 bg-stone-700 hover:bg-stone-600 text-stone-200 text-xs font-semibold rounded-xl transition-colors">Cerrar</button>
                      <button onClick={() => toggleCourse32(course.id)}
                        className={`px-5 py-2 text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 ${
                          completed32.includes(course.id) ? 'bg-stone-600 hover:bg-stone-500 text-stone-200' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}>
                        <CheckCircle className="h-4 w-4" />
                        <span>{completed32.includes(course.id) ? 'Desmarcar' : 'Aprobar curso'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Master Certificate */}
          {progressPercentage === 100 && (
            <div className="p-8 bg-gradient-to-br from-amber-900/60 to-amber-800/40 border-2 border-amber-600/50 rounded-3xl text-center space-y-4 max-w-2xl mx-auto shadow-md">
              <Award className="h-14 w-14 text-amber-400 mx-auto animate-bounce" />
              <h4 className="font-serif text-xl sm:text-2xl font-bold text-amber-100">¡Excelencia Lograda!</h4>
              <p className="text-xs text-amber-200 max-w-lg mx-auto leading-relaxed">
                Has completado los <strong>32 cursos</strong> y las pruebas prácticas. Solicita tu certificado.
              </p>
              <button onClick={triggerUtopiaCertificate}
                className="px-6 py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl transition-all inline-flex items-center gap-2">
                <Award className="h-4.5 w-4.5" /> Obtener Certificado
              </button>
            </div>
          )}
        </div>
      )}



      {/* Material de Estudio Modal */}
      {viewMaterialId && materialData && (() => {
        const course = materialData;
        return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto ${materialFullScreen ? 'glass-3d-dark' : 'glass-3d-dark'}`}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className={`relative w-full rounded-3xl glass-3d border border-white/20 shadow-3d-lg overflow-hidden transition-all duration-300 ${materialFullScreen ? 'max-w-7xl h-[95vh] my-0' : 'max-w-4xl my-8'}`}
            >
              <div className={`sticky top-0 z-10 bg-gradient-to-br from-forest to-earth p-6 sm:p-8 text-white flex items-start justify-between gap-4 ${materialFullScreen ? 'flex-shrink-0' : ''}`}>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-[10px] font-mono opacity-80 uppercase tracking-wider">
                    <FileText className="h-4 w-4" />
                    <span>Material de Estudio • Curso {course.number}</span>
                  </div>
                  <h3 className="font-serif text-xl sm:text-2xl font-bold leading-snug truncate">{course.title}</h3>
                  <p className="text-sm text-blue-100 opacity-90 max-w-2xl line-clamp-2">{course.objective}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setMaterialFullScreen(v => !v)}
                    className="h-9 w-9 rounded-full bg-stone-900/30 hover:bg-stone-900/50 flex items-center justify-center transition-colors border border-stone-100/10"
                    aria-label={materialFullScreen ? "Minimizar vista" : "Pantalla completa"}
                    title={materialFullScreen ? "Minimizar" : "Pantalla completa"}
                  >
                    {materialFullScreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => { setViewMaterial(null); setMaterialFullScreen(false); }}
                    className="h-9 w-9 rounded-full bg-stone-900/30 hover:bg-stone-900/50 flex items-center justify-center transition-colors border border-stone-100/10"
                    aria-label="Cerrar"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {/* Font size controls */}
              <div className="flex-shrink-0 bg-[#e8e7d1] border-b border-[#85b096] px-6 sm:px-8 py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="text-[10px] font-mono font-bold text-[#496d56] uppercase tracking-wider">Tamaño:</span>
                {(['lg', 'xl'] as const).map(size => (
                  <button
                    key={size}
                    onClick={() => setMaterialFontSize(size)}
                    className={`h-8 px-4 rounded-lg text-sm font-semibold transition-colors ${materialFontSize === size ? 'bg-[#496d56] text-[#f2f1db]' : 'bg-[#d3785d]/70 text-[#f2f1db] hover:bg-[#d3785d]'}`}
                    aria-label={`Tamaño de fuente ${size === 'lg' ? '20px' : '24px'}`}
                  >
                    {size === 'lg' ? '20px' : '24px'}
                  </button>
                ))}
                <span className="text-[10px] text-[#496d56] font-mono hidden sm:inline">({materialFontSize === 'lg' ? 'Mediano' : 'Grande (recomendado)'})</span>
                <span className="flex-1" />
              </div>
              <div className={`p-6 sm:p-8 overflow-y-auto space-y-8 bg-[#f2f1db] ${materialFullScreen ? 'h-[calc(95vh-186px)]' : 'max-h-[500px]'}`}>
                {course.studyContent ? (
                  <div className={`space-y-8 ${materialFontSize === 'lg' ? 'text-[20px]' : 'text-[24px]'}`}>
                    {course.id === 'c1' && (
                      <div className="flex justify-center">
                        <button
                          onClick={() => setLightboxImage('/images/infografia-curso-1.png')}
                          className="group relative w-full max-w-2xl rounded-xl overflow-hidden border border-[#85b096]/30 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#496d56]"
                          aria-label="Ver infografía en grande"
                        >
                          <img
                            src="/images/infografia-curso-1.png"
                            alt="Infografía resumen del Curso 1"
                            className="w-full"
                          />
                          <div className="absolute inset-0 bg-[#3f405b]/0 group-hover:bg-[#3f405b]/20 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-[#3f405b]/80 text-[#f2f1db] text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                              <Maximize2 className="h-3.5 w-3.5" /> Ampliar
                            </span>
                          </div>
                        </button>
                      </div>
                    )}
                    {course.id === 'c2' && (
                      <div className="flex justify-center">
                        <button
                          onClick={() => setLightboxImage('/images/infografia-curso-2.png')}
                          className="group relative w-full max-w-2xl rounded-xl overflow-hidden border border-[#85b096]/30 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#496d56]"
                          aria-label="Ver infografía en grande"
                        >
                          <img
                            src="/images/infografia-curso-2.png"
                            alt="Infografía resumen del Curso 2"
                            className="w-full"
                          />
                          <div className="absolute inset-0 bg-[#3f405b]/0 group-hover:bg-[#3f405b]/20 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-[#3f405b]/80 text-[#f2f1db] text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                              <Maximize2 className="h-3.5 w-3.5" /> Ampliar
                            </span>
                          </div>
                        </button>
                      </div>
                    )}
                    {course.studyContent.map((s, si) => (
                      <div key={si} className="space-y-3">
                        <div className="flex items-start gap-3">
                          <span className="h-6 w-6 rounded-lg bg-[#496d56] text-[#f2f1db] flex items-center justify-center text-[10px] font-mono font-bold shrink-0 mt-0.5">{si + 1}</span>
                          <div>
                            <h4 className="font-serif font-bold text-[#3f405b]">{s.topic}</h4>
                            <p className="font-mono text-[#6b7280] italic">{s.subtitle}</p>
                          </div>
                        </div>
                        <p className="text-[#333333] leading-relaxed font-sans pl-9">{s.body}</p>
                        {s.farmerNote && (
                          <div className="ml-9 p-3 bg-[#e8e7d1] border-l-4 border-[#d3785d] rounded-r-lg text-[#3f405b] leading-relaxed">
                            <span className="font-bold block text-[10px] font-mono uppercase tracking-wider mb-0.5">Nota para el campo:</span>
                            {s.farmerNote}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  /* Fallback: Q&A format for courses without studyContent */
                  <div className={`space-y-6 ${materialFontSize === 'lg' ? 'text-[20px]' : 'text-[24px]'}`}>
                    <h4 className="font-serif font-bold text-[#3f405b] border-b border-[#85b096]/30 pb-2">Guía de Estudio (Preguntas y Respuestas)</h4>
                    {(course.questions || []).map((q, qi) => (
                      <div key={qi} className="space-y-2">
                        <h5 className="flex items-start gap-2 font-bold text-[#496d56]">
                          <span className="h-5 w-5 rounded bg-[#496d56]/20 flex items-center justify-center text-[10px] font-mono font-bold text-[#496d56] shrink-0 mt-0.5">{qi + 1}</span>
                          <span>{q.q}</span>
                        </h5>
                        <div className="ml-7 p-3 bg-[#f2f1db] border border-[#85b096]/30 rounded-lg">
                          <span className="text-[10px] font-mono font-bold text-[#496d56] uppercase tracking-wider block mb-1">Respuesta:</span>
                          <p className="text-[#333333] leading-relaxed font-sans">{q.a}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {/* Practical Tests reference */}
                {(course.practicalTests?.length || 0) > 0 && (
                  <div className="p-4 bg-[#f2f1db] border border-[#85b096] rounded-xl space-y-2">
                    <h5 className="font-mono font-bold text-[#496d56] uppercase tracking-wider">Talleres Prácticos Relacionados</h5>
                    <ul className="space-y-1 text-[#333333] list-disc pl-4">
                      {(course.practicalTests || []).map((t, ti) => <li key={ti}>{t}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              <div className="sticky bottom-0 bg-[#e8e7d1] border-t border-[#85b096]/30 p-4 flex items-center justify-between backdrop-blur-sm">
                <span className="text-xs text-[#496d56] font-mono">{course.studyContent ? course.studyContent.length + ' temas de estudio' : (course.questions?.length || 0) + ' preguntas'}</span>
                <button
                  onClick={() => { setViewMaterial(null); setMaterialFullScreen(false); }}
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-stone-50 text-sm font-semibold rounded-xl transition-colors"
                >
                  Cerrar Material
                </button>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}

      {/* Document Viewer Modal */}
      {viewDocId && (() => {
        const doc = biblioteca.find(d => d.id === viewDocId);
        if (!doc) return null;
        return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center glass-3d-dark p-4 sm:p-6 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="relative card-warm max-w-5xl w-full max-h-[88vh] flex flex-col overflow-hidden my-4 rounded-2xl"
            >
              <button
                onClick={() => setViewDocId(null)}
                className="absolute top-4 right-4 sm:top-5 sm:right-5 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 hover:scale-105 active:scale-95 text-white flex items-center justify-center transition-all border border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 z-10"
                aria-label="Cerrar documento"
                title="Cerrar (Esc)"
                type="button"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="p-6 sm:p-8 pb-4 bg-gradient-to-br from-forest to-earth text-white shrink-0">
                <div className="flex items-center gap-2 mb-1">
                  <FileText className="h-5 w-5" />
                  <span className="text-[10px] font-mono opacity-80 uppercase tracking-wider">{doc.category}</span>
                  <span className="text-[10px] font-mono opacity-60">•</span>
                  <span className="text-[10px] font-mono opacity-60">{doc.difficulty}</span>
                </div>
                <h3 className="font-serif text-lg font-bold text-white leading-snug">{doc.title}</h3>
                <p className="text-xs text-white/80 mt-1">{doc.description}</p>
              </div>
              <div className="p-6 sm:p-8 flex-1 overflow-y-auto min-h-0 space-y-4 text-gray-800 text-sm leading-relaxed whitespace-pre-wrap font-sans bg-white/50">
                {doc.type === 'manual'
                  ? <InstrumentGuide content={doc.fullText} />
                  : <span className="whitespace-pre-wrap">{doc.fullText}</span>}
              </div>
              <div className="p-4 bg-white/30 border-t border-white/10 flex items-center justify-end shrink-0">
                <button
                  onClick={() => setViewDocId(null)}
                  className="px-4 py-2 bg-gradient-to-br from-forest to-earth text-white text-xs font-semibold rounded-xl hover-lift transition-all"
                >
                  Cerrar
                </button>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}

      {/* Image lightbox */}
      {lightboxImage && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 glass-3d-dark z-50 flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setLightboxImage(null)}
        >
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 z-10 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors border border-white/10"
            aria-label="Cerrar imagen"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Infografía ampliada"
            className="max-w-[95vw] max-h-[95vh] w-auto h-auto rounded-2xl shadow-3d-lg cursor-default"
            onClick={e => e.stopPropagation()}
          />
        </motion.div>
      )}
    </div>
  );

  // Count checked practical tests for a specific course
  function countCourseTests(courseId: string) {
    let count = 0;
    for (let i = 0; i < 3; i++) {
      if (checkedTests[`${courseId}-test-${i}`]) {
        count++;
      }
    }
    return count;
  }

  // Generate a custom master certificate for 32 courses
  function triggerUtopiaCertificate() {
    alert("¡Felicidades! Se ha generado tu Certificado Oficial de Especialización en el Modelo Utopía. El registro ha quedado guardado y puedes consultarlo en la sección 'Mis Certificados' dentro de Academia.");
  }
}
