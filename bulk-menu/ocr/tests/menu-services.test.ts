import { afterEach, describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { readFileSync } from 'node:fs';
import { parseSpreadsheet } from '../src/features/menu-import/services/excel-parser.service';
import { mappingErrors, suggestMapping } from '../src/features/menu-import/services/column-mapper.service';
import { normalizeMenu, parsePrice } from '../src/features/menu-import/services/menu-normalizer.service';
import { validateDraft, validateItem } from '../src/features/menu-import/models/menu.schema';
import { buildMenuItemFormData, normalizedItemJSON, previewMenuItemFields } from '../src/features/menu-import/services/backend-mapper.service';
import { moveItems, reorderItem, renameCategory, renameSubcategory, bulkEditItems } from '../src/features/menu-import/services/draft-operations';
import { createBackendService, createMockBackendService, ledgerKey, submitSequentially, type SubmissionLedger, type MenuBackendService } from '../src/features/menu-import/services/menu-api.service';
import { emptyMenuItem, type MenuDraft, type MenuItem } from '../src/features/menu-import/models/menu.types';

afterEach(() => vi.restoreAllMocks());
function fixture(filename: string) {
  const bytes = readFileSync(`public/samples/${filename}`);
  return parseSpreadsheet(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, filename);
}
function item(overrides: Partial<MenuItem> = {}): MenuItem {
  return { ...emptyMenuItem(), name: 'Idli', category: 'Breakfast', total_price: 40, preparation_time_minutes: 10, img_id: new File(['image'], 'idli.png', { type: 'image/png' }), ...overrides };
}
function draft(items = [item()]): MenuDraft {
  return { items, categories: [{ id: 'breakfast', name: 'Breakfast', subcategories: [{ id: 'steamed', name: 'Steamed' }] }, { id: 'rice', name: 'Rice', subcategories: [] }] };
}
const multipart = { nullDiscountEncoding: 'omit' as const };
describe('spreadsheet parsing and mapping', () => {
  it('reads multiple Excel worksheets and preserves original types and row numbers', () => {
    const book = fixture('menu-vendor-a.xlsx');
    expect(book.sheets.map((s) => s.name)).toEqual(['Vendor A', 'Vendor B']);
    expect(book.sheets[0].rows[1].sourceRow).toBe(2);
    expect(book.sheets[0].rows[1].values.slice(0, 2)).toEqual(['Plain Dosa', 60]);
    expect(book.sheets[1].rows[1].values[1]).toBe('₹60');
  });
  it.each(['menu-vendor-b.csv', 'menu-semicolon.csv', 'menu-tab.csv', 'menu-legacy.xls'])('reads %s without merging columns', (name) => {
    const book = fixture(name);
    expect(book.sheets[0].rows[0].values).toHaveLength(13);
    expect(book.sheets[0].rows).toHaveLength(23);
  });
  it('rejects unsupported, empty, corrupt, and cell-empty files', () => {
    expect(() => parseSpreadsheet(new ArrayBuffer(0), 'empty.csv')).toThrow('empty');
    expect(() => parseSpreadsheet(new ArrayBuffer(10), 'file.pdf')).toThrow('Choose');
    expect(() => parseSpreadsheet(new TextEncoder().encode('broken').buffer, 'bad.xlsx')).toThrow('could not be read');
    const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([]), 'Empty');
    expect(() => parseSpreadsheet(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), 'empty.xlsx')).toThrow('No usable');
  });
  it('maps different headings to actual backend field names and permits vendor entry for unmapped fields', () => {
    const mapping = suggestMapping(['Group', 'Notes', 'Rate', 'Food', 'Prep Time', 'Available', 'Food Type']);
    expect(mapping).toMatchObject({ name: 3, total_price: 2, category: 0, description: 1, preparation_time_minutes: 4, owner_is_available: 5, food_served: 6, sub_category: null });
    expect(mappingErrors(suggestMapping([]))).toEqual([]);
    expect(mappingErrors({ ...mapping, total_price: 3 })).toHaveLength(1);
  });
  it('retains malformed values and non-empty rows without inventing preparation time or images', () => {
    const sheet = { name: 'Menu', rows: [
      { sourceRow: 4, values: ['Food', 'Rate', 'Group', 'Subgroup', 'Available', 'Addons'] },
      { sourceRow: 5, values: ['Idli', '₹40', 'Breakfast', 'Steamed', 'yes', '["existing-id"]'] },
      { sourceRow: 6, values: [null, null, null] },
      { sourceRow: 7, values: ['Bad', 'oops', '', 'Orphan', 'sometimes', 'not-json'] },
    ] };
    const original = structuredClone(sheet);
    const normalized = normalizeMenu(sheet, 4, suggestMapping(sheet.rows[0].values));
    expect(normalized.items).toHaveLength(2);
    expect(normalized.items[0]).toMatchObject({ sourceRow: 5, total_price: 40, category: 'Breakfast', sub_category: 'Steamed', preparation_time_minutes: null, img_id: null, owner_is_available: true, addons: ['existing-id'] });
    expect(normalized.items[1]).toMatchObject({ sourceRow: 7, total_price: null, category: '', sub_category: 'Orphan', addons: 'not-json', owner_is_available: 'sometimes' });
    expect(validateDraft(normalized).some((i) => i.sourceRow === 7)).toBe(true);
    expect(sheet).toEqual(original);
  });
  it.each([['₹40', 40], ['$1,250.50', 1250.5], [0, 0], [-5, -5], ['', null], [true, null], ['free', null], ['12,50', null], ['Infinity', null]])('parses price %s conservatively', (value, expected) => expect(parsePrice(value)).toBe(expected));
  it('reads UTF-8 CSV currency symbols without a BOM and retains precision errors', () => {
    const sheet = parseSpreadsheet(new TextEncoder().encode('Food,Rate,Group,Prep Time\nIdli,₹40.999,Breakfast,$10').buffer, 'menu.csv').sheets[0];
    const normalized = normalizeMenu(sheet, 1, suggestMapping(sheet.rows[0].values));
    expect(normalized.items[0].total_price).toBe(40.999);
    expect(normalized.items[0].preparation_time_minutes).toBeNull();
    expect(validateItem(normalized.items[0]).some((i) => i.message.includes('two decimal'))).toBe(true);
  });
});
describe('exact API validation', () => {
  it('requires name, category, price, and positive integer preparation time (photo is optional for now)', () => {
    const issues = validateItem(emptyMenuItem());
    expect(new Set(issues.map((i) => i.field))).toEqual(new Set(['name', 'category', 'total_price', 'preparation_time_minutes']));
    expect(validateItem(item())).toEqual([]);
  });
  it.each([null, -1, 1.001, 1.0000000000000002, Infinity, NaN])('rejects invalid total_price %s without rounding', (price) => expect(validateItem(item({ total_price: price })).some((i) => i.field === 'total_price')).toBe(true));
  it.each([0, 0.01, 1.1, 123.45])('accepts valid total_price %s', (price) => expect(validateItem(item({ total_price: price }))).toEqual([]));
  it.each([0, -1, 1.5, null])('rejects invalid preparation time %s', (minutes) => expect(validateItem(item({ preparation_time_minutes: minutes })).some((i) => i.field === 'preparation_time_minutes')).toBe(true));
  it('allows no photo, but rejects empty and non-image attachments', () => {
    expect(validateItem(item({ img_id: null }))).toEqual([]);
    for (const image of [new File([], 'empty.png', { type: 'image/png' }), new File(['x'], 'menu.txt', { type: 'text/plain' })]) expect(validateItem(item({ img_id: image })).some((i) => i.field === 'img_id')).toBe(true);
  });
  it.each([
    [{ discount_type: 'percent', disc_percent: 100, flat_amount: 0 }, true],
    [{ discount_type: 'percent', disc_percent: 0, flat_amount: 0 }, true],
    [{ discount_type: 'percent', disc_percent: 101 }, false],
    [{ discount_type: 'percent', disc_percent: -1 }, false],
    [{ discount_type: 'percent', flat_amount: 1 }, false],
    [{ discount_type: 'flat', flat_amount: 40, disc_percent: 0 }, true],
    [{ discount_type: 'flat', flat_amount: 41 }, false],
    [{ discount_type: 'flat', flat_amount: -1 }, false],
    [{ discount_type: 'flat', disc_percent: 1 }, false],
    [{ discount_type: null, disc_percent: 0, flat_amount: 0 }, true],
    [{ discount_type: null, disc_percent: 1 }, false],
    [{ discount_type: null, flat_amount: 1 }, false],
    [{ discount_type: 'null' }, false],
    [{ discount_type: 'unknown' }, false],
  ] as [Partial<MenuItem>, boolean][])('validates discount combination %j', (discount, valid) => expect(validateItem(item(discount)).length === 0).toBe(valid));
  it('checks enums and optional arrays without deleting malformed records', () => {
    expect(validateItem(item({ owner_is_available: false, food_served: 'non_veg', addons: ['known-id', 2], qty_types: [{ qty_type: 'Large', price: 80 }] }))).toEqual([]);
    for (const overrides of [{ food_served: 'fish' }, { owner_is_available: 'yes' }, { addons: 'bad' }, { addons: [{}] }, { qty_types: [{ qty_type: '', price: 'wrong' }] }, { qty_types: [{ qty_type: 'Large', price: 80, tax_rate: 10 }] }]) expect(validateItem(item(overrides)).length).toBeGreaterThan(0);
    const duplicate = item({ name: ' IDLI ' });
    expect(validateDraft(draft([item(), duplicate])).filter((i) => i.message.includes('Duplicate'))).toHaveLength(2);
  });
});
describe('multipart conversion', () => {
  it('builds exactly supported fields, preserves File, serializes arrays and false, and never sends metadata/excluded fields', () => {
    const source = item({ description: 'Steamed rice cakes', sub_category: 'Steamed', owner_is_available: false, food_served: 'veg', addons: ['existing-addon'], qty_types: [{ qty_type: 'Large', price: 60 }], discount_type: 'percent', disc_percent: 10 });
    Object.assign(source, { restaurant_id: 42, tax_rate: 5, quantity: 1, low_stock_threshold: 5, admin_is_available: true, admin_item_inactive_reason: 'x' });
    const form = buildMenuItemFormData(source);
    expect(Object.fromEntries([...form.entries()].filter(([key]) => key !== 'img_id'))).toEqual({ name: 'Idli', category: 'Breakfast', total_price: '40', preparation_time_minutes: '10', description: 'Steamed rice cakes', sub_category: 'Steamed', owner_is_available: 'false', food_served: 'veg', discount_type: 'percent', disc_percent: '10', flat_amount: '0', addons: '["existing-addon"]', qty_types: '[{"qty_type":"Large","price":60}]' });
    expect(form.get('img_id')).toBeInstanceOf(File);
    expect((form.get('img_id') as File).name).toBe('idli.png');
    for (const field of ['restaurant_id', 'tax_rate', 'quantity', 'low_stock_threshold', 'admin_is_available', 'admin_item_inactive_reason', 'tempId', 'rawValues']) expect(form.has(field)).toBe(false);
  });
  it('blocks unconfirmed null handling and supports only explicitly configured parser representations', () => {
    expect(() => buildMenuItemFormData(item())).toThrow('Confirm');
    const omitted = buildMenuItemFormData(item(), multipart);
    expect(omitted.has('discount_type')).toBe(false);
    const empty = buildMenuItemFormData(item(), { nullDiscountEncoding: 'empty' });
    expect(empty.get('discount_type')).toBe('');
    expect([...empty.values()]).not.toContain('null');
    expect(buildMenuItemFormData(item({ img_id: null }), multipart).has('img_id')).toBe(false);
  });
  it('previews missing images and null handling, excludes Files from debug JSON', () => {
    const source = item({ img_id: null });
    expect(previewMenuItemFields(source).find((i) => i.name === 'img_id')?.value).toContain('no photo');
    expect(previewMenuItemFields(source).find((i) => i.name === 'discount_type')?.type).toBe('unconfirmed');
    const debug = normalizedItemJSON(item());
    expect(debug).not.toHaveProperty('img_id');
    expect(debug).not.toHaveProperty('tempId');
  });
});
describe('category strings and bulk editing', () => {
  it('moves single/multiple items, renames categories/subcategories, and reflects names in FormData', () => {
    const first = item(), second = item({ name: 'Dosa' }); const original = draft([first, second]);
    let edited = moveItems(original, [first.tempId, second.tempId], 'breakfast', 'steamed');
    edited = renameCategory(edited, 'breakfast', 'Morning');
    edited = renameSubcategory(edited, 'breakfast', 'steamed', 'Fresh');
    for (const record of edited.items) {
      const form = buildMenuItemFormData(record, multipart);
      expect(form.get('category')).toBe('Morning'); expect(form.get('sub_category')).toBe('Fresh');
    }
    const moved = moveItems(edited, [first.tempId], 'rice');
    expect(moved.items.find((i) => i.tempId === first.tempId)).toMatchObject({ category: 'Rice', sub_category: '' });
    expect(moveItems(edited, [first.tempId], 'missing')).toBe(edited);
    expect(original.items[0].category).toBe('Breakfast');
  });
  it('reorders items and bulk-edits only the selection without dropping images', () => {
    const [a, b] = [item(), item({ name: 'Dosa' })]; const original = draft([a, b]);
    expect(reorderItem(original, a.tempId, b.tempId).items.map((i) => i.name)).toEqual(['Dosa', 'Idli']);
    const changed = bulkEditItems(original, [a.tempId], { preparation_time_minutes: 20, owner_is_available: false });
    expect(changed.items[0]).toMatchObject({ preparation_time_minutes: 20, owner_is_available: false, img_id: a.img_id });
    expect(changed.items[1].preparation_time_minutes).toBe(10);
  });
});
describe('authenticated individual requests and retry tracking', () => {
  const config = { baseUrl: 'https://mock.invalid', authHeaderName: 'Authorization', authHeaderValue: 'Test mock-token', multipart, confirmCreated: (response: Response, body: unknown) => response.status === 201 && (body as { created?: boolean })?.created === true };
  it('uses POST to the specified path with auth, one FormData, and browser-generated Content-Type', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"created":true}', { status: 201 }));
    const result = await createBackendService(config).submit(item());
    expect(result.status).toBe('success');
    const [url, request] = fetcher.mock.calls[0];
    expect(url).toBe('https://mock.invalid/api/v1/menu-items');
    expect(request?.method).toBe('POST'); expect(request?.body).toBeInstanceOf(FormData);
    expect(new Headers(request?.headers).get('Authorization')).toBe('Test mock-token');
    expect(new Headers(request?.headers).has('Content-Type')).toBe(false);
  });
  it('reports backend validation errors and treats unconfirmed success, 5xx, and network failure as uncertain', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch'); const service = createBackendService(config);
    fetcher.mockResolvedValueOnce(new Response('{"message":"Bad image","errors":{"img_id":"unsupported"}}', { status: 422 }));
    expect(await service.submit(item())).toMatchObject({ status: 'failed', message: expect.stringContaining('Bad image') });
    fetcher.mockResolvedValueOnce(new Response('{}', { status: 200 })); expect((await service.submit(item())).status).toBe('uncertain');
    fetcher.mockResolvedValueOnce(new Response('server error', { status: 500 })); expect((await service.submit(item())).status).toBe('uncertain');
    fetcher.mockRejectedValueOnce(new Error('network down')); expect((await service.submit(item())).status).toBe('uncertain');
    expect((await service.submit(item({ img_id: null }))).status).toBe('failed');
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it('sends sequentially, tracks partial failure, never auto-retries, and skips successful items in an explicit retry', async () => {
    const records = [item(), item({ name: 'Dosa' }), item({ name: 'Vada' })];
    let active = 0, maxActive = 0;
    const service: MenuBackendService = { mode: 'mock', options: multipart, submit: vi.fn(async (record) => { active++; maxActive = Math.max(maxActive, active); await Promise.resolve(); active--; return record === records[1] ? { status: 'failed', message: 'mock reject' } : { status: 'success', message: 'mock created' }; }) };
    let ledger: SubmissionLedger = {};
    const update = (next: SubmissionLedger) => { ledger = next; };
    ledger = await submitSequentially(records, service, ledger, update);
    expect(maxActive).toBe(1); expect(service.submit).toHaveBeenCalledTimes(3);
    await submitSequentially(records, service, ledger, update); expect(service.submit).toHaveBeenCalledTimes(3);
    const retry = createMockBackendService(); const spy = vi.spyOn(retry, 'submit');
    ledger = await submitSequentially(records, retry, ledger, update, { retryFailed: true });
    expect(spy).toHaveBeenCalledTimes(1); expect(spy.mock.calls[0][0].tempId).toBe(records[1].tempId);
    expect(Object.values(ledger).every((r) => r.status === 'success')).toBe(true);
    expect(ledger[ledgerKey('mock', records[0].tempId)]).toBeDefined();
    expect(ledger[ledgerKey('live', records[0].tempId)]).toBeUndefined();
  });
  it('pauses on an uncertain request and will not retry it or continue automatically', async () => {
    const records = [item(), item({ name: 'Dosa' })];
    const service: MenuBackendService = { mode: 'live', options: multipart, submit: vi.fn(async () => ({ status: 'uncertain', message: 'response lost' })) };
    const ledger = await submitSequentially(records, service, {}, () => {});
    expect(service.submit).toHaveBeenCalledTimes(1);
    await submitSequentially(records.slice(0, 1), service, ledger, () => {}, { retryFailed: true });
    expect(service.submit).toHaveBeenCalledTimes(1);
  });
  it('mock submission never uses fetch and invalid live configuration cannot create requests', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch');
    expect((await createMockBackendService().submit(item())).status).toBe('success');
    expect(fetcher).not.toHaveBeenCalled();
    expect(() => createBackendService({ ...config, baseUrl: 'https://mock.invalid/other' })).toThrow('origin');
    expect(() => createBackendService({ ...config, authHeaderName: 'Content-Type' })).toThrow('authentication');
  });
});
