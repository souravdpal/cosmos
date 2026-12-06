export type DailyFocus = { day: string; minutes: number; sessions: number };

const DATABASE = "testmade-study";
const STORE = "focus-days";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "day" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local study storage."));
  });
}

export async function readFocusDay(day: string): Promise<DailyFocus | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).get(day);
    request.onsuccess = () => { resolve((request.result as DailyFocus | undefined) ?? null); db.close(); };
    request.onerror = () => { reject(request.error ?? new Error("Could not read focus totals.")); db.close(); };
  });
}

export async function addFocusSession(day: string, minutes: number): Promise<DailyFocus> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    let next: DailyFocus = { day, minutes, sessions: 1 };
    const request = store.get(day);
    request.onsuccess = () => {
      const previous = request.result as DailyFocus | undefined;
      if (previous) next = { day, minutes: previous.minutes + minutes, sessions: previous.sessions + 1 };
      store.put(next);
    };
    tx.oncomplete = () => { resolve(next); db.close(); };
    tx.onerror = () => { reject(tx.error ?? new Error("Could not save focus session.")); db.close(); };
    tx.onabort = () => { reject(tx.error ?? new Error("Could not save focus session.")); db.close(); };
  });
}
