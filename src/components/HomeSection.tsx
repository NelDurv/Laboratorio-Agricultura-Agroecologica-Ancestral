import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { libraryService } from '../services/library.service';
import { motion } from 'motion/react';
import { Carousel } from './Carousel';

function PilarCard({ pilar, index }: { pilar: any; index: number }) {
  return (
    <div className="card-warm rounded-2xl p-5 hover-lift cursor-pointer h-full">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-sunset/20 to-gold/20 rounded-xl flex items-center justify-center shadow-3d-sm">
          <span className="text-xl font-bold text-gradient">{index + 1}</span>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-bold text-sunset mb-1">{pilar.titulo || pilar.title}</h3>
          <p className="text-xs text-gray-700 leading-relaxed line-clamp-3">{pilar.descripcion || pilar.description}</p>
        </div>
      </div>
    </div>
  );
}

function RecetaCard({ receta }: { receta: any }) {
  return (
    <div className="border-warm-soft rounded-xl p-4 hover-lift cursor-pointer h-full bg-white">
      <h4 className="font-bold text-forest text-sm mb-2">{receta.titulo || receta.title}</h4>
      <p className="text-xs text-gray-600 line-clamp-3">{receta.descripcion || receta.description}</p>
    </div>
  );
}

function CasoCard({ caso }: { caso: any }) {
  return (
    <div className="border-warm-soft rounded-xl p-4 hover-lift cursor-pointer h-full bg-white">
      <h4 className="font-bold text-earth text-sm mb-2">{caso.titulo || caso.title}</h4>
      <p className="text-xs text-gray-600 line-clamp-3">{caso.descripcion || caso.description}</p>
    </div>
  );
}

function StatCard({ stat }: { stat: any }) {
  return (
    <div className="card-warm rounded-2xl p-5 text-center hover-lift h-full">
      <div className="text-3xl font-bold text-gradient mb-1">{stat.valor || stat.value}</div>
      <div className="text-xs text-gray-700 font-medium">{stat.descripcion || stat.description}</div>
    </div>
  );
}

function MitoCard({ mito }: { mito: any }) {
  return (
    <div className="border-gradient rounded-2xl p-5 hover-lift h-full">
      <h3 className="text-sm font-bold text-earth mb-2">{mito.mito || mito.myth}</h3>
      <p className="text-xs text-gray-700 leading-relaxed line-clamp-4">{mito.realidad || mito.reality}</p>
    </div>
  );
}

function GlosarioCard({ termino }: { termino: any }) {
  return (
    <div className="border-warm-soft rounded-xl p-4 hover-lift cursor-pointer h-full bg-white">
      <span className="font-bold text-forest text-sm">{termino.termino || termino.term}</span>
      <p className="text-xs text-gray-600 mt-1 line-clamp-3">{termino.definicion || termino.definition}</p>
    </div>
  );
}

function BibliotecaCard({ doc }: { doc: any }) {
  return (
    <div className="border-warm-soft rounded-xl p-4 hover-lift cursor-pointer h-full bg-white">
      <h4 className="font-bold text-forest text-sm mb-1">{doc.titulo || doc.title}</h4>
      <p className="text-xs text-gray-600">{doc.autor || doc.author}</p>
    </div>
  );
}

