import { type DraftInput, normalizeStudioMode, type VideoDraft } from "../features/capture/model";

const DATABASE = "movia-drafts";
const STORE = "videos";
const listeners = new Set<() => void>();

// A confirmed guest merge may change the server user ID. Keep the original Blobs in place.
const linkedScopes = new Map<string, string[]>();
function guestScopes(scope: string): string[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(`movia.linked-drafts.v1:${scope}`) ?? "[]",
    );
    return [
      ...new Set([
        ...(linkedScopes.get(scope) ?? []),
        ...(Array.isArray(value)
          ? value.filter((item): item is string => typeof item === "string" && item !== scope)
          : []),
      ]),
    ];
  } catch {
    return linkedScopes.get(scope) ?? [];
  }
}
export function linkGuestDrafts(base: string, guest: string, user: string) {
  if (guest === user) return;
  const scope = `${base}:${user}`;
  const linked = [...new Set([...guestScopes(scope), `${base}:${guest}`])];
  linkedScopes.set(scope, linked);
  try {
    localStorage.setItem(`movia.linked-drafts.v1:${scope}`, JSON.stringify(linked));
  } catch {
    /* available in this session */
  }
}
function scopesFor(scope?: string) {
  return scope ? [scope, ...guestScopes(scope)] : [undefined];
}

export function subscribeToDraftChanges(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function openDatabase(scope?: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("이 브라우저에서는 초안을 보관할 수 없어요. 기기에 영상을 저장해 주세요."));
      return;
    }
    const request = indexedDB.open(scope ? `${DATABASE}:${scope}` : DATABASE, 1);
    let abandoned = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE))
        request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onerror = () =>
      reject(
        new Error("브라우저 보관함에 접근할 수 없어요. 저장 공간과 브라우저 설정을 확인해 주세요."),
      );
    request.onblocked = () => {
      abandoned = true;
      reject(new Error("다른 MOVIA 탭을 닫은 뒤 초안 보관을 다시 시도해 주세요."));
    };
    request.onsuccess = () => {
      if (abandoned) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
  scope?: string,
): Promise<T> {
  const database = await openDatabase(scope);
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    let request: IDBRequest<T>;
    try {
      tx = database.transaction(STORE, mode);
      request = run(tx.objectStore(STORE));
    } catch {
      database.close();
      reject(new Error("초안을 보관하지 못했어요. 저장 공간과 브라우저 설정을 확인해 주세요."));
      return;
    }
    let value: T;
    request.onsuccess = () => {
      value = request.result;
    };
    tx.oncomplete = () => {
      database.close();
      resolve(value);
    };
    tx.onabort = tx.onerror = () => {
      database.close();
      reject(
        new Error("초안을 보관하지 못했어요. 브라우저 저장 공간을 확인하고 다시 시도해 주세요."),
      );
    };
  });
}

export async function saveDraft(input: DraftInput, scope?: string): Promise<VideoDraft> {
  if (!input.video.size) throw new Error("촬영한 영상이 없어 초안을 저장할 수 없어요.");
  const now = new Date().toISOString();
  const draft: VideoDraft = {
    ...input,
    mode: normalizeStudioMode(input.mode),
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  await transaction("readwrite", (store) => store.put(draft), scope);
  listeners.forEach((listener) => {
    listener();
  });
  return draft;
}

export async function listDrafts(scope?: string): Promise<VideoDraft[]> {
  const lists = await Promise.all(
    scopesFor(scope).map((source) =>
      transaction<VideoDraft[]>("readonly", (store) => store.getAll(), source),
    ),
  );
  const drafts = new Map<string, VideoDraft>();
  for (const list of lists)
    for (const draft of list) if (!drafts.has(draft.id)) drafts.set(draft.id, draft);
  return [...drafts.values()]
    .map((draft) => ({ ...draft, mode: normalizeStudioMode(draft.mode) }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getDraft(id: string): Promise<VideoDraft | undefined> {
  const draft = await transaction<VideoDraft | undefined>("readonly", (store) => store.get(id));
  return draft ? { ...draft, mode: normalizeStudioMode(draft.mode) } : undefined;
}

export async function deleteDraft(id: string, scope?: string): Promise<void> {
  for (const source of scopesFor(scope).reverse())
    await transaction("readwrite", (store) => store.delete(id), source);
  listeners.forEach((listener) => {
    listener();
  });
}

export async function clearDrafts(): Promise<void> {
  await transaction("readwrite", (store) => store.clear());
  listeners.forEach((listener) => {
    listener();
  });
}
