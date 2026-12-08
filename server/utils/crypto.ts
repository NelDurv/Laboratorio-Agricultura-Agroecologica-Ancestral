import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';
import fs from 'node:fs';
// Import directo del logger (no del índice): el índice instancia MetricsCollector,
// que arranca un setInterval y mantiene vivo el proceso en scripts CLI.
import { logger } from '../observability/logger';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT = 'agricultura-antigua-pii-salt-v1'; // En producción: usar secret manager
const DEV_FALLBACK_KEY = 'dev-key-change-in-production-min-32-chars!!';

// scryptSync cuesta ~80-150 ms. Derivar en cada encryptPII() bloqueaba el event loop
// ~300 ms por request (S-19). La derivación es determinística: se cachea por secreto.
let cachedKey: Buffer | null = null;
let cachedSecret: string | null = null;
let warnedDevKey = false;

function getKey(): Buffer {
  const secret = process.env.DATA_ENCRYPTION_KEY;

  if (!secret) {
    // En producción nunca se cifra con la clave pública del repositorio (S-20).
    if (process.env.NODE_ENV === 'production') {
      throw new Error('DATA_ENCRYPTION_KEY es obligatoria en producción');
    }
    if (!warnedDevKey) {
      logger.warn('[PII] DATA_ENCRYPTION_KEY no configurada: usando clave de desarrollo');
      warnedDevKey = true;
    }
    return deriveKey(DEV_FALLBACK_KEY);
  }

  return deriveKey(secret);
}

function deriveKey(secret: string): Buffer {
  if (cachedKey && cachedSecret === secret) return cachedKey;

  cachedKey = scryptSync(secret, SALT, KEY_LENGTH, { N: 16384, r: 8, p: 1 });
  cachedSecret = secret;

  return cachedKey;
}

export function encryptPII(text: string): string {
  if (!text || text.trim() === '') return '';
  
  const key = getKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  // Formato: iv:authTag:encrypted (todo en hex)
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
}

export function decryptPII(encryptedData: string): string {
  if (!encryptedData || !encryptedData.includes(':')) {
    logger.warn({ length: encryptedData?.length }, '[PII] Dato sin formato cifrado esperado');
    return encryptedData; // Dato legacy sin cifrar
  }
  
  try {
    const [ivHex, authTagHex, encryptedHex] = encryptedData.split(':');
    
    if (!ivHex || !authTagHex || !encryptedHex) {
      logger.warn({ length: encryptedData.length }, '[PII] Blob cifrado con formato inválido');
      return encryptedData; // Formato inválido, devolver original
    }
    
    const key = getKey();
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, undefined, 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    logger.error({ err: error, length: encryptedData.length }, '[PII] Error descifrando dato');
    return '[DATO CIFRADO - ERROR AL DESCIFRAR]';
  }
}

// Para cifrar archivo completo de preguntas
export function encryptUserQuestionsFile(filePath: string): void {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  
  const encrypted = data.map((q: any) => ({
    ...q,
    name: q.name ? encryptPII(q.name) : '',
    contact: q.contact ? encryptPII(q.contact) : '',
    contactType: q.contactType,
    question: q.question, // La pregunta NO se cifra (no es PII directa)
    timestamp: q.timestamp,
    encrypted: true
  }));
  
  fs.writeFileSync(filePath, JSON.stringify(encrypted, null, 2));
  console.log(`[PII] Archivo cifrado: ${filePath} (${encrypted.length} registros)`);
}

// Para descifrar al leer (solo para admin autorizado)
export function decryptUserQuestionsFile(filePath: string): any[] {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  
  return data.map((q: any) => ({
    ...q,
    name: q.encrypted && q.name ? decryptPII(q.name) : q.name,
    contact: q.encrypted && q.contact ? decryptPII(q.contact) : q.contact,
  }));
}