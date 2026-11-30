import { useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Stack, Typography } from '@mui/material';
import { discountLabel, finalPrice, money, sizesOf } from '../services/pricing.service';
import type { MenuDraft, ValidationIssue } from '../models/menu.types';
import ValidationSummary from '../components/ValidationSummary';

export default function ReviewMenuView({ draft, issues, onEdit, onNext }: {
  draft: MenuDraft; issues: ValidationIssue[]; onEdit: () => void; onNext: () => void;
}) {
  const [checked, setChecked] = useState(false);
  return <Stack spacing={3}>
    <Box><Typography variant="h5" sx={{ fontWeight: 700 }}>Review before submission</Typography><Typography color="text.secondary">Validate all required fields and discounts against the Train Dhaba contract.</Typography></Box>
    <ValidationSummary draft={draft} issues={issues} />
    {!draft.items.length && <Alert severity="warning">No items remain. Return to editing to add an item or reset the import.</Alert>}
    {issues.length ? <Alert severity="error">{issues.length} validation issue(s) need your attention. Invalid records remain in the draft and cannot be submitted.</Alert> : !!draft.items.length && <Alert severity="success">All items pass the supplied Train Dhaba field and discount validation. Live multipart null handling and response confirmation are configured separately.</Alert>}
    <Box sx={{ overflow: 'auto', border: '1px solid #e7e2db', borderRadius: 2 }}><table className="raw-table">
      <thead><tr><th>Source</th><th>Name</th><th>Total price</th><th>Category / subcategory</th><th>Preparation / availability</th><th>Sizes → customer pays</th><th>Discount</th><th>Food</th><th>Image</th><th>Validation</th></tr></thead>
      <tbody>{draft.items.map((item) => {
        const errors = issues.filter((i) => i.itemId === item.tempId);
        return <tr key={item.tempId} style={{ background: errors.length ? '#fff3ef' : undefined }}>
          <td>{item.sourceRow ? `${item.sourceSheet} · Row ${item.sourceRow}` : 'Manual'}</td><td>{item.name || '(missing)'}</td><td>{item.total_price ?? '(invalid)'}</td>
          <td>{item.category || 'Unassigned'}{item.sub_category && ` / ${item.sub_category}`}</td>
          <td>{item.preparation_time_minutes ?? '(missing)'} min · {item.owner_is_available === null ? 'Not specified' : String(item.owner_is_available)}</td>
          <td>{sizesOf(item).length ? sizesOf(item).map((size) => <div key={size.qty_type}>{size.qty_type}: {money(size.price)} → <strong>{money(finalPrice(size.price, item))}</strong></div>) : <>Single price → <strong>{money(finalPrice(item.total_price, item))}</strong></>}</td>
          <td>{discountLabel(item)}</td><td>{item.food_served || '—'}</td><td>{item.img_id?.name ?? 'No photo yet'}</td>
          <td>{errors.length ? errors.map((issue, i) => <Typography key={i} variant="body2" color="error">{issue.message}</Typography>) : <Chip label="Valid" size="small" color="success" variant="outlined" />}</td>
        </tr>;
      })}</tbody>
    </table></Box>
    {!!draft.items.length && <Alert severity="info" icon={false}><FormControlLabel control={<Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)} />}
      label="I have checked the name, price, sizes, discount and final customer price of every item above." /></Alert>}
    <Stack direction="row" sx={{ gap: 2 }}><Button variant="outlined" onClick={onEdit}>Return to editing</Button><Button variant="contained" disabled={!draft.items.length || !checked} onClick={onNext}>Preview multipart requests</Button></Stack>
  </Stack>;
}
