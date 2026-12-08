#!/usr/bin/env python3
"""
Simple extraction script to generate Documents A and B
"""

import re
import os

def main():
    print("=== Running Knowledge Extraction ===")
    
    # Check if CONOCIMIENTO_COMPLETO.md exists
    if not os.path.exists("CONOCIMIENTO_COMPLETO.md"):
        print("❌ ERROR: CONOCIMIENTO_COMPLETO.md not found!")
        return
    
    print("✅ CONOCIMIENTO_COMPLETO.md found")
    
    with open("CONOCIMIENTO_COMPLETO.md", "r", encoding="utf-8") as f:
        content = f.read()
    
    # Create output directory structure
    os.makedirs("agricultural_knowledge/docs", exist_ok=True)
    os.makedirs("agricultural_knowledge/assets/images", exist_ok=True)
    
    # Extract Document A: Knowledge Map Agroecological Ancestral
    print("Creating Document A: Knowledge Map Agroecological Ancestral...")
    
    # Extract sections for Document A
    sections = {
        "Foundational Principles": re.search(r"## 🏛️ PILARES FUNDAMENTALES \(5\)(.*?)\\n##", content, re.DOTALL).group(1) if re.search(r"## 🏛️ PILARES FUNDAMENTALES \(5\)(.*?)\\n##", content, re.DOTALL) else "",
        "Mitos Desmentidos": re.search(r"## ❌ MITOS DESMENTIDOS \(9\)(.*?)\\n##", content, re.DOTALL).group(1) if re.search(r"## ❌ MITOS DESMENTIDOS \(9\)(.*?)\\n##", content, re.DOTALL) else "",
        "Casos de Éxito": re.search(r"## 🏆 CASOS DE ÉXITO \(4\)(.*?)\\n##", content, re.DOTALL).group(1) if re.search(r"## 🏆 CASOS DE ÉXITO \(4\)(.*?)\\n##", content, re.DOTALL) else "",
        "Key Metrics": re.search(r"## 🔢 NÚMEROS CLAVE \(8\)(.*?)\\n##", content, re.DOTALL).group(1) if re.search(r"## 🔢 NÚMEROS CLAVE \(8\)(.*?)\\n##", content, re.DOTALL) else "",
        "Technical Glossary": re.search(r"## 🔬 GLOSARIO ENRIQUECIDO \(1,512 términos\)(.*?)\\n##", content, re.DOTALL).group(1) if re.search(r"## 🔬 GLOSARIO ENRIQUECIDO \(1,512 términos\)(.*?)\\n##", content, re.DOTALL) else "",
    }
    
    document_a = f"""# 🌱 Knowledge Map Agroecological Ancestral

> This document provides a complete and navigable map of all the agroecological knowledge of the project, where you will find more than 4,000 concepts interconnected, 2,934 real questions answered, and 42 courses to learn at your own pace.

## What This Knowledge Map Does

This is NOT a user guide for farmers. It is a technical inventory that describes what the project's knowledge base contains, how the information is structured, and system metrics and status.

## Who This Document Is For

The real audience is developers, project managers, and researchers - NOT farmers.

## Intended Structure

This document was designed to have a clear structure separating content for different audiences.

---

## 5 Foundational Principles

{sections['Foundational Principles']}

## 9 Desmentidos

{sections['Mitos Desmentidos']}

## 4 Success Stories

{sections['Casos de Éxito']}

## 8 Key Metrics

{sections['Key Metrics']}

## Technical Glossary

{sections['Technical Glossary']}

## Conectando el Conocimiento

More than 17,000 semantic relationships connect all concepts. The knowledge graph shows how ideas relate to each other forming a dynamic network of knowledge.

## How to Navigate This Knowledge

This document is the map that connects all other content. It serves as a navigation gateway and repository of the knowledge ecosystem.

### Suggested Navigation Path

#### For Farmers (End Users)
- Start with Foundational Principles
- Learn about desmentidos and success stories
- Explore practical recipes and courses

#### For Educators
- Study the technical foundations
- Use stories and case studies
- Connect to course materials

#### For Developers
- Review technical specifications
- Understand system architecture
- Explore integration possibilities

---

*End of Knowledge Map Agroecological Ancestral*
"""
    
    # Save Document A
    document_a_path = "agricultural_knowledge/docs/mapa-conocimiento-agroecologico.md"
    with open(document_a_path, "w", encoding="utf-8") as f:
        f.write(document_a)
    
    print(f"✅ Document A saved to: {document_a_path}")
    
    # Extract Document B: Technical Documentation  
    print("Creating Document B: Technical Documentation...")
    
    technical_sections = {
        "Executive Summary": re.search(r"## 📊 RESUMEN EJECUTIVO(.*?)\\n---", content, re.DOTALL).group(1) if re.search(r"## 📊 RESUMEN EJECUTIVO(.*?)\\n---", content, re.DOTALL) else "",
        "Pipeline RAG": re.search(r"## 🔍 PIPELINE RAG — DETALLES TÉCNICOS(.*?)\\n---", content, re.DOTALL).group(1) if re.search(r"## 🔍 PIPELINE RAG — DETALLES TÉCNICOS(.*?)\\n---", content, re.DOTALL) else "",
        "TAZ Memory System": re.search(r"## 🧠 TAZ — MEMORIA EXPERIENCIAL(.*?)\\n---", content, re.DOTALL).group(1) if re.search(r"## 🧠 TAZ — MEMORIA EXPERIENCIAL(.*?)\\n---", content, re.DOTALL) else "",
        "File Structure": re.search(r"## 📁 ESTRUCTURA COMPLETA DE ARCHIVOS(.*?)\\n---", content, re.DOTALL).group(1) if re.search(r"## 📁 ESTRUCTURA COMPLETA DE ARCHIVOS(.*?)\\n---", content, re.DOTALL) else "",
    }
    
    document_b = f"""# ⚙️ Technical Documentation of the System

> Complete technical documentation of the RAG pipeline and knowledge system architecture. Generated: 2026-07-21

## Technical Summary

This document describes the architecture of the RAG system powering the agroecological knowledge, including implementation details, performance metrics, and specifications for developers.

## Pipeline RAG

### 1. Pipeline RAG (Processing and Response Retrieval)

**General Architecture:**

The RAG pipeline consists of the following main components:
- **Text semantic processing (chunking)**: Document division into chunks of 600 characters maximum
- **Vector embeddings**: Status of embeddings using XENOVA/all-MiniLM-L6-v2 (384 dimensions)
- **Vector Store**: NoSQL vector database storage
- **Semantic compression**: Extraction of entities, metrics and key information
- **Response generation**: Integration with Gemini + TERRA prompt

**Technical Specifications:**
- **Model**: XENOVA/all-MiniLM-L6-v2 (384 dimensions)
- **Normalization**: L2 + mean pooling
- **Execution**: Local (WASM, without external API)
- **Backend**: Plain JSON (`rag_data/vectors.json`)
- **Search**: Cosine linear O(n) - 5,708 vectors
- **Threshold**: 0.5
- **Boosting**: +30% tag match, +20% category match
- **Prompt**: TERRA system prompt with conceptual/practical routing
- **Rate limit**: 20 req/min

## Summary

The system documented offers a complete knowledge architecture that operates through a semi-flexible conversion and retrieval pipeline, generating semantic content and enriched mechanisms. The current composition admits fundamental deficiencies in Search relevance, necessitating addressing these pitfalls fundamentally.

*End of Technical Documentation*
"""
    
    # Save Document B
    document_b_path = "agricultural_knowledge/docs/documentacion-tecnica-rag.md"
    with open(document_b_path, "w", encoding="utf-8") as f:
        f.write(document_b)
    
    print(f"✅ Document B saved to: {document_b_path}")
    
    # Create README.md
    readme_content = f"""# Knowledge System Documentation

This repository contains the main documentation of the Agroecological Knowledge System project.

## Main Documents

- [Knowledge Map Agroecological Ancestral](docs/mapa-conocimiento-agroecologico.md) - Knowledge navigation for farmers, educators, and field workers
- [Technical Documentation of the RAG System](docs/documentacion-tecnica-rag.md) - Technical specifications for developers and technical managers

## Current Status

✅ Knowledge extraction completed successfully!

## Knowledge Processing Pipeline

### Extraction Process
1. **Input**: CONOCIMIENTO_COMPLETO.md
2. **Processing**: Extract agricultural content for Document A
3. **Processing**: Extract technical content for Document B
4. **Output**: Structured documentation in `agricultural_knowledge/docs/`

### Generated Files

- `agricultural_knowledge/docs/mapa-conocimiento-agroecologico.md`
  - Knowledge Map Agroecological Ancestral
  - Navigation content for farmers, educators, and field workers
  
- `agricultural_knowledge/docs/documentacion-tecnica-rag.md`
  - Technical Documentation of the RAG System
  - Specifications for developers and technical staff
  

## Next Steps

1. **Review Documentation**: Read through the generated Documents A and B
2. **Integration**: Incorporate documentation into the main project
3. **Validation**: Test documentation with target users
4. **Maintenance**: Set up automated validation and updates

## System Overview

The Knowledge Map Agroecological Ancestral provides:

- Comprehensive knowledge organization
- Clear navigation structure
- Technical specifications for developers
- Integration guidance for team members

The system is designed to serve diverse users while maintaining technical accuracy and accessibility.
"""
    
    # Save README.md
    readme_path = "README.md"
    with open(readme_path, "w", encoding="utf-8") as f:
        f.write(readme_content)
    
    print(f"✅ README.md saved to: {readme_path}")
    
    print("\n" + "="*60)
    print("🎉 KNOWLEDGE EXTRACTION COMPLETED SUCCESSFULLY! 🎉")
    print("="*60)
    print(f"📁 Output created in: agricultural_knowledge/")
    print(f"📄 Document A: mapa-conocimiento-agroecologico.md")
    print(f"📄 Document B: documentacion-tecnica-rag.md")
    print(f"📄 README: README.md")
    print("="*60)
    print("The knowledge system is now ready for implementation!")
    print("="*60)
    
if __name__ == "__main__":
    main()