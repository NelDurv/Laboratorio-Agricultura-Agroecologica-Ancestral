// src/services/library.service.ts
// Adaptador para migrar componentes legacy de src/data/ a library/
// Patrón Strangler Fig: construimos el puente sin demoler lo viejo.

const API_BASE = '/api/knowledge';

export interface LegacyCourse {
  id: string;
  title: string;
  description: string;
  level?: string;
  modules?: any[];
  category?: string;
  duration?: string;
  rating?: number;
  author?: string;
  image?: string;
  isPremium?: boolean;
}

export interface LegacyDocument {
  id: string;
  title: string;
  category: string;
  type?: string;
  fullText?: string;
}

class LibraryService {
  private metadata: any[] = [];
  private initialized = false;

  private static readonly CACHE_TTL_MS = 60_000;
  private static readonly NEGATIVE_TTL_MS = 15_000;

  private positiveCache = new Map<string, { data: unknown; expires: number }>();
  private negativeCache = new Map<string, { error: unknown; expires: number }>();
  private inflight = new Map<string, Promise<unknown>>();

  /**
   * Fetch con caché positiva, caché negativa y deduplicación de peticiones en vuelo.
   * Un fallo no se reintenta hasta pasado `NEGATIVE_TTL_MS`, para no martillear
   * la API cuando está caída (N-26).
   */
  private async fetchJson(url: string): Promise<any> {
    const now = Date.now();

    const positive = this.positiveCache.get(url);
    if (positive && positive.expires > now) return positive.data;

    const negative = this.negativeCache.get(url);
    if (negative && negative.expires > now) throw negative.error;

    const pending = this.inflight.get(url);
    if (pending) return pending;

    const promise = (async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        this.positiveCache.set(url, { data, expires: Date.now() + LibraryService.CACHE_TTL_MS });
        this.negativeCache.delete(url);
        return data;
      } catch (error) {
        this.negativeCache.set(url, { error, expires: Date.now() + LibraryService.NEGATIVE_TTL_MS });
        throw error;
      } finally {
        this.inflight.delete(url);
      }
    })();

    this.inflight.set(url, promise);
    return promise;
  }

  /** Invalida cachés (tests o tras una escritura que cambie el índice). */
  clearCache(): void {
    this.positiveCache.clear();
    this.negativeCache.clear();
    this.inflight.clear();
  }

  private async init() {
    if (this.initialized) return;
    try {
      const data = await this.fetchJson(`${API_BASE}/list`);
      // Aplanar metadata: API devuelve campos planos { id, type, title, category, ... }
      // o legacy con wrapper { id, type, title, summary, metadata: {...} }
      this.metadata = (data.items || []).map((item: any) => {
        const meta = item.metadata && typeof item.metadata === 'object'
          ? { ...item.metadata, id: item.id, title: item.title, summary: item.summary || '' }
          : { ...item };
        // Normalizar campos que vienen como array del frontmatter YAML
        if (Array.isArray(meta.category)) meta.category = meta.category[0];
        return meta;
      });
      this.initialized = true;
    } catch (error) {
      console.error('[libraryService] Error cargando metadatos:', error);
    }
  }

  async getCourses(): Promise<LegacyCourse[]> {
    await this.init();
    return this.metadata
      .filter((item: any) => item.type === 'course' || item.type === 'course-advanced')
      .map((item: any) => ({
        id: item.id,
        title: item.title,
        description: item.objective || item.summary || '',
        level: item.level,
      }));
  }

  /**
   * Catálogo docente completo (cursos base + avanzados) **con módulos**.
   *
   * `getCourses()` se queda con los metadatos del índice, que son suficientes
   * para las tarjetas del Campus pero no para el aula: no traen `modules`.
   * Un fallo del endpoint no debe romper la Academia, así que se cae a los
   * metadatos y la UI decide qué puede abrir.
   */
  async getAcademiaCourses(): Promise<LegacyCourse[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/courses`);
      const items = Array.isArray(data?.items) ? data.items : [];
      if (items.length > 0) return items as LegacyCourse[];
    } catch (error) {
      console.error('[libraryService] Error cargando catálogo de Academia:', error);
    }
    return this.getCourses();
  }

  async getDocuments(): Promise<LegacyDocument[]> {
    await this.init();
    return this.metadata
      .filter((item: any) =>
        item.type === 'document' ||
        item.type === 'article' ||
        item.type === 'audio' ||
        item.type === 'video')
      .map((item: any) => ({
        id: item.id,
        title: item.title,
        category: Array.isArray(item.category)
          ? item.category[0]
          : item.category || item.type,
        type: item.type,
      }));
  }

  async getCourses32(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list?type=course-advanced`);
      return data.items || [];
    } catch (error) {
      console.error('Error fetching courses32 from Knowledge API:', error);
      return [];
    }
  }

  async getAll(): Promise<any[]> {
    await this.init();
    return this.metadata;
  }

  async getDocument(id: string): Promise<any | null> {
    try {
      const data = await this.fetchJson(`${API_BASE}/document/${encodeURIComponent(id)}`);
      return data || null;
    } catch (error) {
      console.error(`[libraryService] Error fetching document ${id}:`, error);
      return null;
    }
  }

  async getGlossary(): Promise<any[]> {
    await this.init();
    return this.metadata
      .filter((item: any) => item.type === 'glossary')
      .map((item: any) => ({
        id: item.id,
        termino: item.title,
        definicion: item.summary || `Ver: ${item.path}`,
      }));
  }

  private async fetchDataset(id: string, field: string): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list`);
      const item = data.items.find((i: any) => i.id === id);
      if (!item) return [];
      const val = item[field];
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') { try { return JSON.parse(val); } catch { return []; } }
      return [];
    } catch (error) {
      console.error(`[libraryService] Error fetching ${id}/${field}:`, error);
      return [];
    }
  }

  async getRecetasHome(): Promise<any[]> {
    return this.fetchDataset('home-recetas', 'recetas');
  }

  async getCasosExito(): Promise<any[]> {
    return this.fetchDataset('casos-exito', 'casos_exito');
  }

  async getGlosarioHome(): Promise<any[]> {
    return this.fetchDataset('home-glosario', 'glosario');
  }

  async getBibliotecaHome(): Promise<any[]> {
    return this.fetchDataset('home-biblioteca', 'biblioteca');
  }

  async getMitosAll(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list?type=manual`);
      const item = data.items.find((i: any) => i.id === 'inicio');
      if (!item) return [];
      const val = item.mitos ?? item.mitos_json;
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') { try { return JSON.parse(val); } catch { return []; } }
      return [];
    } catch (error) {
      console.error('[libraryService] Error fetching mitos:', error);
      return [];
    }
  }

  async getNumerosClaveAll(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list?type=manual`);
      const item = data.items.find((i: any) => i.id === 'inicio');
      if (!item) return [];
      const val = item.numeros_clave ?? item.numeros_clave_json;
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') { try { return JSON.parse(val); } catch { return []; } }
      return [];
    } catch (error) {
      console.error('[libraryService] Error fetching numeros_clave:', error);
      return [];
    }
  }

  async getCommunityPosts(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/community-qa`);
      return data.items || [];
    } catch { return []; }
  }

  async getCommunityQA(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/community-qa`);
      return data.items || [];
    } catch {
      console.error('[libraryService] Error cargando comunidad QA');
      return [];
    }
  }

  async submitCommunityQuestion(payload: { name: string; contactType: string; contact: string; phone?: string; question: string }): Promise<{ ok: boolean; id?: string; message?: string; error?: string }> {
    try {
      const response = await fetch(`${API_BASE}/community-question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        return { ok: false, error: data.error || `HTTP ${response.status}` };
      }
      return { ok: true, id: data.id, message: data.message };
    } catch (error) {
      console.error('[libraryService] Error enviando pregunta:', error);
      return { ok: false, error: 'No se pudo conectar con el servidor. Inténtalo de nuevo.' };
    }
  }

  async getInstituciones(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list?type=home-dataset`);
      const item = data.items.find((i: any) => i.path?.includes('instituciones-estudiantes.md'));
      return item?.instituciones_estudiantes || [];
    } catch { return []; }
  }

  async getSubtemas(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list?type=home-dataset`);
      const item = data.items.find((i: any) => i.path?.includes('subtemas-biblioteca.md'));
      return item?.subtemas || [];
    } catch { return []; }
  }

  async getGlosarioCompleto(): Promise<any[]> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list?type=glossary`);
      const item = data.items.find((i: any) => i.id === 'glosario-completo');
      return item?.glosario || [];
    } catch { return []; }
  }

  // Adaptador para HOME (PILARES, MITOS, NUMEROS_CLAVE)
  async getHomeData(): Promise<{
    pilares: any[];
    mitos: any[];
    numerosClave: any[];
  }> {
    try {
      const data = await this.fetchJson(`${API_BASE}/list?type=manual`);

      // Buscar el item de contenido-inicio por id
      const homeItem = data.items.find((item: any) =>
        item.id === 'inicio' || item.metadata?.id === 'inicio'
      );

      if (!homeItem) {
        console.warn('No se encontró contenido-inicio.md en el índice');
        return { pilares: [], mitos: [], numerosClave: [] };
      }

      // Los datasets están dentro de metadata (API raw) o al mismo nivel (tras flatten)
      // Almacenados como JSON string en campos _json para evitar problemas de parseo YAML
      const src = homeItem.metadata || homeItem;

      function safeParse(val: any): any[] {
        if (Array.isArray(val)) return val;
        if (typeof val === 'string') { try { return JSON.parse(val); } catch { return []; } }
        return [];
      }

      const pilares = safeParse(src.pilares ?? src.pilares_json);
      const mitos = safeParse(src.mitos ?? src.mitos_json);
      const numerosClave = safeParse(src.numeros_clave ?? src.numeros_clave_json);

      if (pilares.length === 0 || mitos.length === 0 || numerosClave.length === 0) {
        console.warn('Quality gate Home: metadata incompleta, usando fallback legacy');
        return { pilares: [], mitos: [], numerosClave: [] };
      }

      return { pilares, mitos, numerosClave };
    } catch (error) {
      console.error('Error fetching home data from Knowledge API:', error);
      return { pilares: [], mitos: [], numerosClave: [] };
    }
  }
}

export const libraryService = new LibraryService();
export { LibraryService };
