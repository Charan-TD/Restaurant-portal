'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ColumnMapping, MenuDraft, RawWorkbook } from '../models/menu.types';
import { parseSpreadsheet } from '../services/excel-parser.service';
import { suggestMapping, mappingErrors } from '../services/column-mapper.service';
import { normalizeMenu } from '../services/menu-normalizer.service';
import { validateDraft } from '../models/menu.schema';
import { clearSavedSession, MENU_STORAGE_KEY, restoreSession, saveSessionImages, serializeSession } from '../services/menu-storage.service';
import type { SubmissionLedger } from '../services/menu-api.service';
import { detectSheet, detectWorkbook } from '../services/auto-import.service';
import { columnLetter, inferColumns } from '../services/column-inference.service';

export function useMenuImport() {
  const [step, setStep] = useState(0);
  const [workbook, setWorkbook] = useState<RawWorkbook | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerRow, setHeaderRow] = useState(1);
  const [mapping, setMapping] = useState<ColumnMapping>(suggestMapping([]));
  const [draft, setDraft] = useState<MenuDraft>({ items: [], categories: [] });
  const [baseline, setBaseline] = useState<MenuDraft | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [ledger, setLedger] = useState<SubmissionLedger>({});
  const [ready, setReady] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [storageNotice, setStorageNotice] = useState('Loading saved menu…');
  const [storageWarning, setStorageWarning] = useState(false);
  const [recoveryWarning, setRecoveryWarning] = useState('');
  const saveGeneration = useRef(0);
  const sheet = workbook?.sheets[sheetIndex];
  const issues = useMemo(() => validateDraft(draft), [draft]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const restored = await restoreSession(window.localStorage);
        if (!active) return;
        if (restored) {
          const saved = restored.session;
          setDraft(saved.draft); setBaseline(saved.baseline); setWorkbook(saved.workbook);
          setSheetIndex(saved.sheetIndex); setHeaderRow(saved.headerRow); setMapping(saved.mapping); setLedger(saved.ledger);
          setStep(saved.baseline ? 2 : 0);
          setStorageNotice(restored.missingImages ? 'Menu restored, but some images could not be recovered. Reattach missing images before submission.' : 'Saved menu restored on this device.');
          setStorageWarning(restored.missingImages);
          if (restored.missingImages) setRecoveryWarning('Some saved images could not be restored. Reattach missing images before submitting these items.');
        } else setStorageNotice('Changes will be saved on this device.');
      } catch {
        if (!active) return;
        setStorageBlocked(true); setStorageWarning(true);
        setStorageNotice('Saved menu could not be loaded. Import a new file to replace it, or clear the saved menu.');
      } finally { if (active) setReady(true); }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready || storageBlocked) return;
    const generation = ++saveGeneration.current;
    const session = { draft, baseline, workbook, sheetIndex, headerRow, mapping, ledger };
    try { window.localStorage.setItem(MENU_STORAGE_KEY, serializeSession(session)); }
    catch {
      queueMicrotask(() => {
        if (generation !== saveGeneration.current) return;
        setStorageWarning(true);
        setStorageNotice('Changes could not be saved locally. Browser storage may be full or disabled. Keep this page open until you export or free up storage.');
      });
      return;
    }
    saveSessionImages(session).then(() => {
      if (generation !== saveGeneration.current) return;
      setStorageWarning(false); setStorageNotice('Menu saved on this device.');
    }).catch(() => {
      if (generation !== saveGeneration.current) return;
      setStorageWarning(true); setStorageNotice('Item details saved locally, but images could not be saved. Reattach missing images after refresh.');
    });
  }, [ready, storageBlocked, draft, baseline, workbook, sheetIndex, headerRow, mapping, ledger]);

  async function upload(file: File) {
    if (loading) return;
    setLoading(true); setError('');
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('For this local proof of concept, choose a file smaller than 20 MB.');
      const parsed = parseSpreadsheet(await file.arrayBuffer(), file.name, file.size);
      setWorkbook(parsed);
      chooseSheet(parsed, detectWorkbook(parsed).sheetIndex);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not read this file.'); }
    finally { setLoading(false); }
  }
  function chooseSheet(book: RawWorkbook, index: number) {
    const detection = detectSheet(book.sheets[index], index);
    setSheetIndex(index);
    setHeaderRow(detection.headerRow);
    setMapping(detection.mapping);
    if (detection.automatic && detection.records > 0) {
      const normalized = normalizeMenu(book.sheets[index], detection.headerRow, detection.mapping);
      setDraft(normalized); setBaseline(structuredClone(normalized)); setError(''); setStep(2);
    } else {
      setDraft({ items: [], categories: [] }); setBaseline(null); setError(detection.notes.join(' ') || 'We could not confidently match the item name and price columns. Confirm the columns below once for this file.'); setStep(1);
    }
    setStorageBlocked(false);
    setRecoveryWarning('');
  }
  function changeHeader(row: number) {
    setHeaderRow(row);
    if (!sheet) return;
    const headings = sheet.rows.find((r) => r.sourceRow === row)?.values ?? [];
    setMapping(inferColumns(sheet.rows.filter((r) => r.sourceRow > row), suggestMapping(headings), columnLetter).mapping);
  }
  function extract() {
    const errors = mappingErrors(mapping);
    if (errors.length) { setError(errors.join(' ')); return; }
    if (!sheet) return;
    const normalized = normalizeMenu(sheet, headerRow, mapping);
    if (!normalized.items.length) { setError('No menu records were found after the selected header row. Choose another sheet or header row.'); return; }
    setDraft(normalized); setBaseline(structuredClone(normalized)); setError(''); setStep(2);
  }
  return {
    step, setStep, workbook, sheetIndex, sheet, headerRow, mapping, setMapping,
    draft, setDraft, baseline, issues, error, setError, loading, upload, extract, changeHeader,
    chooseSheet: (index: number) => { if (workbook) chooseSheet(workbook, index); },
    reset: () => { if (baseline) setDraft(structuredClone(baseline)); },
    ledger, setLedger: (next: SubmissionLedger) => {
      setLedger(next);
      // Save outcomes synchronously, including the pre-request uncertain record,
      // so an interrupted request is not treated as unsent after a refresh.
      if (!ready || storageBlocked) return;
      try { window.localStorage.setItem(MENU_STORAGE_KEY, serializeSession({ draft, baseline, workbook, sheetIndex, headerRow, mapping, ledger: next })); }
      catch { setStorageWarning(true); setStorageNotice('Submission history could not be saved locally. Reconcile results before refreshing.'); }
    }, ready, storageNotice, storageWarning, recoveryWarning,
    clearSaved: async () => {
      ++saveGeneration.current; setStorageBlocked(true);
      try {
        await clearSavedSession(window.localStorage);
        setDraft({ items: [], categories: [] }); setBaseline(null); setWorkbook(null); setSheetIndex(0); setHeaderRow(1);
        setMapping(suggestMapping([])); setLedger({}); setStep(0); setError(''); setStorageBlocked(false);
        setRecoveryWarning('');
        setStorageWarning(false); setStorageNotice('Saved menu cleared.');
      } catch { setStorageWarning(true); setStorageNotice('Saved menu could not be fully cleared. Check browser storage permissions and try again.'); }
    },
  };
}
