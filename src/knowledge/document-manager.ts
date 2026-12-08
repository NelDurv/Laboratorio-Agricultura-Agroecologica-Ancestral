// src/knowledge/document-manager.ts
// Gestiona la adición, actualización y sincronización de documentos

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const METADATA_PATH = path.join(ROOT, 'library/metadata/index.json');

export class DocumentManager {
  /**
   * Registra un nuevo documento y dispara la sincronización con el RAG
   */
  async registerDocument(filePath: string, metadata: Record<string, any>): Promise<void> {
    console.log(`📝 Registrando documento: ${filePath}`);
    
    // 1. Validar que el archivo existe
    const absolutePath = path.join(ROOT, filePath);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`El archivo no existe: ${absolutePath}`);
    }

    // 2. Calcular hash para detectar cambios futuros
    const crypto = await import('crypto');
    const fileBuffer = fs.readFileSync(absolutePath);
    const hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    // 3. Actualizar el índice de metadatos (SQLite/JSON)
    await this.updateMetadataIndex(filePath, { ...metadata, hash });

    // 4. Disparar evento de sincronización con RAG
    await this.syncWithRAG(filePath);

    console.log(`✅ Documento registrado y sincronizado: ${filePath}`);
  }

  private async updateMetadataIndex(filePath: string, newMetadata: any): Promise<void> {
    if (!fs.existsSync(METADATA_PATH)) {
      fs.writeFileSync(METADATA_PATH, JSON.stringify({ generated_at: new Date().toISOString(), version: '1.0.0', items: [] }, null, 2));
    }

    const index = JSON.parse(fs.readFileSync(METADATA_PATH, 'utf-8'));
    
    // Buscar si ya existe para actualizar, o agregar nuevo
    const existingIndex = index.items.findIndex((item: any) => item.path === filePath);
    if (existingIndex >= 0) {
      index.items[existingIndex] = { ...index.items[existingIndex], ...newMetadata };
    } else {
      index.items.push({ path: filePath, ...newMetadata });
    }

    index.generated_at = new Date().toISOString();
    fs.writeFileSync(METADATA_PATH, JSON.stringify(index, null, 2));
  }

  private async syncWithRAG(filePath: string): Promise<void> {
    console.log(`🔄 Sincronizando con RAG: ${filePath}`);
    try {
      // Opción A: Llamar al endpoint de reindexación existente de tu servidor
      // (Asumiendo que tienes un endpoint POST /api/rag/reindex)
      const response = await fetch('http://localhost:3001/api/rag/reindex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath }) // Si tu indexer soporta archivos individuales
      });
      
      if (!response.ok) {
        console.warn('⚠️ El reindexado RAG falló o requiere ejecución manual: npm run build:rag');
      } else {
        console.log('✅ RAG actualizado correctamente');
      }
    } catch (error) {
      console.error('❌ Error sincronizando con RAG:', error);
      // En producción, esto iría a una Dead Letter Queue o sistema de reintentos
    }
  }
}

export const documentManager = new DocumentManager();
