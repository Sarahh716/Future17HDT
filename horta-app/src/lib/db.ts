// Local source of truth on the phone (IndexedDB). Same tables/fields as Backend/schema.sql.
let opened: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
	return (opened ??= new Promise((res, rej) => {
		const r = indexedDB.open('hdt', 2);
		r.onupgradeneeded = () => {
			const d = r.result;
			if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
			if (!d.objectStoreNames.contains('plot')) d.createObjectStore('plot', { keyPath: 'id' });
			if (!d.objectStoreNames.contains('observation')) d.createObjectStore('observation', { keyPath: 'id' });
			if (!d.objectStoreNames.contains('guild')) d.createObjectStore('guild', { keyPath: 'id' });
		};
		r.onsuccess = () => res(r.result);
		r.onerror = () => rej(r.error);
	}));
}
async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	const d = await open();
	return new Promise((res, rej) => {
		const t = d.transaction(store, mode);
		const req = fn(t.objectStore(store));
		t.oncomplete = () => res(req.result);
		t.onerror = () => rej(t.error);
	});
}
export const db = {
	get: <T>(s: string, k: IDBValidKey) => run<T | undefined>(s, 'readonly', (o) => o.get(k)),
	all: <T>(s: string) => run<T[]>(s, 'readonly', (o) => o.getAll()),
	put: (s: string, v: unknown, k?: IDBValidKey) => run(s, 'readwrite', (o) => o.put(v, k)),
	remove: (s: string, k: IDBValidKey) => run(s, 'readwrite', (o) => o.delete(k))
};
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}${Math.random().toString(16).slice(2)}`);
