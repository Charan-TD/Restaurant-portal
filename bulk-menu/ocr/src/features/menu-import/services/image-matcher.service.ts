import type { MenuDraft } from '../models/menu.types';
const normalizeName = (name: string) => name.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
const stripExtension = (name: string) => name.replace(/\.[^.]+$/, '');
const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path;
const fileKey = (name: string) => baseName(name).trim().toLowerCase();

/**
 * Matches selected photos to items.
 * 1. By the spreadsheet's "Photo File" column (exact filename, case-insensitive; extension may differ).
 * 2. Otherwise by item name ("Masala Dosa.jpg" -> "Masala Dosa").
 * Duplicates and unmatched files are reported instead of guessed.
 */
export function attachImagesByName(draft: MenuDraft, files: File[]) {
  const matches = new Map<string, File>();
  const unmatched: string[] = [], ambiguous: string[] = [], invalid: string[] = [];
  for (const file of files) {
    if (!file.size || !file.type.startsWith('image/')) { invalid.push(file.name); continue; }
    const sameNameFiles = files.filter((f) => fileKey(f.name) === fileKey(file.name));
    if (sameNameFiles.length > 1) { ambiguous.push(file.name); continue; }
    // Exact listed filename wins; fall back to the same name with another extension.
    let items = draft.items.filter((i) => i.photo_file && fileKey(i.photo_file) === fileKey(file.name));
    if (!items.length) items = draft.items.filter((i) => i.photo_file && normalizeName(stripExtension(baseName(i.photo_file))) === normalizeName(stripExtension(file.name)));
    if (!items.length) {
      const stem = normalizeName(stripExtension(file.name));
      if (files.filter((f) => normalizeName(stripExtension(f.name)) === stem).length > 1) { ambiguous.push(file.name); continue; }
      items = draft.items.filter((i) => !i.photo_file && normalizeName(i.name) === stem);
    }
    if (items.length > 1) { ambiguous.push(file.name); continue; }
    if (!items.length) { unmatched.push(file.name); continue; }
    matches.set(items[0].tempId, file);
  }
  const attached = draft.items.map((item) => matches.has(item.tempId) ? { ...item, img_id: matches.get(item.tempId)! } : item);
  const missing = attached.filter((i) => !i.img_id).length;
  return { draft: { ...draft, items: attached }, matched: matches.size, unmatched, ambiguous, invalid, missing };
}
