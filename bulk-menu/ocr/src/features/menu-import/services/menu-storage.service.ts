import { z } from 'zod';
import { fields, type MenuDraft, type MenuItem, type RawWorkbook, type ColumnMapping } from '../models/menu.types';
import type { SubmissionLedger } from './menu-api.service';

export const MENU_STORAGE_KEY = 'train-dhaba.menu-import.v1';
const DATABASE = 'train-dhaba-menu-images';
const STORE = 'images';
const rawValue = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const storedItem = z.object({
  tempId: z.string(), sourceRow: z.number().nullable(), sourceSheet: z.string().nullable(), rawValues: z.array(rawValue),
  name: z.string(), category: z.string(), sub_category: z.string(), total_price: z.number().nullable(),
  preparation_time_minutes: z.number().nullable(), description: z.string(), food_served: z.string(), photo_file: z.string().default(''),
  owner_is_available: z.union([z.boolean(), z.string(), z.null()]), discount_type: z.string().nullable(),
  disc_percent: z.number().nullable(), flat_amount: z.number().nullable(), addons: z.unknown(), qty_types: z.unknown(),
  imageKey: z.string().nullable(),
});
const storedDraft = z.object({ items: z.array(storedItem), categories: z.array(z.object({ id: z.string(), name: z.string(), subcategories: z.array(z.object({ id: z.string(), name: z.string() })) })) });
const snapshotSchema = z.object({
  version: z.literal(1), draft: storedDraft, baseline: storedDraft.nullable(),
  workbook: z.object({ filename: z.string(), size: z.number(), sheets: z.array(z.object({ name: z.string(), rows: z.array(z.object({ sourceRow: z.number(), values: z.array(rawValue) })) })) }).nullable(),
  sheetIndex: z.number().int().nonnegative(), headerRow: z.number().int().nonnegative(),
  mapping: z.record(z.enum(fields), z.number().int().nonnegative().nullable()),
  ledger: z.record(z.string(), z.object({ itemId: z.string(), mode: z.enum(['mock', 'live']), status: z.enum(['success', 'failed', 'uncertain']), message: z.string() })),
});
export type MenuSession = { draft: MenuDraft; baseline: MenuDraft | null; workbook: RawWorkbook | null; sheetIndex: number; headerRow: number; mapping: ColumnMapping; ledger: SubmissionLedger };
type StoredDraft = z.infer<typeof storedDraft>;
type StoredImage = { file: Blob; name: string; type: string; lastModified: number };

export function serializeSession(session: MenuSession): string {
  const serializeDraft = (draft: MenuDraft, prefix: string): StoredDraft => ({ categories: draft.categories, items: draft.items.map(({ img_id, ...item }) => ({ ...item, imageKey: img_id ? `${prefix}:${item.tempId}` : null })) });
  // Allowlist the session. Authentication/configuration are never persisted.
  return JSON.stringify({ version: 1, draft: serializeDraft(session.draft, 'draft'), baseline: session.baseline ? serializeDraft(session.baseline, 'baseline') : null,
    workbook: session.workbook, sheetIndex: session.sheetIndex, headerRow: session.headerRow, mapping: session.mapping, ledger: session.ledger });
}
function openImages(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Browser image storage is unavailable.')); return; }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Browser image storage is blocked by another tab.'));
  });
}
export async function saveSessionImages(session: MenuSession): Promise<void> {
  const images: [string, File][] = [];
  const collect = (draft: MenuDraft, prefix: string) => { for (const item of draft.items) if (item.img_id) images.push([`${prefix}:${item.tempId}`, item.img_id]); };
  collect(session.draft, 'draft'); if (session.baseline) collect(session.baseline, 'baseline');
  if (typeof indexedDB === 'undefined' && !images.length) return;
  const database = await openImages();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      store.clear();
      for (const [key, file] of images) store.put({ file, name: file.name, type: file.type, lastModified: file.lastModified } satisfies StoredImage, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Saving images was interrupted.'));
    });
  } finally { database.close(); }
}
async function readImages(keys: string[]): Promise<Map<string, File>> {
  const files = new Map<string, File>();
  if (!keys.length) return files;
  const database = await openImages();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readonly');
      for (const key of keys) {
        const request = transaction.objectStore(STORE).get(key);
        request.onsuccess = () => {
          const image = request.result as StoredImage | undefined;
          if (image?.file instanceof Blob) files.set(key, new File([image.file], image.name, { type: image.type, lastModified: image.lastModified }));
        };
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { database.close(); }
  return files;
}
export async function restoreSession(storage: Pick<Storage, 'getItem'>): Promise<{ session: MenuSession; missingImages: boolean } | null> {
  const text = storage.getItem(MENU_STORAGE_KEY);
  if (!text) return null;
  const parsed = snapshotSchema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new Error('The saved menu is unreadable or uses an unsupported version. Import a new file or clear the saved menu.');
  const stored = parsed.data;
  const keys = [...stored.draft.items, ...(stored.baseline?.items ?? [])].flatMap((i) => i.imageKey ? [i.imageKey] : []);
  let files = new Map<string, File>();
  try { files = await readImages(keys); } catch { /* Recover item details even when image storage is unavailable. */ }
  const hydrate = (draft: StoredDraft): MenuDraft => ({ categories: draft.categories, items: draft.items.map(({ imageKey, ...item }) => ({ ...item, img_id: imageKey ? files.get(imageKey) ?? null : null } as MenuItem)) });
  return { session: { draft: hydrate(stored.draft), baseline: stored.baseline ? hydrate(stored.baseline) : null, workbook: stored.workbook,
    sheetIndex: Math.min(stored.sheetIndex, Math.max(0, (stored.workbook?.sheets.length ?? 1) - 1)), headerRow: stored.headerRow, mapping: stored.mapping, ledger: stored.ledger },
    missingImages: keys.some((key) => !files.has(key)) };
}
export async function clearSavedSession(storage: Pick<Storage, 'removeItem'>): Promise<void> {
  storage.removeItem(MENU_STORAGE_KEY);
  if (typeof indexedDB === 'undefined') return;
  const database = await openImages();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { database.close(); }
}
