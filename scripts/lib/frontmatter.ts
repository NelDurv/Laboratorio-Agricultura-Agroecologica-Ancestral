/**
 * Lector del subconjunto de YAML que usa `library/content`.
 *
 * El proyecto no tiene un parser YAML completo y no hace falta: el frontmatter
 * es plano (clave: valor), con arrays en bloque (`  - "x"`) o en una sola línea
 * (`clave: [{...}]`). Este lector evita que cada script improvise su propia
 * versión y deja `index.json` reproducible desde los `.md`.
 */

export interface FrontmatterResult {
  data: Record<string, unknown>;
  body: string;
  frontmatter: string;
  hasFrontmatter: boolean;
}

function parseScalar(value: string): unknown {
  const v = value.trim();
  if (v === '') return '';

  // JSON inline: arrays de recetas, pilares, etc.
  if (v.startsWith('[') || v.startsWith('{')) {
    try {
      return JSON.parse(v);
    } catch {
      return v;
    }
  }

  if (v.startsWith('"')) {
    try {
      return JSON.parse(v);
    } catch {
      return v.replace(/^"|"$/g, '');
    }
  }

  if (v.startsWith("'") && v.endsWith("'")) {
    return v.slice(1, -1).replace(/''/g, "'");
  }

  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null') return null;

  return v;
}

export function parseFrontmatter(raw: string): FrontmatterResult {
  const text = raw.replace(/^\uFEFF/, '');
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);

  if (!match) {
    return { data: {}, body: text, frontmatter: '', hasFrontmatter: false };
  }

  const data: Record<string, unknown> = {};
  let key: string | null = null;
  let blockArray: unknown[] | null = null;

  const commitArray = () => {
    if (key && blockArray) data[key] = blockArray;
    blockArray = null;
  };

  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, '');
    if (!line.trim()) continue;

    // Elemento de un array en bloque.
    if (/^\s*-\s+/.test(line)) {
      if (key && blockArray) {
        blockArray.push(parseScalar(line.replace(/^\s*-\s+/, '')));
      }
      continue;
    }

    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;

    commitArray();
    key = kv[1];
    const value = kv[2].trim();

    if (value === '') {
      blockArray = [];
      data[key] = blockArray;
    } else {
      data[key] = parseScalar(value);
    }
  }

  commitArray();

  return {
    data,
    body: text.slice(match[0].length),
    frontmatter: match[1],
    hasFrontmatter: true,
  };
}
