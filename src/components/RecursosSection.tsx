/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Calculator, 
  HelpCircle, 
  Droplet, 
  Scale, 
  Info,
  CheckCircle,
  Award,
  Search,
  BookOpen,
  FlaskConical,
  Sprout,
  Check,
  MapPin,
  Clock,
  AlertTriangle,
  ArrowRight,
  Sparkles
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { libraryService } from "../services/library.service";
import { scrollBehavior } from "../utils/motion";
import { getRelatedNodes } from "../core/knowledge/graph";
import { PageRenderer } from "./blocks";
import { Carousel } from "./Carousel";

export default function RecursosSection() {
  const navigate = useNavigate();
  const location = useLocation();

  // Datasets
  const [mitos, setMitos] = useState<any[]>([]);
  const [casosExito, setCasosExito] = useState<any[]>([]);
  const [numerosClave, setNumerosClave] = useState<any[]>([]);
  const [recetas, setRecetas] = useState<any[]>([]);
  const [glosario, setGlosario] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      libraryService.getMitosAll(),
      libraryService.getCasosExito(),
      libraryService.getNumerosClaveAll(),
      libraryService.getRecetasHome(),
      libraryService.getGlosarioHome(),
    ]).then(([mitosData, casosData, numsData, recetasData, glosarioData]) => {
      if (mitosData.length > 0) setMitos(mitosData);
      if (casosData.length > 0) setCasosExito(casosData);
      if (numsData.length > 0) setNumerosClave(numsData);
      if (recetasData.length > 0) setRecetas(recetasData);
      if (glosarioData.length > 0) setGlosario(glosarioData);
    }).catch(error => {
      console.error('Error cargando datasets RecursosSection:', error);
    });
  }, []);

  // Mitos state
  const [flippedMitoId, setFlippedMitoId] = useState<string | null>(null);

  // Calculadoras
  const [activeCalc, setActiveCalc] = useState<"humedad" | "cn">("humedad");
  const [greenWeight, setGreenWeight] = useState<number>(30);
  const [dryWeight, setDryWeight] = useState<number>(20);
  const [addedWater, setAddedWater] = useState<number>(0);
  const [vacaWeight, setVacaWeight] = useState<number>(40);
  const [gallinaWeight, setGallinaWeight] = useState<number>(10);
  const [pajaWeight, setPajaWeight] = useState<number>(30);
  const [aserrinWeight, setAserrinWeight] = useState<number>(10);

  // Recetario state
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos");
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>("biol-2");
  const [checkedIngredients, setCheckedIngredients] = useState<string[]>([]);

  // Glosario State
  const [glosarioQuery, setGlosarioQuery] = useState("");

  // Handle incoming navigation state
  useEffect(() => {
    const state = location.state as { tab?: string; term?: string } | null;
    const term = state?.term;
    if (!term) return;

    // La seccion muestra un glosario curado (50 terminos), pero el buscador
    // puede enviar terminos del glosario completo. Filtrar por un termino que
    // no esta dejaria la seccion vacia ("Sin resultados"), asi que en ese caso
    // solo se desplaza a la seccion.
    const exists = glosario.some(
      (item) => String(item.termino).toLowerCase() === term.toLowerCase()
    );
    if (!exists) {
      setGlosarioQuery('');
      // Se espera a que la pagina termine de montar (los datasets llegan por
      // fetch) para que el scroll no se pierda por el reflow.
      const timer = setTimeout(() => {
        document.getElementById('glosario-section')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
      }, 300);
      return () => clearTimeout(timer);
    }

    setGlosarioQuery(term);
    const timer = setTimeout(() => {
      document.getElementById(`glosario-${term}`)?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
    }, 300);
    return () => clearTimeout(timer);
  }, [location.state, glosario]);

  // Calculator helpers
  const calculateMoisture = () => {
    const totalWeight = greenWeight + dryWeight + addedWater;
    if (totalWeight === 0) return 0;
    const waterWeight = (greenWeight * 0.75) + (dryWeight * 0.15) + addedWater;
    return Math.round((waterWeight / totalWeight) * 100);
  };

  const moisturePct = calculateMoisture();

  const getMoistureFeedback = (pct: number) => {
    if (pct < 40) return { status: "Muy Seco", color: "text-amber-700 bg-amber-50 border-amber-200", desc: "Los microorganismos benéficos entrarán en latencia.", action: "Agrega de 5 a 10 litros de agua limpia distribuyéndola uniformemente." };
    if (pct <= 60) return { status: "Óptimo", color: "text-emerald-800 bg-emerald-50 border-emerald-200", desc: "Rango perfecto de humedad.", action: "Realiza volteos cada 3 días si la temperatura supera los 65°C." };
    return { status: "Muy Húmedo", color: "text-red-800 bg-red-50 border-red-200", desc: "El exceso de agua desplaza al aire de los poros.", action: "Voltea y mezcla paja, cascarilla de arroz u hojas secas." };
  };

  const moistureFeedback = getMoistureFeedback(moisturePct);

  const calculateCNRatio = () => {
    const nVaca = vacaWeight * 0.015;
    const nGallina = gallinaWeight * 0.03;
    const nPaja = pajaWeight * 0.005;
    const nAserrin = aserrinWeight * 0.001;
    const totalN = nVaca + nGallina + nPaja + nAserrin;
    if (totalN === 0) return 0;
    const totalC = (nVaca * 18) + (nGallina * 10) + (nPaja * 80) + (nAserrin * 150);
    return Math.round((totalC / totalN) * 10) / 10;
  };

  const cnRatio = calculateCNRatio();

  const getCNFeedback = (ratio: number) => {
    if (ratio < 20) return { status: "Exceso de Nitrógeno", color: "text-red-800 bg-red-50 border-red-200", desc: "Hay demasiada materia nitrogenada.", action: "Añade paja seca o viruta de madera para equilibrar." };
    if (ratio <= 35) return { status: "Óptimo", color: "text-emerald-800 bg-emerald-50 border-emerald-200", desc: "Equilibrio perfecto de carbono y nitrógeno.", action: "¡Receta balanceada! Los microorganismos se multiplicarán eficientemente." };
    return { status: "Exceso de Carbono", color: "text-amber-800 bg-amber-50 border-amber-200", desc: "No hay suficiente nitrógeno.", action: "Añade estiércol fresco o restos de leguminosas." };
  };

  const cnFeedback = getCNFeedback(cnRatio);

  const toggleIngredient = (ingredient: string) => {
    setCheckedIngredients(prev => 
      prev.includes(ingredient) ? prev.filter(i => i !== ingredient) : [...prev, ingredient]
    );
  };

  const filteredGlosario = React.useMemo(() => {
    if (!glosarioQuery.trim() || glosario.length === 0) return glosario;
    const q = glosarioQuery.toLowerCase();
    const exact = glosario.filter(item =>
      item.termino.toLowerCase().includes(q) || item.definicion.toLowerCase().includes(q)
    );
    if (exact.length > 0) return exact;
    const tokens = q.split(/\s+/).filter(w => w.length > 2);
    if (tokens.length === 0) return glosario;
    const scored = glosario.map(item => {
      let score = 0;
      const term = item.termino.toLowerCase();
      const def = item.definicion.toLowerCase();
      for (const t of tokens) {
        if (term.includes(t)) score += 10;
        else if (def.includes(t)) score += 3;
      }
      return { item, score };
    }).filter(e => e.score > 0).sort((a, b) => b.score - a.score).map(e => e.item);
    return scored.length > 0 ? scored.slice(0, 50) : glosario.filter(item =>
      tokens.some(t => item.termino.toLowerCase().includes(t))
    );
  }, [glosarioQuery, glosario]);

  const filteredRecipes = selectedCategory === "Todos"
    ? recetas
    : recetas.filter(r => r.categoria === selectedCategory);
  const recipeCategories = ["Todos", ...Array.from(new Set(recetas.map(r => r.categoria)))];

  return (
    <div className="min-h-screen bg-scientific-eco relative overflow-hidden space-y-8 py-4" id="recursos-hub">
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
      <PageRenderer blocks={[{
        type: 'hero',
        id: 'recursos-hero',
        props: {
          badge: 'Sabiduría y Ciencia de la Tierra',
          title: 'Centro de Recursos Interactivos',
          subtitle: 'Explora la base de datos completa de Laboratorio Respaldo Terra. Desmiente mitos, calcula formulaciones y aprende recetas biológicas probadas.',
          backgroundImage: 'https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&q=100&w=2400',
          gradient: 'bg-gradient-to-r from-eco-deep/70 via-eco/60 to-clay/45 shadow-[0_12px_48px_rgba(30,90,60,0.45)]',
        },
      }]} />

      {/* ─── 1. MITOS VS REALIDAD ─── */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-md shrink-0">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-serif text-ivory [text-shadow:0_0_20px_rgba(247,245,240,0.3)]">Mitos vs. Realidad</h2>
            <p className="text-xs text-ivory/80">{mitos.length} mitos desmentidos con ciencia</p>
          </div>
        </div>
        <Carousel>
          {mitos.map(mito => {
            const isFlipped = flippedMitoId === mito.id;
            return (
              <div
                key={mito.id}
                onClick={() => setFlippedMitoId(isFlipped ? null : mito.id)}
                className={`h-[280px] rounded-2xl border p-4 cursor-pointer transition-all duration-300 flex flex-col justify-between overflow-hidden shadow-xs hover:shadow-md ${
                  isFlipped ? "bg-stone-900 border-stone-950 text-stone-100 scale-[1.02]" : "bg-white border-stone-200 hover:border-emerald-300 text-stone-900"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{mito.icono}</span>
                    <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full font-bold ${isFlipped ? "bg-emerald-500/20 text-emerald-400" : "bg-stone-100 text-stone-800"}`}>
                      {isFlipped ? "CIENCIA" : "MITO"}
                    </span>
                  </div>
                  <h4 className="font-serif text-sm font-bold leading-tight line-clamp-2">{mito.titulo}</h4>
                  {!isFlipped ? (
                    <p className="text-xs text-stone-600 italic line-clamp-3">{mito.mito}</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      <p className="text-stone-200 leading-relaxed font-semibold line-clamp-3">{mito.realidad}</p>
                      <div className="flex items-start gap-1">
                        <Check className="h-3 w-3 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="text-[10px] text-stone-300 line-clamp-2">{mito.accion}</span>
                      </div>
                    </div>
                  )}
                </div>
                <span className={`text-[10px] font-semibold mt-2 ${isFlipped ? "text-emerald-400" : "text-emerald-700"}`}>
                  {isFlipped ? "← Ver mito" : "Ver realidad →"}
                </span>
              </div>
            );
          })}
        </Carousel>
      </section>

      {/* ─── 2. RECETARIO DE BIOINSUMOS ─── */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shrink-0">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold font-serif text-ivory [text-shadow:0_0_20px_rgba(247,245,240,0.3)]">Recetario de Bioinsumos</h2>
            <p className="text-xs text-ivory/80">{recetas.length} recetas biológicas probadas</p>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-end">
            {recipeCategories.map(cat => (
              <button key={cat} onClick={() => setSelectedCategory(cat)}
                className={`min-h-6 inline-flex items-center px-2.5 py-1 text-[10px] font-semibold rounded-lg transition-colors ${selectedCategory === cat ? "bg-emerald-600 text-white" : "bg-stone-100 hover:bg-stone-200 text-stone-700"}`}>
                {cat}
              </button>
            ))}
          </div>
        </div>
        <Carousel>
          {filteredRecipes.map(recipe => (
            <div
              key={recipe.id}
              onClick={() => setExpandedRecipeId(recipe.id)}
              className={`rounded-2xl border p-4 cursor-pointer transition-all h-full flex flex-col ${expandedRecipeId === recipe.id ? "bg-white border-emerald-500 shadow-sm ring-1 ring-emerald-500/10" : "bg-white border-stone-200 hover:border-stone-300"}`}
            >
              <div className="flex items-start gap-2 mb-2">
                <span className="text-xl">{recipe.icono}</span>
                <div>
                  <span className="text-[9px] font-mono bg-stone-100 px-1.5 py-0.5 rounded text-stone-600 font-bold">{recipe.categoria}</span>
                  <span className="text-[9px] font-mono text-stone-400 ml-1">{recipe.tiempo}</span>
                </div>
              </div>
              <h4 className="font-serif text-sm font-bold text-stone-900 line-clamp-2 mb-1">{recipe.titulo}</h4>
              <p className="text-xs text-stone-600 line-clamp-2 flex-1">{recipe.descripcion}</p>
              {expandedRecipeId === recipe.id && recipe.pasos && (
                <div className="mt-2 pt-2 border-t border-stone-100 space-y-1">
                  {recipe.pasos.slice(0, 2).map((paso: string, i: number) => (
                    <p key={i} className="text-[10px] text-stone-500 flex gap-1">
                      <span className="font-bold text-emerald-600 shrink-0">{i + 1}.</span>
                      <span className="line-clamp-1">{paso}</span>
                    </p>
                  ))}
                  {recipe.pasos.length > 2 && (
                    <p className="text-[10px] text-emerald-600 font-semibold">+{recipe.pasos.length - 2} pasos más</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </Carousel>
      </section>

      {/* ─── 3. CALCULADORAS DE CAMPO ─── */}
      <section className="max-w-7xl mx-auto px-6" id="hub-calculadoras">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center text-white shadow-md shrink-0">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-serif text-ivory [text-shadow:0_0_20px_rgba(247,245,240,0.3)]">Calculadoras de Campo</h2>
            <p className="text-xs text-ivory/80">Herramientas interactivas para tu finca</p>
          </div>
        </div>

        <div className="flex rounded-xl bg-stone-100 p-1 border border-stone-200 max-w-md mx-auto mb-6">
          <button onClick={() => setActiveCalc("humedad")}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${activeCalc === "humedad" ? "bg-white text-emerald-800 shadow-sm border border-stone-200" : "text-stone-600 hover:text-stone-900"}`}>
            <Droplet className="h-4 w-4 text-emerald-600" /> Humedad
          </button>
          <button onClick={() => setActiveCalc("cn")}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${activeCalc === "cn" ? "bg-white text-emerald-800 shadow-sm border border-stone-200" : "text-stone-600 hover:text-stone-900"}`}>
            <Scale className="h-4 w-4 text-emerald-600" /> C:N
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
            {activeCalc === "humedad" ? (
              <div className="space-y-5">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="font-serif text-lg font-bold text-stone-900">Humedad en Compostaje</h3>
                  <p className="text-[11px] text-stone-600 mt-1">Estima la humedad mezclando residuos verdes y cafés.</p>
                </div>
                {[
                  { label: "Materia Verde Fresca", value: greenWeight, set: setGreenWeight, max: 150, step: 5, note: "Residuos de cocina, malezas, estiércoles frescos." },
                  { label: "Materia Seca Café", value: dryWeight, set: setDryWeight, max: 150, step: 5, note: "Hojas secas, paja, viruta." },
                  { label: "Agua Añadida", value: addedWater, set: setAddedWater, max: 50, step: 1, note: "Agua vertida en el volteo." },
                ].map(slider => (
                  <div key={slider.label} className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <label className="font-semibold text-stone-700">{slider.label}</label>
                      <span className="font-mono bg-stone-100 px-2 py-0.5 rounded text-stone-700 font-bold">{slider.value} {slider.label === "Agua Añadida" ? "L" : "kg"}</span>
                    </div>
                    <input type="range" min="0" max={slider.max} step={slider.step} value={slider.value}
                      onChange={(e) => slider.set(Number(e.target.value))}
                      className="w-full accent-emerald-600 h-1.5 bg-stone-100 rounded-lg appearance-none cursor-pointer" />
                    <p className="text-[10px] text-stone-500 italic">{slider.note}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="font-serif text-lg font-bold text-stone-900">Relación C:N</h3>
                  <p className="text-[11px] text-stone-600 mt-1">Alinea estiércol y rastrojos para una compostaje óptimo.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: "Estiércol Vacuno", value: vacaWeight, set: setVacaWeight },
                    { label: "Gallinaza", value: gallinaWeight, set: setGallinaWeight },
                    { label: "Pajas / Rastrojos", value: pajaWeight, set: setPajaWeight },
                    { label: "Aserrín / Viruta", value: aserrinWeight, set: setAserrinWeight },
                  ].map(inp => (
                    <div key={inp.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-stone-700">{inp.label}</span>
                        <span className="font-mono font-bold text-stone-700">{inp.value} kg</span>
                      </div>
                      <input type="number" min="0" value={inp.value}
                        onChange={(e) => inp.set(Math.max(0, Number(e.target.value)))}
                        className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs outline-none focus:border-emerald-500" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
            {activeCalc === "humedad" ? (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <span className="text-[10px] font-mono text-stone-500 uppercase font-bold tracking-wide">HUMEDAD</span>
                  <div className="flex justify-center items-baseline gap-1">
                    <span className="font-serif text-5xl font-black text-stone-900">{moisturePct}%</span>
                    <span className="text-stone-400 font-mono text-xs">H.R.</span>
                  </div>
                  <div className="relative w-full h-3 bg-stone-100 rounded-full overflow-hidden mt-3 border border-stone-200">
                    <div className="absolute left-0 top-0 h-full w-[40%] bg-amber-400/30 border-r border-stone-300/30" />
                    <div className="absolute left-[40%] top-0 h-full w-[20%] bg-emerald-500 border-r border-stone-300/30" />
                    <div className="absolute left-[60%] top-0 h-full w-[40%] bg-red-400/30" />
                    <div className="absolute top-0 h-full w-1 bg-stone-950 shadow-md transition-all duration-300"
                      style={{ left: `${Math.min(100, Math.max(0, moisturePct))}%` }} />
                  </div>
                </div>
                <div className={`p-4 rounded-2xl border space-y-2 ${moistureFeedback.color}`}>
                  <h4 className="font-serif text-xs font-bold uppercase tracking-wider">ESTADO: {moistureFeedback.status}</h4>
                  <p className="text-xs leading-relaxed">{moistureFeedback.desc}</p>
                  <p className="text-[11px] leading-relaxed pt-2 border-t border-stone-300/25"><strong>Consejo:</strong> {moistureFeedback.action}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <span className="text-[10px] font-mono text-stone-500 uppercase font-bold tracking-wide">C:N RESULTANTE</span>
                  <div className="flex justify-center items-baseline gap-1">
                    <span className="font-serif text-5xl font-black text-stone-900">{cnRatio}:1</span>
                  </div>
                  <div className="relative w-full h-3 bg-stone-100 rounded-full overflow-hidden mt-3 border border-stone-200">
                    <div className="absolute left-0 top-0 h-full w-[40%] bg-red-400/30 border-r border-stone-300/30" />
                    <div className="absolute left-[40%] top-0 h-full w-[30%] bg-emerald-500 border-r border-stone-300/30" />
                    <div className="absolute left-[70%] top-0 h-full w-[30%] bg-amber-400/30" />
                    <div className="absolute top-0 h-full w-1 bg-stone-950 shadow-md transition-all duration-300"
                      style={{ left: `${Math.min(100, Math.max(0, (cnRatio / 50) * 100))}%` }} />
                  </div>
                </div>
                <div className={`p-4 rounded-2xl border space-y-2 ${cnFeedback.color}`}>
                  <h4 className="font-serif text-xs font-bold uppercase tracking-wider">DIAGNÓSTICO: {cnFeedback.status}</h4>
                  <p className="text-xs leading-relaxed">{cnFeedback.desc}</p>
                  <p className="text-[11px] leading-relaxed pt-2 border-t border-stone-300/25"><strong>Ajuste:</strong> {cnFeedback.action}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─── 4. CASOS & NÚMEROS ─── */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-md shrink-0">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-serif text-ivory [text-shadow:0_0_20px_rgba(247,245,240,0.3)]">Casos de Éxito</h2>
            <p className="text-xs text-ivory/80">{casosExito.length} experiencias validadas en campo</p>
          </div>
        </div>
        <Carousel>
          {casosExito.map(caso => (
            <div key={caso.id} className="bg-white border border-stone-200 rounded-3xl p-5 flex flex-col justify-between shadow-xs h-full">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-3xl">{caso.icono}</span>
                  <span className="text-[9px] font-mono bg-stone-100 text-stone-600 border border-stone-200 px-1.5 py-0.5 rounded">{caso.cultivo}</span>
                </div>
                <h4 className="font-serif text-base font-bold text-stone-900 line-clamp-2">{caso.titulo}</h4>
                <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-700">
                  <MapPin className="h-3 w-3" />
                  <span>{caso.ubicacion}</span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed line-clamp-3">{caso.descripcion}</p>
              </div>
              {caso.resultados && caso.resultados.length > 0 && (
                <div className="mt-3 pt-3 border-t border-stone-100 space-y-1">
                  {caso.resultados.slice(0, 3).map((res: string, i: number) => (
                    <div key={i} className="flex items-start gap-1.5 text-[11px] text-stone-700">
                      <CheckCircle className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">{res}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </Carousel>
      </section>

      {/* ─── 5. GLOSARIO CIENTÍFICO ─── */}
      <section id="glosario-section" className="max-w-7xl mx-auto px-6 pb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold font-serif text-ivory [text-shadow:0_0_20px_rgba(247,245,240,0.3)]">Glosario Científico</h2>
            <p className="text-xs text-ivory/80">{glosario.length} términos especializados</p>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400" />
            <input type="text" value={glosarioQuery}
              onChange={(e) => setGlosarioQuery(e.target.value)}
              placeholder="Buscar término..."
              className="w-full rounded-xl bg-stone-100 border border-stone-200 text-xs pl-9 pr-4 py-2 outline-none focus:border-indigo-500 transition-all" />
          </div>
        </div>
        <Carousel cardWidth="w-[240px] sm:w-[260px]">
          {filteredGlosario.length > 0 ? (
            filteredGlosario.map((item, idx) => (
              <div key={idx} id={`glosario-${item.termino}`} className="card-warm rounded-2xl p-4 space-y-2 h-full">
                <span className="font-mono text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 font-bold px-2 py-0.5 rounded-lg inline-block">
                  {item.termino}
                </span>
                <p className="text-xs text-stone-600 leading-relaxed line-clamp-4">{item.definicion}</p>
              </div>
            ))
          ) : (
            <div className="flex items-center justify-center h-32 text-stone-400 text-xs">Sin resultados</div>
          )}
        </Carousel>
      </section>
    </div>
  );
}
