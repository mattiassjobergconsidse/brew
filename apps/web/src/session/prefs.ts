/**
 * Host preferences kept on the device in IndexedDB (PLAN.md Phase 8: "the
 * last-used house rules remembered on the host device").
 */
import type { HouseRules } from "@brew/engine";
import { partialHouseRulesSchema } from "@brew/protocol";

const DB = "brygd-prefs";
const STORE = "kv";
const HOUSE_RULES = "houseRules";

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = factory.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run<T>(
  factory: IDBFactory,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await open(factory);
  try {
    return await new Promise<T>((resolve, reject) => {
      const r = fn(db.transaction(STORE, mode).objectStore(STORE));
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  } finally {
    db.close();
  }
}

/** The house rules the host used last; empty (all standard) if none or unreadable. */
export async function loadHouseRules(
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<Partial<HouseRules>> {
  if (!factory) return {};
  try {
    const parsed = partialHouseRulesSchema.safeParse(
      await run(factory, "readonly", (s) => s.get(HOUSE_RULES)),
    );
    return parsed.success ? (parsed.data as Partial<HouseRules>) : {};
  } catch {
    return {};
  }
}

export async function saveHouseRules(
  rules: Partial<HouseRules>,
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<void> {
  if (!factory) return;
  try {
    await run(factory, "readwrite", (s) => s.put(JSON.parse(JSON.stringify(rules)), HOUSE_RULES));
  } catch {
    // Not remembered this time; the game is unaffected.
  }
}
