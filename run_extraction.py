import re
import os

SOURCE = "CONOCIMIENTO_COMPLETO.md"
OUT_DIR = "agricultural_knowledge"

AGRICULTURAL_SECTIONS = [
    ("Pilares Fundamentales", r"## 🏛️ PILARES FUNDAMENTALES \(5\)"),
    ("Mitos Desmentidos", r"## ❌ MITOS DESMENTIDOS \(9\)"),
    ("Casos de Éxito", r"## 🏆 CASOS DE ÉXITO \(4\)"),
    ("Números Clave", r"## 🔢 NÚMEROS CLAVE \(8\)"),
    ("Glosario Enriquecido", r"## 🔬 GLOSARIO ENRIQUECIDO \(1,512 términos\)"),
    ("Comunidad Q&A", r"## 🌱 COMUNIDAD Q&A \(2,934 pares\)"),
    ("Grafo de Conocimiento", r"## 🕸️ GRAFO DE CONOCIMIENTO \(4,446 nodos, 17,235 relaciones\)"),
    ("Cursos", r"## 📚 CURSOS \(10 base \+ 32 avanzados\)"),
    ("Biblioteca", r"## 📖 BIBLIOTECA \(9 documentos completos\)"),
    ("Recetas de Bioinsumos", r"## 🧪 RECETAS DE BIOINSUMOS \(3\)"),
]

TECHNICAL_SECTIONS = [
    ("Pipeline RAG", r"## 🔍 PIPELINE RAG — DETALLES TÉCNICOS"),
    ("TAZ Memoria Experiencial", r"## 🧠 TAZ — MEMORIA EXPERIENCIAL"),
    ("Estructura Completa de Archivos", r"## 📁 ESTRUCTURA COMPLETA DE ARCHIVOS"),
    ("Queries Representativas para Testing", r"## 🎯 QUERIES REPRESENTATIVAS PARA TESTING"),
    ("Métricas de Calidad Actuales", r"## 📈 MÉTRICAS DE CALIDAD ACTUALES"),
    ("Próximos Pasos Priorizados", r"## 🔮 PRÓXIMOS PASOS PRIORIZADOS"),
]


def extract_section(content, header_pattern):
    """Extract content under a ## section header until next ## or end."""
    match = re.search(header_pattern + r"\n(.*?)(?=\n## |\Z)", content, re.DOTALL)
    return match.group(1).strip() if match else ""


def main():
    os.makedirs(f"{OUT_DIR}/docs", exist_ok=True)
    os.makedirs(f"{OUT_DIR}/assets/images", exist_ok=True)

    with open(SOURCE, "r", encoding="utf-8") as f:
        content = f.read()

    # --- DOCUMENT A ---
    extracted_agri = {}
    for name, pattern in AGRICULTURAL_SECTIONS:
        extracted_agri[name] = extract_section(content, pattern)
        status = len(extracted_agri[name])
        print(f"  A/{name}: {status} chars")

    doc_a_parts = [
        "# Mapa de Conocimiento Agroecologico Ancestral",
        "",
        "> Mapa completo y navegable de todo el conocimiento agroecologico del proyecto.",
        "> Generado: 2026-07-21",
        "",
        "## Pilares Fundamentales",
        "",
        extracted_agri["Pilares Fundamentales"],
        "",
        "---",
        "",
        "## Mitos Desmentidos",
        "",
        extracted_agri["Mitos Desmentidos"],
        "",
        "---",
        "",
        "## Casos de Exito",
        "",
        extracted_agri["Casos de Éxito"],
        "",
        "---",
        "",
        "## Numeros Clave",
        "",
        extracted_agri["Números Clave"],
        "",
        "---",
        "",
        "## Glosario Enriquecido",
        "",
        extracted_agri["Glosario Enriquecido"],
        "",
        "---",
        "",
        "## Comunidad Q&A",
        "",
        extracted_agri["Comunidad Q&A"],
        "",
        "---",
        "",
        "## Grafo de Conocimiento",
        "",
        extracted_agri["Grafo de Conocimiento"],
        "",
        "---",
        "",
        "## Cursos",
        "",
        extracted_agri["Cursos"],
        "",
        "---",
        "",
        "## Biblioteca",
        "",
        extracted_agri["Biblioteca"],
        "",
        "---",
        "",
        "## Recetas de Bioinsumos",
        "",
        extracted_agri["Recetas de Bioinsumos"],
        "",
    ]
    doc_a = "\n".join(doc_a_parts)

    path_a = f"{OUT_DIR}/docs/mapa-conocimiento-agroecologico.md"
    with open(path_a, "w", encoding="utf-8") as f:
        f.write(doc_a)
    print(f"\nDocumento A: {path_a} ({len(doc_a)} chars)")

    # --- DOCUMENT B ---
    extracted_tech = {}
    for name, pattern in TECHNICAL_SECTIONS:
        extracted_tech[name] = extract_section(content, pattern)
        status = len(extracted_tech[name])
        print(f"  B/{name}: {status} chars")

    doc_b_parts = [
        "# Documentacion Tecnica del Sistema RAG",
        "",
        "> Documentacion tecnica completa del pipeline RAG y la arquitectura del sistema.",
        "> Generado: 2026-07-21",
        "",
        "## Pipeline RAG",
        "",
        extracted_tech["Pipeline RAG"],
        "",
        "---",
        "",
        "## TAZ - Memoria Experiencial",
        "",
        extracted_tech["TAZ Memoria Experiencial"],
        "",
        "---",
        "",
        "## Estructura Completa de Archivos",
        "",
        extracted_tech["Estructura Completa de Archivos"],
        "",
        "---",
        "",
        "## Queries Representativas para Testing",
        "",
        extracted_tech["Queries Representativas para Testing"],
        "",
        "---",
        "",
        "## Metricas de Calidad Actuales",
        "",
        extracted_tech["Métricas de Calidad Actuales"],
        "",
        "---",
        "",
        "## Proximos Pasos Priorizados",
        "",
        extracted_tech["Próximos Pasos Priorizados"],
        "",
    ]
    doc_b = "\n".join(doc_b_parts)

    path_b = f"{OUT_DIR}/docs/documentacion-tecnica-rag.md"
    with open(path_b, "w", encoding="utf-8") as f:
        f.write(doc_b)
    print(f"\nDocumento B: {path_b} ({len(doc_b)} chars)")

    # --- README ---
    readme = f"""# Knowledge System Documentation

## Main Documents
- [Mapa de Conocimiento Agroecologico Ancestral](docs/mapa-conocimiento-agroecologico.md)
- [Documentacion Tecnica del Sistema RAG](docs/documentacion-tecnica-rag.md)

## Status
Knowledge extraction completed successfully.
"""
    readme_path = f"{OUT_DIR}/README.md"
    with open(readme_path, "w", encoding="utf-8") as f:
        f.write(readme)
    print(f"\nREADME: {readme_path}")

    print("\nExtraccion completada exitosamente.")


if __name__ == "__main__":
    main()
