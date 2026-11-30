import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { fields, type ColumnMapping, type RawSheet } from '../models/menu.types';
import { mappingErrors } from '../services/column-mapper.service';
import { columnLetter } from '../services/column-inference.service';

export const fieldLabels = { name: 'Item name', total_price: 'Total price', category: 'Category', sub_category: 'Subcategory', description: 'Description', food_served: 'Food served', preparation_time_minutes: 'Preparation time (minutes)', owner_is_available: 'Owner availability', discount_type: 'Discount type', disc_percent: 'Discount percent', flat_amount: 'Flat discount amount', addons: 'Add-on IDs (JSON)', qty_types: 'Quantity types (JSON)' };
export default function ColumnMappingView({ sheet, headerRow, onHeader, mapping, onMapping, onExtract }: {
  sheet: RawSheet; headerRow: number; onHeader: (row: number) => void; mapping: ColumnMapping;
  onMapping: (value: ColumnMapping) => void; onExtract: () => void;
}) {
  const width = Math.max(0, ...sheet.rows.map((r) => r.values.length));
  const headingRow = sheet.rows.find((r) => r.sourceRow === headerRow)?.values ?? [];
  const headers = Array.from({ length: width }, (_, i) => headingRow[i] ?? null);
  const columnName = (i: number) => headerRow && headers[i] !== null && String(headers[i]).trim() ? `${columnLetter(i)}. ${String(headers[i])}` : `Column ${columnLetter(i)}`;
  const sample = (i: number) => sheet.rows.filter((r) => r.sourceRow > headerRow).map((r) => r.values[i]).find((v) => v !== null && String(v).trim() !== '');
  const [allowMissing, setAllowMissing] = useState(false);
  const missingCoreMapping = mapping.name === null || mapping.total_price === null;
  const errors = mappingErrors(mapping);
  return <Stack spacing={3}>
    <Box><Typography variant="h5" sx={{ fontWeight: 700 }}>Confirm unusual columns once</Typography><Typography color="text.secondary">Recognized files skip this screen. Choose the headings that contain the item names and prices; this applies to every row.</Typography></Box>
    <TextField select label="Header row" value={headerRow} onChange={(e) => onHeader(Number(e.target.value))} sx={{ maxWidth: 440 }}>
      <MenuItem value={0}>No heading row (data starts at row 1)</MenuItem>
      {sheet.rows.map((r) => <MenuItem key={r.sourceRow} value={r.sourceRow}>Row {r.sourceRow}: {r.values.map((v) => String(v ?? '')).join(' · ').slice(0, 90)}</MenuItem>)}
    </TextField>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1fr 1fr 1fr' }, gap: 2 }}>
      {fields.map((field) => <TextField key={field} select label={fieldLabels[field]} value={mapping[field] ?? ''}
        onChange={(e) => onMapping({ ...mapping, [field]: e.target.value === '' ? null : Number(e.target.value) })}>
        <MenuItem value="">Not mapped</MenuItem>
        {headers.map((_, i) => <MenuItem key={i} value={i}>{columnName(i)}{sample(i) !== undefined && ` — e.g. ${String(sample(i)).slice(0, 30)}`}</MenuItem>)}
      </TextField>)}
    </Box>
    <Alert severity="info">Unmapped required fields remain missing until you enter them during editing. Preparation time and an image are required for every item. Images are attached in the editor, not loaded from spreadsheet paths. Invalid non-empty rows are retained.</Alert>
    {errors.length > 0 && <Alert severity="warning">{errors.join(' ')}</Alert>}
    <Typography variant="h6">Original spreadsheet values</Typography>
    <Box sx={{ overflow: 'auto', maxHeight: 330, border: '1px solid #e7e2db', borderRadius: 2 }}>
      <table className="raw-table"><thead><tr><th>Source row</th>{headers.map((_, i) => <th key={i}>{columnName(i)}</th>)}</tr></thead>
        <tbody>{sheet.rows.map((row) => <tr key={row.sourceRow}><th>{row.sourceRow}</th>{row.values.map((v, i) => <td key={i}>{v === null ? '—' : String(v)}</td>)}</tr>)}</tbody></table>
    </Box>
    {missingCoreMapping && <Alert severity="warning">Item name or price is not mapped. Select those columns above, or explicitly choose to enter the missing values later.<label style={{ display: 'block' }}><input type="checkbox" checked={allowMissing} onChange={(e) => setAllowMissing(e.target.checked)} />Import unmapped required fields as missing</label></Alert>}
    <Button variant="contained" disabled={errors.length > 0 || (missingCoreMapping && !allowMissing)} onClick={onExtract}>Extract menu items</Button>
  </Stack>;
}
import { useState } from 'react';
