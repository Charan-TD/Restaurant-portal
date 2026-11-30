import { Alert, Box, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import type { RawWorkbook } from '../models/menu.types';
import UploadDropzone from '../components/UploadDropzone';

export default function UploadMenuView({ workbook, sheetIndex, onSheet, onFile, loading, onNext }: {
  workbook: RawWorkbook | null; sheetIndex: number; onSheet: (index: number) => void;
  onFile: (file: File) => void; loading: boolean; onNext: () => void;
}) {
  return <Stack spacing={3}>
    <Box><Typography variant="h5" sx={{ fontWeight: 700 }}>Upload your spreadsheet. Review your menu.</Typography><Typography color="text.secondary">We find the header row, match common column names, and fill the menu automatically. You only correct the missing or unusual details.</Typography></Box>
    <UploadDropzone onFile={onFile} loading={loading} />
    <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}><Button component="a" href="/samples/menu-vendor-a.xlsx" download>Download sample Excel</Button><Button component="a" href="/samples/menu-vendor-b.csv" download>Download sample CSV</Button><Button component="a" href="/samples/menu-edge-cases.xlsx" download>Download validation examples</Button><Button component="a" href="/samples/sample-item.png" download>Download test image</Button></Stack>
    <Alert severity="info">Spreadsheets contain no image attachments. Attach an image for each item in the editor. The downloadable tiny PNG is a test fixture for the local mock; use actual menu photos for real requests.</Alert>
    {workbook && <Card><CardContent><Stack spacing={2}>
      <Typography sx={{ fontWeight: 700 }}>{workbook.filename} · {(workbook.size / 1024).toFixed(1)} KB</Typography>
      <Typography variant="body2" color="text.secondary">Detected worksheets: {workbook.sheets.map((s) => s.name).join(', ')}</Typography>
      <TextField select label="Worksheet to import" value={sheetIndex} onChange={(e) => onSheet(Number(e.target.value))}>
        {workbook.sheets.map((s, i) => <MenuItem key={i} value={i}>{s.name} ({s.rows.length} source rows)</MenuItem>)}
      </TextField>
      <Alert severity="info">Import one worksheet at a time. Selecting another sheet starts a fresh draft.</Alert>
      <Button variant="contained" onClick={onNext} disabled={loading}>Continue to column mapping</Button>
    </Stack></CardContent></Card>}
  </Stack>;
}