export function HomeSection() {
  const navigate = useNavigate();
  const [pilares, setPilares] = useState<any[]>([]);
  const [mitos, setMitos] = useState<any[]>([]);
  const [numerosClave, setNumerosClave] = useState<any[]>([]);
  const [recetas, setRecetas] = useState<any[]>([]);
  const [casosExito, setCasosExito] = useState<any[]>([]);
  const [glosarioHome, setGlosarioHome] = useState<any[]>([]);
  const [bibliotecaHome, setBibliotecaHome] = useState<any[]>([]);

  useEffect(() => {
    libraryService.getHomeData().then(data => {
      if (data.pilares.length > 0) setPilares(data.pilares);
      if (data.mitos.length > 0) setMitos(data.mitos);
      if (data.numerosClave.length > 0) setNumerosClave(data.numerosClave);
    });

    Promise.all([
      libraryService.getRecetasHome(),
      libraryService.getCasosExito(),
      libraryService.getGlosarioHome(),
      libraryService.getBibliotecaHome()
    ]).then(([recetasData, casosData, glosarioData, bibliotecaData]) => {
      if (recetasData.length > 0) setRecetas(recetasData);
      if (casosData.length > 0) setCasosExito(casosData);
      if (glosarioData.length > 0) setGlosarioHome(glosarioData);
      if (bibliotecaData.length > 0) setBibliotecaHome(bibliotecaData);
    });
  }, []);

  return (
    <div className="min-h-screen bg-scientific relative overflow-hidden">
      {/* Capas de luces y brillos cristalinos */}
      <div className="sci-grid" aria-hidden="true" />
      <div className="sci-orbs" aria-hidden="true">
        <div className="sci-orb sci-orb--1" />
        <div className="sci-orb sci-orb--2" />
        <div className="sci-orb sci-orb--3" />
        <div className="sci-orb sci-orb--4" />
        <div className="sci-sparkle" style={{ left: '8%', top: '18%' }} />
        <div className="sci-sparkle" style={{ left: '22%', top: '42%', animationDelay: '-1.2s' }} />
        <div className="sci-sparkle" style={{ left: '38%', top: '12%', animationDelay: '-2.4s' }} />
        <div className="sci-sparkle" style={{ left: '55%', top: '34%', animationDelay: '-0.6s' }} />
        <div className="sci-sparkle" style={{ left: '72%', top: '16%', animationDelay: '-1.8s' }} />
        <div className="sci-sparkle" style={{ left: '88%', top: '38%', animationDelay: '-3s' }} />
        <div className="sci-sparkle" style={{ left: '14%', top: '68%', animationDelay: '-2.1s' }} />
        <div className="sci-sparkle" style={{ left: '64%', top: '78%', animationDelay: '-1.5s' }} />
        <div className="sci-sparkle" style={{ left: '42%', top: '88%', animationDelay: '-0.9s' }} />
      </div>
      {/* Hero Section */}
      <section className="px-4 sm:px-6 lg:px-8 pt-6">
        <div className="relative overflow-hidden rounded-2xl mb-6 shadow-[0_12px_48px_rgba(20,26,38,0.5)]">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url(https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&q=100&w=2400)" }}
          />
          <div className="relative px-6 sm:px-10 py-12 sm:py-16 bg-gradient-to-r from-steel-deep/70 via-steel/55 to-steel-light/45">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
              <div className="max-w-3xl">
                <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-widest text-gold mb-3 border border-gold/40 px-3 py-1 rounded-full shadow-[0_0_16px_rgba(233,180,76,0.25)]">
                  Sabiduría y Ciencia de la Tierra
                </span>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight mb-3 [text-shadow:0_0_24px_rgba(216,225,236,0.35)]">
                  Laboratorio Respaldo Terra
                </h1>
                <p className="text-steel-crystal text-sm sm:text-base max-w-xl leading-relaxed">
                  Sabiduría milenaria para el cultivo del presente: saberes tradicionales, microbiología de suelos y bioinsumos validados por la ciencia agroecológica.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 mt-6">
                  <button onClick={() => navigate('/campus')} className="px-6 py-3 gradient-sunset text-white rounded-xl shadow-3d-md hover-lift font-semibold text-sm">
                    Explorar Campus
                  </button>
                  <button onClick={() => navigate('/biblioteca')} className="px-6 py-3 rounded-xl font-semibold text-sm text-steel-ice border border-white/25 bg-white/10 hover:bg-white/20 hover:text-white backdrop-blur-sm transition-all shadow-[0_0_16px_rgba(216,225,236,0.15)]">
                    Ir a Biblioteca
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Pilares */}
      <section className="px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <h2 className="text-2xl font-bold text-center mb-6"><span className="text-gold">Pilares Fundamentales</span></h2>
          <Carousel>
            {(pilares || []).map((pilar, i) => (
              <PilarCard key={i} pilar={pilar} index={i} />
            ))}
          </Carousel>
        </motion.div>
      </section>

      {/* Recetas */}
      <section className="px-4 sm:px-6 lg:px-8 mt-6">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <Carousel title="Recetas de Bioinsumos" titleClassName="text-white" descriptionClassName="text-steel-mist" onViewAll={() => navigate('/recursos')}>
            {(recetas || []).map((receta, i) => (
              <RecetaCard key={i} receta={receta} />
            ))}
          </Carousel>
        </motion.div>
      </section>

      {/* Casos de Éxito */}
      <section className="px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <Carousel title="Casos de Éxito" titleClassName="text-white" descriptionClassName="text-steel-mist" onViewAll={() => navigate('/comunidad')}>
            {(casosExito || []).map((caso, i) => (
              <CasoCard key={i} caso={caso} />
            ))}
          </Carousel>
        </motion.div>
      </section>

      {/* Stats */}
      <section className="px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <h2 className="text-2xl font-bold text-center mb-6"><span className="text-gold">Números que Inspiran</span></h2>
          <Carousel cardWidth="w-[180px] sm:w-[200px]">
            {(numerosClave || []).map((num, i) => (
              <StatCard key={i} stat={num} />
            ))}
          </Carousel>
        </motion.div>
      </section>

      {/* Mitos */}
      <section className="px-4 sm:px-6 lg:px-8 mt-6">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <h2 className="text-2xl font-bold text-center mb-6"><span className="text-gold">Desmitificando la Agricultura</span></h2>
          <Carousel>
            {(mitos || []).map((mito, i) => (
              <MitoCard key={i} mito={mito} />
            ))}
          </Carousel>
        </motion.div>
      </section>

      {/* Glosario */}
      <section className="px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <Carousel title="Glosario Rápido" titleClassName="text-white" descriptionClassName="text-steel-mist" onViewAll={() => navigate('/recursos')}>
            {(glosarioHome || []).slice(0, 10).map((termino, i) => (
              <GlosarioCard key={i} termino={termino} />
            ))}
          </Carousel>
        </motion.div>
      </section>

      {/* Biblioteca */}
      <section className="px-4 sm:px-6 lg:px-8 pb-8">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <Carousel title="Biblioteca Destacada" titleClassName="text-white" descriptionClassName="text-steel-mist" onViewAll={() => navigate('/biblioteca')}>
            {(bibliotecaHome || []).map((doc, i) => (
              <BibliotecaCard key={i} doc={doc} />
            ))}
          </Carousel>
        </motion.div>
      </section>
    </div>
  );
}
