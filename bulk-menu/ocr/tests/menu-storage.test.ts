import { describe, expect, it } from 'vitest';
import { emptyMenuItem } from '../src/features/menu-import/models/menu.types';
import { suggestMapping } from '../src/features/menu-import/services/column-mapper.service';
import { clearSavedSession, MENU_STORAGE_KEY, restoreSession, serializeSession, type MenuSession } from '../src/features/menu-import/services/menu-storage.service';

function session(): MenuSession {
  const draft = { items: [{ ...emptyMenuItem(), name: 'Idli', category: 'Breakfast', sub_category: 'Steamed', total_price: null, sourceRow: 2, rawValues: ['Idli', 'bad price', 'Breakfast'] }],
    categories: [{ id: 'category', name: 'Breakfast', subcategories: [{ id: 'sub', name: 'Steamed' }] }] };
  return { draft, baseline: structuredClone(draft), workbook: { filename: 'menu.csv', size: 100, sheets: [{ name: 'Menu', rows: [{ sourceRow: 2, values: ['Idli', 'bad price', 'Breakfast'] }] }] },
    sheetIndex: 0, headerRow: 1, mapping: suggestMapping(['Food', 'Rate', 'Group']), ledger: { [`live:${draft.items[0].tempId}`]: { itemId: draft.items[0].tempId, mode: 'live', status: 'success', message: 'Created' } } };
}
describe('local menu storage', () => {
  it('restores edited items, ordering, categories, raw rows, mapping, baseline, and submission history', async () => {
    const original = session();
    original.draft.items[0].name = 'Mini Idli';
    localStorage.setItem(MENU_STORAGE_KEY, serializeSession(original));
    const restored = await restoreSession(localStorage);
    expect(restored?.session).toEqual(original);
    expect(restored?.missingImages).toBe(false);
    expect(restored?.session.baseline?.items[0].name).toBe('Idli');
  });
  it('never serializes File objects, Base64, or authentication settings', async () => {
    const original = session();
    original.draft.items[0].img_id = new File(['private image bytes'], 'photo.png', { type: 'image/png' });
    Object.assign(original, { token: 'secret-token', liveConfig: { authorization: 'secret-token' } });
    const serialized = serializeSession(original);
    expect(serialized).not.toContain('secret-token');
    expect(serialized).not.toContain('private image bytes');
    expect(serialized).not.toContain('base64');
    expect(JSON.parse(serialized).draft.items[0]).not.toHaveProperty('img_id');
    localStorage.setItem(MENU_STORAGE_KEY, serialized);
    // jsdom has no IndexedDB: recover details and flag the unavailable file.
    const restored = await restoreSession(localStorage);
    expect(restored?.session.draft.items[0].img_id).toBeNull();
    expect(restored?.missingImages).toBe(true);
  });
  it('keeps invalid draft rows instead of applying submission validation on restore', async () => {
    const original = session();
    original.draft.items[0].addons = 'invalid JSON from spreadsheet';
    localStorage.setItem(MENU_STORAGE_KEY, serializeSession(original));
    const restored = await restoreSession(localStorage);
    expect(restored?.session.draft.items[0]).toMatchObject({ total_price: null, preparation_time_minutes: null, addons: 'invalid JSON from spreadsheet' });
  });
  it('reports corrupt or unsupported saved data without deleting the original record', async () => {
    localStorage.setItem(MENU_STORAGE_KEY, '{broken');
    await expect(restoreSession(localStorage)).rejects.toThrow();
    expect(localStorage.getItem(MENU_STORAGE_KEY)).toBe('{broken');
    localStorage.setItem(MENU_STORAGE_KEY, '{"version":99}');
    await expect(restoreSession(localStorage)).rejects.toThrow('unsupported version');
  });
  it('handles unavailable storage and clears only this app’s saved menu', async () => {
    await expect(restoreSession({ getItem: () => { throw new Error('Storage blocked'); } })).rejects.toThrow('Storage blocked');
    localStorage.setItem('unrelated-key', 'keep');
    localStorage.setItem(MENU_STORAGE_KEY, serializeSession(session()));
    await clearSavedSession(localStorage);
    expect(await restoreSession(localStorage)).toBeNull();
    expect(localStorage.getItem('unrelated-key')).toBe('keep');
  });
});
