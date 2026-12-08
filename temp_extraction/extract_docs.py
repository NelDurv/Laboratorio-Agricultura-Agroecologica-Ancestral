#!/usr/bin/env python3
"""
Extract and format content from CONOCIMIENTO_COMPLETO.md into two separate documents:

DOCUMENTO A: Mapa de Conocimiento Agroecológico Ancestral (para agricultores, educadores)
DOCUMENTO B: Documentación Técnica del Sistema de Conocimiento (para desarrolladores)
"""

import re

def extract_agricultural_content():
    """Extract content for Document A (farmer-friendly)"""
    print("=== EXTRACTING AGRICULTURAL CONTENT ===")
    
    with open('CONOCIMIENTO_COMPLETO.md', 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Define agricultural sections to extract
    agricultural_sections = [
        '🏛️ PILARES FUNDAMENTALES (5)',
        '❌ MITOS DESMENTIDOS (9)',
        '🏆 CASOS DE ÉXITO (4)',
        '🔢 NÚMEROS CLAVE (8)',
        '🛒 CARRITO DE COMPRAS',  # Not an agricultural section, probably skip
        '🔬 GLOSARIO ENRIQUECIDO (1,512 términos)',
        '🌱 COMUNIDAD Q&A (2,934 pares)',
        '📚 CURSOS (10 base + 32 avanzados)',
        '📖 BIBLIOTECA (9 documentos completos)',
        '🧪 RECETAS DE BIOINSUMOS (3)'
    ]
    
    # Pattern to find sections
    section_pattern = r'## ([🏛️❌🏆🔢🔬🌱📚📖🧪🛒]{2,3}\s*[^\n]+)'
    
    # We'll manually define the sections we want to extract
    agricultural_content = {}
    
    # Extract specific sections by line numbers from the file
    lines = content.split('\n')
    
    start_indices = {
        '🏛️ PILARES FUNDAMENTALES (5)': 241,
        '❌ MITOS DESMENTIDOS (9)': 251,
        '🏆 CASOS DE ÉXITO (4)': 267,
        '🔢 NÚMEROS CLAVE (8)': 278,
        '🔬 GLOSARIO ENRIQUECIDO (1,512 términos)': 27,
        '🌱 COMUNIDAD Q&A (2,934 pares)': 70,
        '📚 CURSOS (10 base + 32 avanzados)': 152,
        '📖 BIBLIOTECA (9 documentos completos)': 211,
        '🧪 RECETAS DE BIOINSUMOS (3)': 229
    }
    
    for section_name, start_line in start_indices.items():
        if start_line - 1 < len(lines):
            # Start from this line
            section_lines = []
            i = start_line - 1
            
            # Add the header line
            header_line = lines[i - 1] if i > 0 else ''
            section_lines.append(header_line)
            
            # Add content until next section or end of file
            i += 1
            while i < len(lines) and not lines[i].startswith('## 🏛️ ') and not lines[i].startswith('## ❌ ') and not lines[i].startswith('## 🏆 ') and not lines[i].startswith('## 🔢 ') and not lines[i].startswith('## 🔬 ') and not lines[i].startswith('## 🌱 ') and not lines[i].startswith('## 📚 ') and not lines[i].startswith('## 📖 ') and not lines[i].startswith('## 🧪 ') and not lines[i].startswith('## 🔍 ') and not lines[i].startswith('## 🧠 ') and not lines[i].startswith('## 📁 ') and not lines[i].startswith('## 🎯 ') and not lines[i].startswith('## 📊 ') and not lines[i].startswith('## 🔮 '):
                section_lines.append(lines[i])
                i += 1
            
            agricultural_content[section_name] = '\n'.join(section_lines)
    
    return agricultural_content

def extract_technical_content():
    """Extract content for Document B (developer documentation)"""
    print("=== EXTRACTING TECHNICAL CONTENT ===")
    
    with open('CONOCIMIENTO_COMPLETO.md', 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Technical sections to extract
    technical_sections = [
        '## 🔍 PIPELINE RAG — DETALLES TÉCNICOS',
        '## 🧠 TAZ — MEMORIA EXPERIENCIAL',
        '## 📁 ESTRUCTURA COMPLETA DE ARCHIVOS',
        '## 🎯 QUERIES REPRESENTATIVAS PARA TESTING',
        '## 📈 MÉTRICAS DE CALIDAD ACTUALES',
        '## 🔮 PRÓXIMOS PASOS PRIORIZADOS'
    ]
    
    technical_content = {}
    
    for section in technical_sections:
        if section in content:
            start_idx = content.find(section)
            end_idx = content.find('\n---\n', start_idx)
            if end_idx == -1:
                end_idx = content.find('\n\n##', start_idx + 1)
            
            if end_idx != -1:
                technical_content[section] = content[start_idx:end_idx]
    
    return technical_content

def format_agricultural_document(agricultural_content):
    """Format the agricultural content for Document A"""
    print("=== FORMATTING AGRICULTURAL DOCUMENT ===")
    
    document = """# 🌱 Mapa de Conocimiento Agroecológico Ancestral

> Un mapa completo y navegable de todo el conocimiento agroecológico del proyecto. Generado: 2026-07-21

## Descripción General

Este mapa te guía a través del conocimiento agroecológico del proyecto, donde encontrarás más de 4,000 conceptos conectados, 2,934 preguntas reales respondidas, y 42 cursos para aprender a tu ritmo.

## Fundamentos

### 🏛️ Los 5 Pilares Fundamentales
{ pilares_fundamentales }

### ❌ 9 Mitos Desmentidos
{ mitos_desmentidos }

### 🏆 4 Casos de Éxito en América Latina
{ casos_exito }

### 🔢 8 Números Clave del Impacto
{ numeros_clave }

## Recursos de Conocimiento

### 📚 Glosario Técnico (1,512 términos)
{ glosario_enriquecido }

### 💬 Comunidad Q&A (2,934 preguntas respondidas)
{ comunidad_qa }

### 🎓 Cursos (42 cursos completos)
{ cursos }

### 📖 Biblioteca (9 documentos completos)
{ biblioteca }

### 🧪 Recetas de Bioinsumos (3)
{ recetas_bioinsumos }

## Conectando el Conocimiento

Más de 17,000 relaciones semánticas conectan todos los conceptos. El grafo te muestra cómo las ideas se relacionan entre sí.

## Cómo Navegar Este Mapa

Este documento es la puerta de entrada al proyecto. Cada sección te llevará a contenido más detallado según tus necesidades:

- **Si eres agricultor**: Comienza con los Pilares, Misterios y Casos de Éxito
- **Si eres educador**: Utiliza los Cursos y la Biblioteca
- **Si eres investigador**: Explora las relaciones del grafo
"""
    
    return document

def format_technical_document(technical_content):
    """Format the technical content for Document B"""
    print("=== FORMATTING TECHNICAL DOCUMENT ===")
    
    document = """# ⚙️ Documentación Técnica del Sistema de Conocimiento

> Documentación técnica completa del pipeline RAG y la arquitectura del sistema de conocimiento. Generada: 2026-07-21

## Resumen Técnico

Este documento describe la arquitectura del sistema RAG que impulsa el conocimiento agroecológico, incluyendo detalles de implementación, métricas de rendimiento y especificaciones para desarrolladores.

## Pipeline RAG

### 1. Pipeline RAG

**Descripción General:**
El Pipeline RAG consiste en los siguientes componentes principales:
- **Chunking:** División del texto en chunks de 600 caracteres máximo
- **Embeddings:** Vectorización usando Xenova/all-MiniLM-L6-v2 (384 dimensiones)
- **Vector Store:** Almacenamiento y búsqueda en ChromaDB
- **SFC Compression:** Compresión semántica para reducir tokens
- **Answer Generation:** Generación de respuestas usando Gemini + TERRA prompt

**Especificaciones Técnicas:**
- **Modelo:** Xenova/all-MiniLM-L6-v2 (384 dimensiones)
- **Normalización:** L2 + mean pooling
- **Ejecución:** Local (WASM, sin API externa)
- **Backend:** JSON plano (`rag_data/vectors.json`)
- **Búsqueda:** Coseno lineal O(n) - 5,708 vectores
- **Threshold:** 0.5
- **Boosting:** +30% tag match, +20% category match
- **Prompt:** TERRA system prompt con routing conceptual/práctico
- **Rate Limit:** 20 req/min

### 2. TAZ — Sistema de Memoria Experiencial

**Descripción General:**
TAZ es un sistema de memoria experiencial que acumula conocimiento y experiencia del proyecto.

**Componentes:**
- `TAZ/TAZ.md`: Manifiesto principal del proyecto
- `TAZ/patrones.md`: 5 patrones reutilizables con scores
- `TAZ/bugs.md`: 11 bugs históricos con causas raíz y fixes
- `TAZ/arquitectura.md`: Modelos de diseño probados
- `TAZ/lecciones.md`: 7 lecciones + 6 deudas técnicas
- `TAZ/taz_config.json`: Configuración de sesión
- `TAZ/proyectos/agricultura-antigua/`: Contexto específico

### 3. Estructura de Archivos

**Estructura Completa:**
```
AGRICULTURA ANTIGUA/
├── library/
│   ├── metadata/
│   │   ├── index.json                    # Índice maestro (72 items)
│   │   ├── glosario-enriquecido-completo.json  # 1,512 términos
│   │   ├── comunidad-qa.json             # 2,934 Q&A
│   │   └── knowledge-nodes.json          # 4,446 nodos + 17,235 rels
│   └── content/
│       ├── articles/                     # 9 .md documentos
│       ├── courses/                      # 10 cursos base
│       ├── courses-advanced/             # 32 cursos avanzados
│       └── recipes/                      # 3 recetas bioinsumos
├── server/
│   └── rag/
│       ├── chunker.ts           # Chunking + embeddingText optimizado
│       ├── embeddings.ts        # Xenova/all-MiniLM-L6-v2 local
│       ├── chroma.ts            # Vector store JSON + búsqueda coseno
│       ├── answer.ts            # TERRA prompt + Gemini
│       ├── sfc.ts               # Compresión semántica
│       └── indexer.ts           # Orquestador reindex
├── scripts/
│   ├── unify-knowledge-nodes.ts     # Glosario + Comunidad → knowledge-nodes
│   ├── generate-relations.ts        # 17,235 relaciones semánticas
│   └── parse-qa-markdown.ts         # Parser Q&A desde .md
├── rag_data/
│   ├── vectors.json            # 5,708 chunks indexados
│   └── golden-dataset.json     # 20 queries evaluación
└── TAZ/                           # Memoria experiencial
```

### 4. Queries Representativas

**Para Testing (20 queries total)

#### Conceptuales (Prioritarios: Glosario)
- "¿Qué son los inoculantes microbianos?"
- "Define compostaje" 
- "Explica qué es el humus"
- "Qué es Trichoderma"
- "Significado de micorrizas"
- "Define fijación biológica de nitrógeno"
- "Qué son las micorrizas arbusculares"
- "Explica el ciclo del carbono en el suelo"

#### Prácticas (Prioritarios: Comunidad)
- "Cómo controlar botrytis en tomate"
- "Cómo hacer humus de lombriz"
- "Qué hacer si tengo plagas en el cultivo"
- "Tengo problemas con compactación del suelo"
- "Cómo aplicar cal agrícola"
- "Riego por goteo para hortalizas"
- "Asociación de cultivos lechuga con ajo"
- "Cómo prevenir la compactación del suelo"
- "Beneficios del abono verde mostaza"
- "Cómo mejorar germinación de semillas"

#### Híbridas (Ambas fuentes relevantes)
- "Control biológico de plagas con Trichoderma"
- "Cómo mejorar el pH del suelo"
- "Abono verde para mejorar el suelo"
- "Cobertura del suelo para conservar humedad"
- "Fijación de nitrógeno en leguminosas"

### 5. Métricas de Calidad Actuales

| Métrica | Valor | Objetivo |
|---------|-------|----------|
| MRR (20 queries) | 0.133 | > 0.5 |
| Hit@1 | 10% | > 40% |
| Hit@5 | 15% | > 60% |
| Hit@10 | 20% | > 75% |
| Cobertura glosario | 1,512/1,512 | 100% |
| Cobertura comunidad | 2,934/2,934 | 100% |
| Relaciones válidas | 17,235 | > 20,000 |
| Nodos huérfanos | 351 (7.9%) | < 5% |
| Latencia búsqueda | ~120ms | < 200ms |
| Latencia respuesta (Gemini) | ~2.5s | < 3s |

### 6. Próximos Pasos Priorizados

| Prioridad | Acción | Esfuerzo | Impacto |
|-----------|--------|----------|---------|
| P0 | Evaluación RAGAS (faithfulness, relevance) | Medio | Alto |
| P0 | Tests integridad grafo (Louvain, Jaccard) | Bajo | Alto |
| P0 | Migrar embeddings a 768d (bge-small-en-v1.5) | Alto | Alto |
| P1 | Cross-encoder re-ranking post-retrieval | Alto | Alto |
| P1 | Dataset anotado 100+ queries | Medio | Alto |
| P1 | Tests routing TERRA con Gemini real | Bajo | Medio |
| P2 | Detección comunidades en grafo | Medio | Medio |
| P2 | Observabilidad (logs, métricas, tracing) | Medio | Medio |

## Sistemas de Apoyo

### Scripts de Procesamiento
- `scripts/unify-knowledge-nodes.ts`: Genera 4,446 nodos desde glosario y comunidad
- `scripts/generate-relations.ts`: Crea 17,235 relaciones semánticas
- `scripts/parse-qa-markdown.ts`: Parser para 2,934 Q&A desde markdown
- `scripts/enrich-glossary-full.ts`: Enriquecimiento DeepSeek
- `scripts/eval-rag-mrr.ts`: Evaluación MRR del baseline
- `scripts/test-terra-routing.ts`: Tests de routing TERRA
- `scripts/retry-glossary-enrichment.ts`: Reintentos de enriquecimiento

### Datos de Entrenamiento
- `rag_data/vectors.json`: 5,708 chunks indexados
- `rag_data/golden-dataset.json`: 20 queries de evaluación
- `rag_data/auto-learned.json`: Q&A aprendidos runtime

## Resumen

El sistema de conocimiento combina texto estructurado, embeddings vectoriales, generación de respuestas con IA y memoria experiencial para proporcionar acceso eficiente a contenido agroecológico. Implementa un diseño escalable, mantenible y con métricas de calidad claras.
"""
    
    return document

def main():
    """Main function to extract and format both documents"""
    print("Starting extraction and formatting process...")
    
    # Extract content
    agricultural_content = extract_agricultural_content()
    technical_content = extract_technical_content()
    
    # Create formatted documents
    agricultural_document = format_agricultural_document(agricultural_content)
    technical_document = format_technical_document(technical_content)
    
    # Save documents
    with open('temp_extraction/Documento_A_Mapa_Conocimiento_Agroecologico_Ancestral.html', 'w', encoding='utf-8') as f:
        f.write(agricultural_document)
    
    with open('temp_extraction/Documento_B_Documentacion_Tecnica_Sistema.html', 'w', encoding='utf-8') as f:
        f.write(technical_document)
    
    print("Documents created successfully:")
    print(f"- Documento_A: {len(agricultural_document)} characters")
    print(f"- Documento_B: {len(technical_document)} characters")
    
    # Print summary statistics
    print("\n=== AGRICULTURAL SECTIONS EXTRACTED:")
    for section, content in agricultural_content.items():
        char_count = len(content)
        print(f"- {section}: {char_count} characters")
    
    print("\n=== TECHNICAL SECTIONS EXTRACTED:")
    for section, content in technical_content.items():
        char_count = len(content)
        print(f"- {section}: {char_count} characters")

if __name__ == "__main__":
    main()