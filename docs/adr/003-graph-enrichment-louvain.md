# ADR-003: Enriquecimiento del grafo + Louvain community detection

## Contexto
El grafo de conocimiento tenía 19.6% nodos huérfanos (872/4446), 2271 componentes conectados, modularidad baja. Los nodos huérfanos no participaban en búsquedas semánticas ni navegación.

## Decisión
1. Enriquecer grafo conectando nodos por similitud de tags (Jaccard ≥0.15) y categorías semánticas
2. Conectar orfanos a nodos "hub" por categoría
3. Aplicar algoritmo Louvain para detectar 80 comunidades temáticas

## Consecuencias
- ✅ Nodos huérfanos: 19.6% → 0.0% (4263/4446 en componente principal)
- ✅ Componentes: 2271 → 7 (componente mayor 96%)
- ✅ Jaccard promedio vecinos: 0.350 → 0.448
- ✅ 80 comunidades detectadas con modularidad 0.418
- ✅ Etiquetas automáticas por comunidad para navegación temática
- ⚠️ Relaciones totales: 17,235 → 34,055+ (carga memoria/CPU)

## Estado
Completado v2.4.0 (2026-08-29)