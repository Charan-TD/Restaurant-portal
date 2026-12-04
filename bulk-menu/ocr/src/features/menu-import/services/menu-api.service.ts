import type { MenuItem } from '../models/menu.types';
import { buildMenuItemFormData, type MultipartOptions } from './backend-mapper.service';

export const MENU_ITEMS_PATH = '/api/v1/menu-items';
export type ItemSubmissionResult = { status: 'success' | 'failed' | 'uncertain'; message: string };
export type SubmissionRecord = ItemSubmissionResult & { itemId: string; mode: 'mock' | 'live' };
export type SubmissionLedger = Record<string, SubmissionRecord>;
export interface MenuBackendService {
  mode: 'mock' | 'live'; options: MultipartOptions;
  submit: (item: MenuItem, signal?: AbortSignal) => Promise<ItemSubmissionResult>;
}
export type LiveBackendConfig = {
  baseUrl: string;
  authHeaderName: string;
  authHeaderValue: string;
  multipart: MultipartOptions;
  // Must implement the confirmed API response contract. No assumed response shape.
  confirmCreated: (response: Response, body: unknown) => boolean;
};
function backendMessage(body: unknown, fallback: string): string {
  if (typeof body === 'string' && body.trim()) return body.slice(0, 2000);
  if (body && typeof body === 'object') {
    const object = body as Record<string, unknown>;
    return [object.message, object.error, object.errors].filter((v) => v !== undefined).map((v) => typeof v === 'string' ? v : JSON.stringify(v)).join(' · ').slice(0, 2000) || fallback;
  }
  return fallback;
}
export function createBackendService(config: LiveBackendConfig): MenuBackendService {
  const base = new URL(config.baseUrl);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash || base.pathname !== '/') throw new Error('API base URL must be an HTTP(S) origin, such as https://api.example.com.');
  if (!config.authHeaderName.trim() || !config.authHeaderValue.trim() || ['content-type', 'content-length'].includes(config.authHeaderName.trim().toLowerCase())) throw new Error('Provide a valid authentication header; multipart Content-Type is set by the browser.');
  const headers = new Headers({ [config.authHeaderName.trim()]: config.authHeaderValue });
  const endpoint = new URL(MENU_ITEMS_PATH, base).href;
  return { mode: 'live', options: config.multipart, async submit(item, signal) {
    let body: FormData;
    try { body = buildMenuItemFormData(item, config.multipart); }
    catch (cause) { return { status: 'failed', message: cause instanceof Error ? cause.message : 'Request validation failed; no request sent.' }; }
    let response: Response;
    try { response = await fetch(endpoint, { method: 'POST', headers, body, signal, redirect: 'error' }); }
    catch { return { status: 'uncertain', message: 'No confirmed response. The item may have been created. Check the backend before any manual retry.' }; }
    let responseBody: unknown;
    try { const text = await response.text(); try { responseBody = JSON.parse(text); } catch { responseBody = text; } }
    catch { return { status: 'uncertain', message: 'The response could not be read. Creation status is unknown; reconcile with the backend.' }; }
    if (!response.ok) return {
      status: response.status >= 500 || [408, 409].includes(response.status) ? 'uncertain' : 'failed',
      message: backendMessage(responseBody, `Backend returned HTTP ${response.status}.`),
    };
    try {
      return config.confirmCreated(response, responseBody)
        ? { status: 'success', message: backendMessage(responseBody, 'Creation confirmed by the configured API response contract.') }
        : { status: 'uncertain', message: backendMessage(responseBody, 'Response did not confirm creation. Check the backend before retrying.') };
    } catch { return { status: 'uncertain', message: 'The configured response decoder failed; creation is unconfirmed.' }; }
  } };
}
// Completely local mock. Omission-as-null is this mock's contract only.
export function createMockBackendService(failItemId?: string): MenuBackendService {
  return { mode: 'mock', options: { nullDiscountEncoding: 'omit' }, async submit(item) {
    buildMenuItemFormData(item, { nullDiscountEncoding: 'omit' });
    return item.tempId === failItemId ? { status: 'failed', message: 'Mock rejection: demonstration failure. No request was sent.' }
      : { status: 'success', message: 'Mock creation only. No request was sent or backend item saved.' };
  } };
}
export function ledgerKey(mode: 'mock' | 'live', itemId: string) { return `${mode}:${itemId}`; }
export async function submitSequentially(items: MenuItem[], service: MenuBackendService, ledger: SubmissionLedger,
  onUpdate: (ledger: SubmissionLedger) => void, options: { retryFailed?: boolean; signal?: AbortSignal } = {}): Promise<SubmissionLedger> {
  let current = { ...ledger };
  if (items.some((item) => current[ledgerKey(service.mode, item.tempId)]?.status === 'uncertain')) return current;
  for (const item of items) {
    if (options.signal?.aborted) break;
    const key = ledgerKey(service.mode, item.tempId);
    const previous = current[key];
    // Successful and uncertain requests are never retried. A failure requires an
    // explicit retry action; initial submission only sends never-attempted items.
    if (previous && !(options.retryFailed && previous.status === 'failed')) continue;
    if (options.retryFailed && !previous) continue;
    // Persist an uncertain outcome before sending: if the page closes mid-request,
    // restoring the menu must not blindly create the same item again.
    current = { ...current, [key]: { itemId: item.tempId, mode: service.mode, status: 'uncertain', message: 'Request started but no final result was recorded. Check creation status before retrying if this page was interrupted.' } };
    onUpdate(current);
    let result: ItemSubmissionResult;
    try { result = await service.submit(item, options.signal); }
    catch (cause) { result = { status: service.mode === 'live' ? 'uncertain' : 'failed', message: cause instanceof Error ? cause.message : 'Submission did not complete.' }; }
    current = { ...current, [key]: { ...result, itemId: item.tempId, mode: service.mode } };
    onUpdate(current);
    if (result.status === 'uncertain') break;
  }
  return current;
}
