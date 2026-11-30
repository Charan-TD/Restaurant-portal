'use client';
import { useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Container, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, Step, StepButton, Stepper, TextField, Typography } from '@mui/material';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import { useMenuImport } from './viewmodels/useMenuImport';
import UploadMenuView from './views/UploadMenuView';
import ColumnMappingView from './views/ColumnMappingView';
import OrganizeMenuView from './views/OrganizeMenuView';
import ReviewMenuView from './views/ReviewMenuView';
import RequestPreviewView from './views/RequestPreviewView';

export default function MenuImportApp() {
  const vm = useMenuImport();
  const [pendingStep, setPendingStep] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const steps = [{ index: 0, label: 'Upload Menu' }, ...(vm.step === 1 ? [{ index: 1, label: 'Column setup' }] : []), { index: 2, label: 'Review & edit' }, { index: 3, label: 'Check menu' }, { index: 4, label: 'Request preview' }];
  function navigate(step: number) {
    if (vm.baseline && step < 2 && step !== vm.step) setPendingStep(step);
    else { vm.setError(''); vm.setStep(step); }
  }
  if (!vm.ready) return <Container sx={{ py: 5 }}><Typography role="status">Loading saved menu…</Typography><LinearProgress /></Container>;
  return <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
    <Stack direction="row" sx={{ gap: 1, alignItems: 'center', mb: 3 }}><RestaurantMenuIcon color="primary" /><Typography sx={{ fontWeight: 800 }}>Menu Import Lab</Typography><Typography variant="caption" sx={{ ml: 'auto', color: 'text.secondary' }}>LOCAL PROOF OF CONCEPT</Typography></Stack>
    <Typography variant="h4" component="h1" sx={{ letterSpacing: '-.04em', mb: 1 }}>Spreadsheet in. Organized menu out.</Typography>
    <Typography color="text.secondary" sx={{ mb: 4 }}>Import vendor files, fix the details, and prepare Train Dhaba multipart requests.</Typography>
    <Box sx={{ overflowX: 'auto', mb: 4, pb: 1 }}><Stepper activeStep={steps.findIndex((s) => s.index === vm.step)} nonLinear sx={{ minWidth: 620 }}>
      {steps.map(({ label, index }) => <Step key={label} completed={index < vm.step}><StepButton disabled={submitting || vm.loading || (index === 1 && !vm.workbook) || (index > 1 && !vm.baseline) || (index === 4 && !vm.draft.items.length)} onClick={() => navigate(index)}>{label}</StepButton></Step>)}
    </Stepper></Box>
    {vm.loading && <LinearProgress sx={{ mb: 2 }} />}
    {vm.error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => vm.setError('')}>{vm.error}</Alert>}
    <Alert severity={vm.storageWarning ? 'warning' : 'info'} sx={{ mb: 2 }} role="status">{vm.storageNotice}</Alert>
    {vm.recoveryWarning && <Alert severity="warning" sx={{ mb: 2 }}>{vm.recoveryWarning}</Alert>}
    <Card><CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: 3 } }}>
      {vm.step === 0 && <UploadMenuView workbook={vm.workbook} sheetIndex={vm.sheetIndex} onSheet={vm.chooseSheet} onFile={vm.upload} loading={vm.loading} onNext={() => navigate(1)} />}
      {vm.step === 1 && vm.sheet && <ColumnMappingView sheet={vm.sheet} headerRow={vm.headerRow} onHeader={vm.changeHeader} mapping={vm.mapping} onMapping={vm.setMapping} onExtract={vm.extract} />}
      {vm.step === 2 && <OrganizeMenuView draft={vm.draft} onChange={vm.setDraft} issues={vm.issues} onReview={() => navigate(3)} onReset={vm.reset}
        source={vm.workbook && <Box sx={{ p: 2, bgcolor: '#faf8f5', borderRadius: 2 }}><Typography variant="body2">{vm.workbook.filename} · {vm.sheet?.name} · {vm.headerRow ? `Header row ${vm.headerRow}` : 'No heading row'} · {vm.draft.items.length} records</Typography>
          {vm.draft.items.length > 0 && vm.draft.items.every((item) => !item.name.trim()) && <Alert severity="warning">No item names were found in this draft. <Button onClick={() => vm.chooseSheet(vm.sheetIndex)}>Re-detect this worksheet</Button></Alert>}
          <details><summary>Change sheet or column setup</summary><Stack spacing={2} sx={{ pt: 2 }}>
            <TextField select label="Worksheet to import" value={vm.sheetIndex} onChange={(e) => vm.chooseSheet(Number(e.target.value))} helperText="Changing the worksheet reimports it and replaces current edits.">
              {vm.workbook.sheets.map((sheet, i) => <MenuItem key={i} value={i}>{sheet.name} ({sheet.rows.length} source rows)</MenuItem>)}
            </TextField><Button onClick={() => navigate(1)}>Adjust column mapping</Button>
          </Stack></details></Box>} />}
      {vm.step === 3 && <ReviewMenuView draft={vm.draft} issues={vm.issues} onEdit={() => navigate(2)} onNext={() => navigate(4)} />}
      {vm.step === 4 && <RequestPreviewView draft={vm.draft} onEdit={() => navigate(2)} onReview={() => navigate(3)} ledger={vm.ledger} onLedger={vm.setLedger} onBusy={setSubmitting} />}
    </CardContent></Card>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 1, mt: 3 }}>
      <Typography variant="caption" color="text.secondary">Menu details are saved in local storage on this browser. Image files are kept in browser image storage. No backend connection required.</Typography>
      <Button size="small" disabled={submitting} onClick={() => setClearOpen(true)}>Clear saved menu</Button>
    </Stack>
    <Dialog open={pendingStep !== null} onClose={() => setPendingStep(null)}><DialogTitle>Return to import setup?</DialogTitle><DialogContent>Your draft remains until you extract again or choose a different file or worksheet. Those actions replace the current edits.</DialogContent><DialogActions><Button onClick={() => setPendingStep(null)}>Cancel</Button><Button onClick={() => { vm.setStep(pendingStep ?? 0); vm.setError(''); setPendingStep(null); }}>Continue</Button></DialogActions></Dialog>
    <Dialog open={clearOpen} onClose={() => setClearOpen(false)}><DialogTitle>Clear the saved menu?</DialogTitle><DialogContent>This removes this browser’s menu draft, images, source data, and submission history. It does not delete items from the backend.</DialogContent><DialogActions><Button onClick={() => setClearOpen(false)}>Cancel</Button><Button color="error" onClick={async () => { setClearOpen(false); await vm.clearSaved(); }}>Clear saved data</Button></DialogActions></Dialog>
  </Container>;
}
