import { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import { Search, MessageCircle, Tag, ChevronDown, ChevronUp, Send, CheckCircle2, AlertCircle, User, Mail, Phone, Smartphone, Instagram } from 'lucide-react';
import { libraryService } from '../services/library.service';
import { Carousel } from './Carousel';

const TOPIC_ORDER = ['Biofertilizantes', 'Bioinsumos', 'Plagas', 'Riego', 'Intercambio de Semillas', 'Casos de Éxito'];
const TOPIC_EMOJIS: Record<string, string> = {
  Biofertilizantes: '🧪',
  Bioinsumos: '🌱',
  Plagas: '🐛',
  Riego: '💧',
  'Intercambio de Semillas': '🌾',
  'Casos de Éxito': '🌟',
};
const TOPIC_COLORS: Record<string, string> = {
  Biofertilizantes: 'from-emerald-500 to-teal-600',
  Bioinsumos: 'from-green-600 to-lime-600',
  Plagas: 'from-amber-500 to-red-500',
  Riego: 'from-blue-500 to-cyan-500',
  'Intercambio de Semillas': 'from-amber-600 to-yellow-500',
  'Casos de Éxito': 'from-rose-500 to-pink-600',
};

/**
 * El índice conserva marcas de Markdown del origen (`**texto**`, `** **`).
 * En una tarjeta no se renderiza Markdown, así que se veían asteriscos
 * literales al principio y al final de casi todas las preguntas.
 */
export function cleanQaText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function QaCard({ item, expandedId, setExpandedId }: { item: any; expandedId: string | null; setExpandedId: (id: string | null) => void }) {
  const isExpanded = expandedId === item.id;
  return (
    <div
      className="border-warm-soft rounded-xl p-4 hover-lift cursor-pointer h-full bg-white flex flex-col"
      onClick={() => setExpandedId(isExpanded ? null : item.id)}
    >
      <div className="flex items-start gap-2 mb-2">
        <MessageCircle className="w-4 h-4 text-sunset flex-shrink-0 mt-0.5" />
        <h3 className="text-sm font-bold text-earth leading-tight">{cleanQaText(item.title)}</h3>
      </div>

      <motion.div
        initial={false}
        animate={{ height: isExpanded ? 'auto' : 0, opacity: isExpanded ? 1 : 0 }}
        className="overflow-hidden"
      >
        <p className="text-xs text-gray-700 leading-relaxed mb-3 pl-6 border-l-2 border-sunset/30">{cleanQaText(item.content)}</p>
      </motion.div>

      <div className="flex items-center gap-1.5 mt-auto flex-wrap">
        {item.tags?.slice(0, 2).map((tag: string, i: number) => (
          <span key={i} className="text-[10px] px-1.5 py-0.5 rounded-md bg-sunset/10 text-sunset border border-sunset/20 flex items-center gap-0.5">
            <Tag className="w-2.5 h-2.5" /> {tag}
          </span>
        ))}
        <span className="text-[10px] text-stone-400 ml-auto">{isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}</span>
      </div>
    </div>
  );
}

const ITEMS_PER_CAROUSEL = 15;

function QuestionForm() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [contactType, setContactType] = useState('correo');
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const CONTACT_OPTIONS = [
    { value: 'correo', label: 'Correo', placeholder: 'tucorreo@ejemplo.com', icon: Mail },
    { value: 'whatsapp', label: 'WhatsApp', placeholder: '+57 300 123 4567', icon: MessageCircle },
    { value: 'telegram', label: 'Telegram', placeholder: '@tu_usuario', icon: Send },
    { value: 'tiktok', label: 'TikTok', placeholder: '@tu_usuario', icon: Smartphone },
    { value: 'instagram', label: 'Instagram', placeholder: '@tu_usuario', icon: Instagram },
  ];

  const selectedOption = CONTACT_OPTIONS.find(o => o.value === contactType) || CONTACT_OPTIONS[0];
  const ContactIcon = selectedOption.icon;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !question.trim()) {
      setStatus('error');
      setErrorMsg('Completa tu nombre, tu contacto y la pregunta.');
      return;
    }
    if (contactType === 'correo' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.trim())) {
      setStatus('error');
      setErrorMsg('Ingresa un correo electrónico válido.');
      return;
    }

    setSending(true);
    setStatus('idle');
    const result = await libraryService.submitCommunityQuestion({ name, contactType, contact, phone, question });
    setSending(false);

    if (result.ok) {
      setStatus('success');
      setName('');
      setContact('');
      setPhone('');
      setQuestion('');
    } else {
      setStatus('error');
      setErrorMsg(result.error || 'No se pudo enviar tu pregunta. Inténtalo de nuevo.');
    }
  };

  const inputClass = "w-full pl-10 pr-3 py-2.5 rounded-xl border border-sunset/20 bg-white text-sm text-earth focus:outline-none focus:ring-2 focus:ring-sunset/30 transition-all placeholder:text-stone-400";

  return (
    <div className={`card-warm rounded-2xl overflow-hidden ${open ? 'p-6' : ''}`}>
      <button
        type="button"
        onClick={() => { setOpen(!open); setStatus('idle'); }}
        className={`w-full flex items-center gap-3 text-left transition-all ${open ? 'mb-5' : 'p-4 rounded-2xl hover:bg-sunset/5'}`}
      >
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sunset to-amber-500 flex items-center justify-center text-white shadow-md shrink-0">
          <Send className="w-4 h-4" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold font-serif text-stone-900">¿Tienes una pregunta nueva?</h2>
          <p className="text-xs text-stone-500">
            {open ? 'Completa el formulario y te contactaremos con la respuesta.' : 'Escríbenos tu duda y la sumaremos a la comunidad. Toca para abrir.'}
          </p>
        </div>
        <div className={`w-8 h-8 rounded-full bg-sunset/10 flex items-center justify-center transition-transform duration-300 ${open ? 'rotate-180' : ''}`}>
          <ChevronDown className="w-4 h-4 text-sunset" />
        </div>
      </button>

      {open && (status === 'success' ? (
        <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-emerald-800">¡Pregunta recibida!</p>
            <p className="text-xs text-emerald-700 mt-0.5">Gracias por participar. Nuestro equipo revisará tu pregunta y la publicará pronto.</p>
            <button
              onClick={() => setStatus('idle')}
              className="text-xs text-emerald-700 underline mt-2 hover:text-emerald-900"
            >
              Enviar otra pregunta
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sunset/50" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
                className={inputClass}
              />
            </div>
            <div className="relative">
              <ContactIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sunset/50" />
              <select
                value={contactType}
                onChange={(e) => { setContactType(e.target.value); setContact(''); }}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-sunset/20 bg-white text-sm text-earth focus:outline-none focus:ring-2 focus:ring-sunset/30 transition-all cursor-pointer"
              >
                {CONTACT_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="relative">
              <ContactIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sunset/50" />
              <input
                type={contactType === 'correo' ? 'email' : 'text'}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder={selectedOption.placeholder}
                className={inputClass}
              />
            </div>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sunset/50" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Teléfono (opcional)"
                className={inputClass}
              />
            </div>
          </div>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Escribe tu duda agrícola o el tema que quieras ver..."
            rows={3}
            className="w-full px-3 py-2.5 rounded-xl border border-sunset/20 bg-white text-sm text-earth focus:outline-none focus:ring-2 focus:ring-sunset/30 transition-all placeholder:text-stone-400 resize-none"
          />
          {status === 'error' && (
            <p className="flex items-center gap-1.5 text-xs text-red-600 font-medium">
              <AlertCircle className="w-3.5 h-3.5" /> {errorMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sunset to-amber-500 text-white text-sm font-bold shadow-md hover:shadow-lg hover:brightness-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Enviando...' : 'Enviar pregunta'}
          </button>
        </form>
      ))}
    </div>
  );
}

export default function ComunidadSection() {
  const [qaData, setQaData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    libraryService.getCommunityQA().then(data => {
      if (data.length > 0) setQaData(data);
    }).finally(() => setLoading(false));
  }, []);

  const filteredQA = useMemo(() => {
    const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');

    const fuzzyMatch = (token: string, field: string): boolean => {
      if (!token || !field) return false;
      if (field.includes(token)) return true;
      if (token.includes(field)) return true;
      if (token.length >= 4 && field.length >= 4) {
        const minLen = Math.min(token.length, field.length);
        const maxPrefix = Math.min(minLen, Math.max(token.length, field.length) - 2);
        if (maxPrefix >= 4 && token.slice(0, maxPrefix) === field.slice(0, maxPrefix)) return true;
        const tokenBigrams = new Set<string>();
        for (let i = 0; i < token.length - 1; i++) tokenBigrams.add(token.slice(i, i + 2));
        let overlap = 0;
        for (let i = 0; i < field.length - 1; i++) {
          if (tokenBigrams.has(field.slice(i, i + 2))) overlap++;
        }
        const maxBigrams = Math.max(token.length - 1, field.length - 1);
        if (maxBigrams > 0 && overlap / maxBigrams > 0.4) return true;
      }
      return false;
    };

    if (!search.trim()) return qaData;
    const tokens = normalize(search).split(/\s+/).filter(Boolean);

    return qaData.filter((item: any) => {
      const searchable = normalize(`${item.title ?? ''} ${item.content ?? ''} ${item.tags?.join(' ') ?? ''}`);
      return tokens.every(token => fuzzyMatch(token, searchable));
    }).reduce((acc: any[], item: any) => {
      const searchable = normalize(`${item.title ?? ''} ${item.content ?? ''}`);
      const rank = tokens.reduce((score, token) => {
        if (normalize(item.title ?? '').includes(token)) return score + 3;
        if (searchable.includes(token)) return score + 1;
        return score;
      }, 0);
      acc.push({ ...item, _rank: rank });
      return acc;
    }, []).sort((a: any, b: any) => b._rank - a._rank);
  }, [qaData, search]);

  const groupedByTopic = useMemo(() => {
    const grouped: Record<string, any[]> = {};
    for (const topic of TOPIC_ORDER) {
      const items = filteredQA.filter((item: any) => item.category === topic);
      if (items.length > 0) grouped[topic] = items;
    }
    return grouped;
  }, [filteredQA]);

  const totalTopics = Object.keys(groupedByTopic).length;

  return (
    <div className="min-h-screen bg-scientific-ocra relative overflow-hidden">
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
      <div className="max-w-7xl mx-auto px-6 pt-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="relative overflow-hidden rounded-2xl shadow-[0_12px_48px_rgba(40,20,10,0.4)]">
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: "url(https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&q=100&w=2400)" }}
            />
            <div className="relative px-6 sm:px-10 py-12 sm:py-16 bg-gradient-to-r from-topo/70 via-ocra/55 to-lapis/70">
              <div className="max-w-3xl">
                <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-widest text-hueso mb-3 border border-hueso/40 px-3 py-1 rounded-full shadow-[0_0_16px_rgba(245,245,220,0.25)]">
                  Comunidad de Saberes
                </span>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight mb-3 [text-shadow:0_0_24px_rgba(245,245,220,0.35)]">
                  Preguntas Frecuentes y Ejemplos Prácticos
                </h1>
                <p className="text-hueso text-sm sm:text-base max-w-xl leading-relaxed [text-shadow:0_0_12px_rgba(245,245,220,0.2)]">
                  {loading
                    ? 'Cargando preguntas y respuestas de la comunidad…'
                    : `${qaData.length} preguntas y respuestas reales de agricultores, validadas y organizadas por TERRA.`}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="max-w-7xl mx-auto px-6 mb-6 space-y-4">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-sunset/50" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar una duda específica (ej: 'botrytis', 'riego por goteo')..."
            aria-label="Buscar una duda en la comunidad"
            className="w-full pl-12 pr-4 py-3 card-warm focus:outline-none focus:ring-2 focus:ring-sunset/30 transition-all"
          />
        </div>
        <QuestionForm />
      </div>

      <div className="max-w-7xl mx-auto px-6 pb-8">
        {loading ? (
          <div className="space-y-12">
            {[1,2,3].map(sk => (
              <div key={sk} className="animate-pulse space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-stone-200" />
                  <div>
                    <div className="h-5 w-40 bg-stone-200 rounded" />
                    <div className="h-3 w-24 bg-stone-100 rounded mt-1" />
                  </div>
                </div>
                <div className="flex gap-3 overflow-hidden">
                  {[1,2,3,4,5].map(i => (
                    <div key={i} className="w-[260px] h-36 rounded-xl bg-stone-100 shrink-0" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : selectedCategory ? (
          /* Single category view — grid layout */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredQA.map((item: any, index: number) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.03 }}
              >
                <QaCard item={item} expandedId={expandedId} setExpandedId={setExpandedId} />
              </motion.div>
            ))}
          </div>
        ) : (
          /* All topics view — carousel per topic (limited items) */
          TOPIC_ORDER.map(topic => {
            const items = groupedByTopic[topic];
            if (!items || items.length === 0) return null;
            const limited = items.slice(0, ITEMS_PER_CAROUSEL);
            const hasMore = items.length > ITEMS_PER_CAROUSEL;
            return (
              <section key={topic} className="mb-8">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${TOPIC_COLORS[topic]} flex items-center justify-center text-white text-lg shadow-md shrink-0`}>
                    {TOPIC_EMOJIS[topic] || '📚'}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-xl font-bold font-serif text-hueso [text-shadow:0_0_20px_rgba(245,245,220,0.3)]">{topic}</h2>
                    <p className="text-xs text-hueso/80">{items.length} preguntas y respuestas</p>
                  </div>
                </div>
                <Carousel onViewAll={hasMore ? () => setSelectedCategory(topic) : undefined}>
                  {limited.map((item: any) => (
                    <QaCard key={item.id} item={item} expandedId={expandedId} setExpandedId={setExpandedId} />
                  ))}
                </Carousel>
              </section>
            );
          })
        )}

        {!loading && filteredQA.length === 0 && (
          <div className="text-center py-16 text-gray-500">
            No se encontraron preguntas con esos criterios.
          </div>
        )}
      </div>
    </div>
  );
}
