import { DATABASE_NAME, DATABASE_VERSION } from './constants.js';

function storageError(error) {
  if (error?.name === 'QuotaExceededError') {
    return new Error('Device storage is full. Export a backup and free space before trying again.', {cause:error});
  }
  return error || new Error('The local database transaction could not finish.');
}

/** All account changes commit as one versioned record. A stale tab must reload. */
export function createStore(dbName = DATABASE_NAME) {
  let connection, revision = 0;
  function open() {
    if (!connection) connection = new Promise((resolve,reject) => {
      const request = indexedDB.open(dbName,DATABASE_VERSION);
      request.onupgradeneeded = event => {
        if (event.oldVersion < 1) request.result.createObjectStore('workspace');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = null; };
        resolve(db);
      };
      request.onerror = () => { connection = null; reject(storageError(request.error)); };
    });
    return connection;
  }
  return {
    async close() {
      if (connection) (await connection).close();
      connection = null;
    },
    async load() {
      const db = await open();
      return new Promise((resolve,reject) => {
        const request = db.transaction('workspace').objectStore('workspace').get('data');
        request.onsuccess = () => {
          revision = request.result?.revision || 0;
          resolve(request.result?.data || {accounts:[]});
        };
        request.onerror = () => reject(storageError(request.error));
      });
    },
    async save(data) {
      const snapshot = structuredClone(data);
      const db = await open();
      return new Promise((resolve,reject) => {
        const tx = db.transaction('workspace','readwrite');
        const store = tx.objectStore('workspace');
        const request = store.get('data');
        let next, conflict = false;
        request.onsuccess = () => {
          if ((request.result?.revision || 0) !== revision) {
            conflict = true;
            tx.abort();
            return;
          }
          next = revision + 1;
          store.put({revision:next,data:snapshot},'data');
        };
        tx.oncomplete = () => { revision = next; resolve(); };
        tx.onabort = () => reject(conflict ? Error('Data changed in another tab. Reload before saving.') : storageError(tx.error));
      });
    }
  };
}

export const Store = createStore();
