const DATABASE_NAME = "anb3d-session-uploads";
const STORE_NAME = "images";
const MAX_SESSION_UPLOAD_BYTES = 20 * 1024 * 1024;
const SESSION_UPLOAD_TTL = 7 * 24 * 60 * 60 * 1000;

interface UploadRecord {
  sessionId: string;
  files: File[];
  updatedAt: number;
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is niet beschikbaar."));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "sessionId" });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error("De sessie-opslag kon niet worden geopend."));
    request.onblocked = () => reject(new Error("De sessie-opslag is geblokkeerd door een ander tabblad."));
  });
}

export async function saveSessionImages(sessionId: string, files: File[]) {
  if (!sessionId) throw new Error("Er is geen actieve tabsessie om afbeeldingen aan te koppelen.");
  const totalBytes = files.reduce((total, file) => total + file.size, 0);
  if (totalBytes > MAX_SESSION_UPLOAD_BYTES) {
    throw new Error("De afbeeldingen zijn samen groter dan 20 MB en zijn daarom niet sessie-opgeslagen.");
  }

  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const allRecords = store.getAll() as IDBRequest<UploadRecord[]>;
      allRecords.onsuccess = () => {
        const cutoff = Date.now() - SESSION_UPLOAD_TTL;
        for (const record of allRecords.result) {
          if (record.updatedAt < cutoff) store.delete(record.sessionId);
        }
        store.put({ sessionId, files, updatedAt: Date.now() } satisfies UploadRecord);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("De afbeeldingen konden niet worden opgeslagen."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Het opslaan van afbeeldingen is afgebroken."));
    });
  } finally {
    database.close();
  }
}

export async function loadSessionImages(sessionId: string) {
  if (!sessionId) return [];
  const database = await openDatabase();
  try {
    const record = await new Promise<UploadRecord | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(sessionId) as IDBRequest<UploadRecord | undefined>;
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("De eerder gekozen afbeeldingen konden niet worden gelezen."));
    });
    if (!record) return [];
    if (record.updatedAt < Date.now() - SESSION_UPLOAD_TTL) {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).delete(sessionId);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("Verlopen afbeeldingen konden niet worden verwijderd."));
        transaction.onabort = () => reject(transaction.error ?? new Error("Het opruimen van afbeeldingen is afgebroken."));
      });
      return [];
    }
    return record.files.filter((file) => file instanceof Blob);
  } finally {
    database.close();
  }
}
