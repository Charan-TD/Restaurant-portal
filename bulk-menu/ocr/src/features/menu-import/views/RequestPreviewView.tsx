'use client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Checkbox, Chip, FormControlLabel, IconButton, LinearProgress, MenuItem as Option, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import type { MenuDraft } from '../models/menu.types';
import { validateDraft } from '../models/menu.schema';
import { normalizedItemJSON, previewMenuItemFields, type NullDiscountEncoding } from '../services/backend-mapper.service';
import { createBackendService, createMockBackendService, ledgerKey, MENU_ITEMS_PATH, submitSequentially, type MenuBackendService, type SubmissionLedger } from '../services/menu-api.service';

export default function RequestPreviewView({ draft, onEdit, onReview, ledger, onLedger, onBusy }: {
  draft: MenuDraft; onEdit: () => void; onReview: () => void; ledger: SubmissionLedger;
  onLedger: (ledger: SubmissionLedger) => void; onBusy: (busy: boolean) => void;
}) {
  const [mode, setMode] = useState<'mock' | 'live'>('mock');
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const [activeId, setActiveId] = useState('');
  const [failId, setFailId] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [headerName, setHeaderName] = useState('');
  const [headerValue, setHeaderValue] = useState('');
  const [nullEncoding, setNullEncoding] = useState<NullDiscountEncoding>('unconfirmed');
  const [successStatus, setSuccessStatus] = useState('');
  const [successPath, setSuccessPath] = useState('');
  const [successValue, setSuccessValue] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [retryConfirmed, setRetryConfirmed] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<'all' | 'attention' | 'done'>('all');
  useEffect(() => () => controller.current?.abort(), []);
  const issues = useMemo(() => validateDraft(draft), [draft]);
  const invalid = new Set(issues.map((i) => i.itemId));
  const validItems = draft.items.filter((i) => !invalid.has(i.tempId));
  const options = { nullDiscountEncoding: mode === 'mock' ? 'omit' as const : nullEncoding };
  const json = useMemo(() => JSON.stringify(draft.items.map(normalizedItemJSON), null, 2), [draft, revision]);
  const records = draft.items.map((i) => ledger[ledgerKey(mode, i.tempId)]).filter(Boolean);
  const created = records.filter((r) => r.status === 'success').length;
  const failed = records.filter((r) => r.status === 'failed').length;
  const uncertain = records.filter((r) => r.status === 'uncertain').length;
  const pendingValid = validItems.filter((i) => !ledger[ledgerKey(mode, i.tempId)]).length;
  const failedValid = validItems.filter((i) => ledger[ledgerKey(mode, i.tempId)]?.status === 'failed').length;
  const remaining = draft.items.length - records.length;

  function configuredService(): MenuBackendService {
    if (mode === 'mock') return createMockBackendService(failId || undefined);
    if (!confirmed) throw new Error('Confirm the authentication, multipart null encoding, and creation response contract first.');
    if (nullEncoding === 'unconfirmed' && validItems.some((i) => i.discount_type === null)) throw new Error('The multipart representation of discount_type=null is still unconfirmed.');
    const status = Number(successStatus);
    if (!/^2\d{2}$/.test(successStatus) || status < 200 || status > 299) throw new Error('Enter the HTTP success status confirmed by the backend contract.');
    let expected: unknown;
    if (successPath.trim()) {
      try { expected = JSON.parse(successValue); } catch { throw new Error('Enter the confirmed response field value as valid JSON, for example true or "created".'); }
    }
    return createBackendService({ baseUrl, authHeaderName: headerName, authHeaderValue: headerValue, multipart: options,
      confirmCreated: (response, body) => {
        if (response.status !== status) return false;
        if (!successPath.trim()) return true;
        let value: unknown = body;
        for (const part of successPath.trim().split('.')) {
          if (!value || typeof value !== 'object' || !Object.hasOwn(value, part)) return false;
          value = (value as Record<string, unknown>)[part];
        }
        return JSON.stringify(value) === JSON.stringify(expected);
      },
    });
  }
  async function submit(retryFailed = false) {
    if (runningRef.current) return;
    setMessage('');
    let service: MenuBackendService;
    try { service = configuredService(); } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Configuration is incomplete.'); return; }
    runningRef.current = true; setRunning(true); onBusy(true);
    controller.current = new AbortController();
    try {
      const wrapped: MenuBackendService = { ...service, submit: async (item, signal) => { setActiveId(item.tempId); return service.submit(item, signal); } };
      await submitSequentially(validItems, wrapped, ledger, onLedger, { retryFailed, signal: controller.current.signal });
    } finally { runningRef.current = false; setRunning(false); setActiveId(''); onBusy(false); setRetryConfirmed(false); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'menu-normalized-debug.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const q = (i: MenuDraft['items'][number]) => ledger[ledgerKey(mode, i.tempId)];
  const shown = draft.items.filter((i) => filter === 'all' || (filter === 'attention' ? invalid.has(i.tempId) || ['failed', 'uncertain'].includes(q(i)?.status ?? '') : q(i)?.status === 'success'));
  const toggle = (id: string) => setOpen((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const statusChip = (item: MenuDraft['items'][number]) => {
    const record = q(item), count = issues.filter((i) => i.itemId === item.tempId).length;
    if (record?.status === 'success') return <Chip size="small" color="success" label={mode === 'mock' ? 'Mock created' : 'Created'} />;
    if (record?.status === 'failed') return <Chip size="small" color="error" label="Failed" />;
    if (record?.status === 'uncertain') return <Chip size="small" color="warning" label="Unconfirmed" />;
    return count ? <Chip size="small" color="warning" label={`${count} to fix`} /> : <Chip size="small" color="success" variant="outlined" label="Ready" />;
  };
  const progress = validItems.length ? Math.round((validItems.filter((i) => q(i)?.status === 'success').length / validItems.length) * 100) : 0;
  return <Stack spacing={2.5}>
    <Box><Typography variant="h5" sx={{ fontWeight: 700 }}>Send to menu</Typography><Typography color="text.secondary">POST {MENU_ITEMS_PATH} · one request per item. Check the summary, then send.</Typography></Box>
    <Card variant="outlined" sx={{ bgcolor: '#fff9f2' }}><CardContent><Stack spacing={2}>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }} aria-label="Submission progress">
        <Chip label={`Total: ${draft.items.length}`} />
        <Chip color="success" label={`${mode === 'mock' ? 'Mock created' : 'Created'}: ${created}`} />
        <Chip color={failed ? 'error' : 'default'} label={`Failed: ${failed}`} /><Chip label={`Remaining: ${remaining}`} />
        <Chip color={invalid.size ? 'warning' : 'default'} label={`Invalid: ${invalid.size}`} />
        {!!uncertain && <Chip color="warning" label={`Unconfirmed: ${uncertain}`} />}
      </Stack>
      {(running || created > 0) && <LinearProgress variant="determinate" value={progress} aria-label="Submission progress bar" />}
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button variant="contained" size="large" disabled={running || !pendingValid || !!uncertain || (mode === 'live' && !confirmed)} onClick={() => submit()}>{mode === 'mock' ? 'Run local mock' : 'Submit valid items'} ({pendingValid})</Button>
        {running && <Button color="error" onClick={() => controller.current?.abort()}>Stop queue</Button>}
        <Typography variant="body2" color="text.secondary">Mode: {mode === 'mock' ? 'Local mock (nothing is sent to Train Dhaba)' : 'Live API'}</Typography>
      </Stack>
      {running && <Typography role="status">{mode === 'mock' ? 'Simulating' : 'Submitting'}: {draft.items.find((i) => i.tempId === activeId)?.name}</Typography>}
      {!!failed && <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <FormControlLabel control={<Checkbox checked={retryConfirmed} disabled={running} onChange={(e) => setRetryConfirmed(e.target.checked)} />} label={mode === 'mock' ? 'Retry the mock failures explicitly' : 'I checked the failed attempts and confirmed retrying will not create duplicates.'} />
        <Button variant="outlined" disabled={running || !retryConfirmed || !failedValid || !!uncertain || (mode === 'live' && !confirmed)} onClick={() => submit(true)}>Retry failed items only ({failedValid})</Button>
      </Stack>}
      {message && <Alert severity="info" role="status">{message}</Alert>}
    </Stack></CardContent></Card>
    {!!invalid.size && <Alert severity="error">{invalid.size} invalid item(s) will not be submitted. Use “Needs attention” below, then return to editing.</Alert>}
    {!!uncertain && !running && <Alert severity="warning">Creation is unconfirmed for {uncertain} item(s). The queue paused. These items are excluded from retries; reconcile them with the backend before continuing.</Alert>}
    {!!created && <Alert severity="info">Successful items are excluded from every retry in this mode, including after returning to edit. Later edits do not update already-created backend records.</Alert>}

    <Accordion variant="outlined" disableGutters><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 600 }}>Submission settings</Typography><Typography color="text.secondary" sx={{ ml: 2 }}>{mode === 'mock' ? 'Local mock' : 'Live API'}</Typography></AccordionSummary>
      <AccordionDetails><Stack spacing={2}>
        <TextField select label="Submission mode" value={mode} disabled={running} onChange={(e) => { setMode(e.target.value as 'mock' | 'live'); setMessage(''); setConfirmed(false); }}>
          <Option value="mock">Local mock — no network requests</Option><Option value="live">Configured live API</Option>
        </TextField>
        {mode === 'mock' ? <>
          <Alert severity="warning">Mock mode simulates individual creations locally. No restaurant token is needed and nothing is saved to Train Dhaba. This mock treats an omitted discount_type as null; that is not an assumption about the real API.</Alert>
          <TextField select label="Simulate a rejection" value={failId} disabled={running} onChange={(e) => setFailId(e.target.value)}>
            <Option value="">No mock failures</Option>{draft.items.map((i) => <Option key={i.tempId} value={i.tempId}>{i.name || `Row ${i.sourceRow}`}</Option>)}
          </TextField>
        </> : <Stack spacing={2}>
          <Alert severity="warning">Enter only confirmed contract settings. Tokens stay in component memory and are never saved locally. Submission history is saved on this browser to keep successful items out of retries. Reconcile previous creations before reimporting or clearing saved data.</Alert>
          <TextField label="API base URL (origin only)" placeholder="https://your-confirmed-api-host" value={baseUrl} disabled={running} onChange={(e) => { setBaseUrl(e.target.value); setConfirmed(false); }} />
          <TextField label="Authentication header name" value={headerName} disabled={running} onChange={(e) => { setHeaderName(e.target.value); setConfirmed(false); }} />
          <TextField label="Complete authentication header value" type="password" autoComplete="off" value={headerValue} disabled={running} onChange={(e) => { setHeaderValue(e.target.value); setConfirmed(false); }} helperText="Include the exact token scheme required by the backend. No scheme is assumed." />
          <TextField select label="Confirmed null-discount encoding" value={nullEncoding} disabled={running} onChange={(e) => { setNullEncoding(e.target.value as NullDiscountEncoding); setConfirmed(false); }}>
            <Option value="unconfirmed">Unconfirmed — blocks requests with null discounts</Option><Option value="omit">Omit discount_type (backend confirmed omission = null)</Option><Option value="empty">Empty string (backend confirmed empty = null)</Option>
          </TextField>
          <TextField label="Confirmed creation HTTP status" value={successStatus} disabled={running} onChange={(e) => { setSuccessStatus(e.target.value); setConfirmed(false); }} helperText="No status is preselected. Use the status that confirms creation in the actual contract." />
          <TextField label="Creation response JSON field path (if required)" value={successPath} disabled={running} onChange={(e) => { setSuccessPath(e.target.value); setConfirmed(false); }} helperText="Dot path supported. Leave blank only if the confirmed HTTP status alone guarantees creation." />
          {successPath && <TextField label="Confirmed response field value (JSON)" value={successValue} disabled={running} onChange={(e) => { setSuccessValue(e.target.value); setConfirmed(false); }} />}
          <FormControlLabel control={<Checkbox checked={confirmed} disabled={running} onChange={(e) => setConfirmed(e.target.checked)} />} label="I verified these authentication, null-discount, and creation-confirmation settings against the backend contract." />
        </Stack>}
      </Stack></AccordionDetails></Accordion>

    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Items ({shown.length})</Typography>
      <ToggleButtonGroup exclusive size="small" value={filter} aria-label="Filter items" onChange={(_, v) => { if (v) setFilter(v); }}>
        <ToggleButton value="all">All</ToggleButton><ToggleButton value="attention">Needs attention ({invalid.size})</ToggleButton><ToggleButton value="done">Created ({created})</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
    <Box role="region" aria-label="Items to send" tabIndex={0} sx={{ overflow: 'auto', maxHeight: 620, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
      <table className="raw-table" style={{ minWidth: 820 }}>
        <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}><tr><th>#</th><th>Item</th><th>Category</th><th>Price</th><th>Prep</th><th>Type</th><th>Photo</th><th>Status</th><th>Fields</th></tr></thead>
        <tbody>
          {shown.map((item, index) => {
            const errors = issues.filter((i) => i.itemId === item.tempId), record = q(item), isOpen = open.has(item.tempId);
            return <Fragment key={item.tempId}>
              <tr style={{ background: errors.length ? '#fff3ef' : undefined }}>
                <td>{item.sourceRow ?? index + 1}</td>
                <td><Typography variant="body2" sx={{ fontWeight: 600 }}>{item.name || '(Missing name)'}</Typography>
                  {errors.map((error, i) => <Typography key={i} color="error" variant="caption" sx={{ display: 'block' }}>{error.message}</Typography>)}
                  {record && record.status !== 'success' && <Typography color={record.status === 'failed' ? 'error' : 'warning.main'} variant="caption" sx={{ display: 'block' }}>{record.status}: {record.message}</Typography>}</td>
                <td>{item.category || '—'}{item.sub_category && ` / ${item.sub_category}`}</td>
                <td>{item.total_price ?? '—'}</td><td>{item.preparation_time_minutes ? `${item.preparation_time_minutes} min` : '—'}</td>
                <td>{({ veg: 'Veg', non_veg: 'Non-veg', egg: 'Egg' } as Record<string, string>)[item.food_served] ?? '—'}</td>
                <td>{item.img_id ? '✓' : '—'}</td><td>{statusChip(item)}</td>
                <td><IconButton size="small" aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Show'} request fields for ${item.name || `row ${item.sourceRow}`}`} onClick={() => toggle(item.tempId)}>{isOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}</IconButton></td>
              </tr>
              {isOpen && <tr><td colSpan={9} style={{ background: '#faf8f5' }}>
                <table className="raw-table" aria-label={`Multipart fields for ${item.name}`}><thead><tr><th>Field</th><th>Value</th><th>Source type</th></tr></thead>
                  <tbody>{previewMenuItemFields(item, options).map((field) => <tr key={field.name}><th>{field.name}</th><td style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{field.value}</td><td>{field.type}</td></tr>)}</tbody></table>
              </td></tr>}
            </Fragment>;
          })}
          {!shown.length && <tr><td colSpan={9}><Typography color="text.secondary" sx={{ p: 1 }}>No items in this view.</Typography></td></tr>}
        </tbody>
      </table>
    </Box>
    <Stack direction="row" sx={{ gap: 1 }}><Button size="small" onClick={() => setOpen(new Set(shown.map((i) => i.tempId)))}>Expand all fields</Button><Button size="small" onClick={() => setOpen(new Set())}>Collapse all</Button></Stack>

    <Accordion variant="outlined" disableGutters><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 600 }}>Normalized JSON (debug only — images excluded)</Typography></AccordionSummary>
      <AccordionDetails><Stack spacing={1}>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Button disabled={running} onClick={async () => { try { await navigator.clipboard.writeText(json); setMessage('Debug JSON copied.'); } catch { setMessage('Clipboard unavailable. Download the JSON instead.'); } }}>Copy debug JSON</Button>
          <Button disabled={running} onClick={download}>Download debug JSON</Button>
          <Button disabled={running} onClick={() => { setRevision((v) => v + 1); setMessage('Previews rebuilt from the latest draft.'); }}>Rebuild preview</Button>
        </Stack>
        <pre className="json-output" aria-label="Normalized debug JSON" tabIndex={0} style={{ maxHeight: 360, overflow: 'auto' }}>{json}</pre>
      </Stack></AccordionDetails></Accordion>
    <Stack direction="row" sx={{ gap: 2 }}><Button variant="outlined" disabled={running} onClick={onEdit}>Return to editing</Button><Button disabled={running} onClick={onReview}>View validation results</Button></Stack>
  </Stack>;
}
