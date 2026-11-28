import { Question } from '../types/curriculum';

const DB_NAME = 'k12_mailuo_device_db';
const STORE_NAME = 'questions';
const DB_VERSION = 1;
const LS_BACKUP_KEY = 'k12_device_questions_v1';

function openDeviceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('knowledgeNodeId', 'knowledgeNodeId', { unique: false });
        store.createIndex('subject', 'subject', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

function readBackupList(): Question[] {
  try {
    const raw = localStorage.getItem(LS_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Question[]) : [];
  } catch {
    return [];
  }
}

function writeBackupList(items: Question[]) {
  try {
    localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(items));
  } catch {
    // Ignore localStorage quota failures; IndexedDB holds primary store
  }
}

export async function loadLocalQuestions(): Promise<Question[]> {
  try {
    const db = await openDeviceDb();
    const rows = await new Promise<Question[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Question[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (rows.length > 0) {
      const sorted = [...rows].sort((a, b) =>
        (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
      );
      writeBackupList(sorted);
      return sorted;
    }
    const backup = readBackupList();
    if (backup.length > 0) {
      // Seed IndexedDB from localStorage backup if needed
      await saveLocalQuestions(backup);
      return backup;
    }
    return [];
  } catch {
    return readBackupList();
  }
}

export async function saveLocalQuestions(newItems: Question[]): Promise<Question[]> {
  const existing = await loadLocalQuestionsRaw();
  const stemSet = new Set(existing.map((q) => q.stem.trim()));
  const merged = [...existing];

  for (const item of newItems) {
    const normalizedStem = item.stem.trim();
    if (!normalizedStem) continue;
    const existingIdx = merged.findIndex((q) => q.id === item.id);
    if (existingIdx >= 0) {
      merged[existingIdx] = item;
    } else if (!stemSet.has(normalizedStem)) {
      stemSet.add(normalizedStem);
      merged.unshift(item);
    }
  }

  writeBackupList(merged);

  try {
    const db = await openDeviceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const q of newItems) {
        if (q.stem.trim()) store.put(q);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Backup already saved to localStorage
  }

  return merged;
}

async function loadLocalQuestionsRaw(): Promise<Question[]> {
  try {
    const db = await openDeviceDb();
    const rows = await new Promise<Question[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Question[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.length > 0 ? rows : readBackupList();
  } catch {
    return readBackupList();
  }
}

export async function deleteLocalQuestion(questionId: string): Promise<Question[]> {
  const current = await loadLocalQuestionsRaw();
  const next = current.filter((q) => q.id !== questionId);
  writeBackupList(next);
  try {
    const db = await openDeviceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(questionId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Backup already updated
  }
  return next;
}
