import { DBSchema, IDBPDatabase, openDB } from 'idb';
import { Draft } from '../../../models/draft';

// IndexedDB helpers. plain functions, not a service, since the only state is the shared connection

const DB_NAME = 'story-machine';
const DB_VERSION = 4; // raise this when the stores below change, so upgrade runs again

// the stores ("tables") in the database and what each one holds
interface SavedValuesDB extends DBSchema {
  values: { key: string; value: unknown }; // simple key -> value pairs, used like localStorage
  drafts: { key: string; value: Draft }; // one draft per story, keyed by its story_id
}

// a Promise, so calls at the same time share one open
let dbPromise: Promise<IDBPDatabase<SavedValuesDB>> | null = null;

// opens the database, making any stores that don't exist yet
function openDb(): Promise<IDBPDatabase<SavedValuesDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SavedValuesDB>(DB_NAME, DB_VERSION, {
      // runs the first time, or when DB_VERSION goes up
      upgrade(db) {
        if (!db.objectStoreNames.contains('values')) {
          db.createObjectStore('values');
        }
        if (!db.objectStoreNames.contains('drafts')) {
          db.createObjectStore('drafts', { keyPath: 'story_id' }); // the key is read from draft.story_id
        }
        // pictures used to wait here until Save Draft uploaded them, now they're uploaded straight away
        // untyped, since 'assets' isn't one of the stores above any more
        const untyped = db as unknown as IDBPDatabase;
        if (untyped.objectStoreNames.contains('assets')) {
          untyped.deleteObjectStore('assets');
        }
      },
      // a newer tab needs to upgrade, so close this connection instead of blocking it
      blocking(_currentVersion, _newVersion, event) {
        (event.target as IDBDatabase).close();
        dbPromise = null;
      },
      // the browser closed the connection itself (e.g. the user cleared site data), open again next time
      terminated() {
        dbPromise = null;
      },
    }).catch((error) => {
      dbPromise = null; // let the next call try again instead of failing forever
      throw error;
    });
  }
  return dbPromise;
}

// reads a saved value, or the fallback if it's missing or IndexedDB fails
export async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const saved = await (await openDb()).get('values', key);
    return saved === undefined ? fallback : (saved as T); // undefined means it was never saved
  } catch {
    return fallback;
  }
}

// saves a value, or removes it when it's null
export async function save(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDb();
    if (value === null) {
      await db.delete('values', key);
    } else {
      await db.put('values', value, key);
    }
  } catch {
    // storage is full or blocked, the value is still kept in memory for this visit
  }
}

export async function loadDraft(storyId: string): Promise<Draft | null> {
  // throws on failure, unlike the others, so "couldn't read" differs from "no draft"
  return (await (await openDb()).get('drafts', storyId)) ?? null;
}

// saves a story's draft, giving back whether it worked
export async function saveDraft(draft: Draft): Promise<boolean> {
  try {
    await (await openDb()).put('drafts', draft);
    return true;
  } catch {
    // storage is full or blocked, the draft is still kept in memory for this visit
    return false;
  }
}

export async function clearAll(): Promise<void> {
  const db = await openDb();
  await Promise.all([db.clear('values'), db.clear('drafts')]);
}
