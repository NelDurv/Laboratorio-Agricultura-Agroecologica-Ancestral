export type KnowledgeType =
  | 'course' | 'article' | 'manual' | 'protocol' | 'guide' | 'infographic'
  | 'audio' | 'video' | 'recipe' | 'glossary' | 'tool' | 'news' | 'research' | 'statistic';

export type DifficultyLevel = 'Bajo' | 'Medio' | 'Alto';
export type CourseLevel = 'Principiante' | 'Intermedio' | 'Avanzado';

export interface KnowledgeNode {
  id: string;
  type: KnowledgeType;
  title: string;
  description: string;
  fullText: string;
  tags: string[];
  keywords: string[];
  relatedTo: string[];
  taxons: string[];
  difficulty?: DifficultyLevel | CourseLevel;
}

export type KnowledgeRelation =
  | 'prerequisite'
  | 'related'
  | 'recommended'
  | 'contained-in'
  /** Coincidencia temática por etiqueta compartida (inferida, no curada). */
  | 'shared-tag';

export interface KnowledgeRelationship {
  sourceId: string;
  targetId: string;
  relation: KnowledgeRelation;
  /**
   * Fuerza de la relación en [0, 1]. Las relaciones curadas valen 1; las
   * inferidas usan el Jaccard de etiquetas de ambos nodos (F4).
   */
  strength: number;
}

export interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeRelationship[];
}
