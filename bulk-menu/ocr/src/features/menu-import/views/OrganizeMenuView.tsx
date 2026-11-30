'use client';
import { useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem as Option, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { emptyMenuItem, type MenuDraft, type MenuItem, type ValidationIssue } from '../models/menu.types';
import { moveItems, renameCategory, renameSubcategory, bulkEditItems } from '../services/draft-operations';
import BulkEditBar from '../components/BulkEditBar';
import EditableMenuDialog from '../components/EditableMenuDialog';
import ValidationSummary from '../components/ValidationSummary';
import MenuTable from '../components/MenuTable';
import { attachImagesByName } from '../services/image-matcher.service';

function zoneId(categoryId: string | null, subcategoryId: string | null = null) { return `zone:${categoryId ?? ''}:${subcategoryId ?? ''}`; }
type Naming = { kind: 'category' | 'subcategory'; categoryId?: string; subcategoryId?: string; value: string };
export default function OrganizeMenuView({ draft, onChange, issues, onReview, onReset, source }: {
  draft: MenuDraft; onChange: (draft: MenuDraft) => void; issues: ValidationIssue[]; onReview: () => void; onReset: () => void;
  source?: React.ReactNode;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [destination, setDestination] = useState('zone::');
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [naming, setNaming] = useState<Naming | null>(null);
  const [nameError, setNameError] = useState('');
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [photoReport, setPhotoReport] = useState('');
  const unassigned = draft.items.filter((i) => !i.category);
  const visibleItems = draft.items.filter((item) => {
    const errors = issues.filter((i) => i.itemId === item.tempId);
    if (search && !`${item.name} ${item.category} ${item.sub_category}`.toLowerCase().includes(search.toLowerCase())) return false;
    return filter === 'all' || (filter === 'attention' && errors.length > 0) || (filter === 'ready' && !errors.length)
      || (filter === 'images' && !item.img_id) || (filter === 'time' && errors.some((e) => e.field === 'preparation_time_minutes'))
      || (filter === 'price' && errors.some((e) => e.field === 'total_price')) || (filter === 'category' && !item.category);
  });
  function move(ids: string[], zone: string) {
    const [, category, sub] = zone.split(':');
    onChange(moveItems(draft, ids, category || null, sub || null));
    setSelected([]);
  }
  function nameSave() {
    if (!naming) return;
    const name = naming.value.trim();
    if (!name) { setNameError('Enter a name.'); return; }
    if (naming.kind === 'category') {
      if (draft.categories.some((c) => c.id !== naming.categoryId && c.name.toLowerCase() === name.toLowerCase())) { setNameError('A category with this name already exists.'); return; }
      onChange(naming.categoryId ? renameCategory(draft, naming.categoryId, name) : { ...draft, categories: [...draft.categories, { id: crypto.randomUUID(), name, subcategories: [] }] });
    } else {
      const category = draft.categories.find((c) => c.id === naming.categoryId);
      if (category?.subcategories.some((s) => s.id !== naming.subcategoryId && s.name.toLowerCase() === name.toLowerCase())) { setNameError('A subcategory with this name already exists.'); return; }
      onChange(naming.subcategoryId ? renameSubcategory(draft, naming.categoryId!, naming.subcategoryId, name) : { ...draft, categories: draft.categories.map((c) => c.id !== naming.categoryId ? c : { ...c, subcategories: [...c.subcategories, { id: crypto.randomUUID(), name }] }) });
    }
    setNaming(null);
  }
  function openName(value: Naming) { setNameError(''); setNaming(value); }
  return <Stack spacing={2}>
    <Box><Typography variant="h5" sx={{ fontWeight: 700 }}>Review your imported menu</Typography><Typography color="text.secondary">Your spreadsheet is already filled in below. Correct highlighted cells directly, or select many items to update them together.</Typography></Box>
    {source}
    <ValidationSummary draft={draft} issues={issues} />
    <Typography variant="body2" color="text.secondary">Items are grouped automatically from the spreadsheet. Correct them here. Items without a category remain unassigned.</Typography>
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      <Button startIcon={<AddIcon />} variant="contained" onClick={() => setEditing(emptyMenuItem())}>Add item</Button>
      <Button variant="outlined" onClick={() => openName({ kind: 'category', value: '' })}>New category</Button>
      <Button onClick={() => setResetOpen(true)}>Reset imported draft</Button>
      <Button onClick={() => setSelected(draft.items.map((i) => i.tempId))}>Select all items</Button>
      <Button component="label" variant="outlined">Upload photos in bulk<input hidden aria-label="Bulk item photos" type="file" multiple accept="image/*" onChange={(e) => {
        const files = Array.from(e.target.files ?? []); e.target.value = '';
        if (!files.length) return;
        const result = attachImagesByName(draft, files); onChange(result.draft);
        setPhotoReport(`Matched ${result.matched} photo(s); ${result.missing} item(s) still without a photo.${result.unmatched.length ? ` No matching item: ${result.unmatched.join(', ')}.` : ''}${result.ambiguous.length ? ` Ambiguous names; attach manually: ${result.ambiguous.join(', ')}.` : ''}${result.invalid.length ? ` Invalid images: ${result.invalid.join(', ')}.` : ''}`);
      }} /></Button>
    </Stack>
    <Typography variant="caption" color="text.secondary">Select all photos at once. They are matched to items by the spreadsheet&apos;s Photo File column (e.g. masala_dosa.jpg), or by item name when there is no such column. Matching photos replace existing ones. Unmatched or ambiguous names are reported for manual attachment.</Typography>
    {photoReport && <Alert severity="info" role="status">{photoReport}</Alert>}
    {!!selected.length && <Card><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' } }}>
      <Typography sx={{ minWidth: 95 }}>{selected.length} selected</Typography>
      <TextField select label="Move to" size="small" value={destination} onChange={(e) => setDestination(e.target.value)} sx={{ flex: 1 }}>
        <Option value="zone::">Unassigned Items</Option>
        {draft.categories.flatMap((c) => [<Option key={c.id} value={zoneId(c.id)}>{c.name}</Option>, ...c.subcategories.map((s) => <Option key={s.id} value={zoneId(c.id, s.id)}>{c.name} → {s.name}</Option>)])}
      </TextField>
      <Button variant="outlined" disabled={!selected.length} onClick={() => move(selected, destination)}>Move selected</Button>
      <Button disabled={!selected.length} onClick={() => setSelected([])}>Clear selection</Button>
    </Stack></CardContent></Card>}
    {!!selected.length && <BulkEditBar count={selected.length} onApply={(changes) => onChange(bulkEditItems(draft, selected, changes))} />}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField size="small" label="Search menu" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1 }} />
        <TextField select size="small" label="Show items" value={filter} onChange={(e) => setFilter(e.target.value)} sx={{ minWidth: 210 }}>
          {[['all', 'All items'], ['attention', 'Needs attention'], ['images', 'Missing photos'], ['time', 'Missing / invalid prep time'], ['price', 'Missing / invalid price'], ['category', 'Unassigned category'], ['ready', 'Ready to submit']].map(([value, label]) => <Option key={value} value={value}>{label}</Option>)}
        </TextField>
        <Button onClick={() => setSelected(visibleItems.map((i) => i.tempId))}>Select filtered items</Button>
      </Stack>
      {!!unassigned.length && <FormControlLabel control={<Checkbox checked={unassigned.every((i) => selected.includes(i.tempId))} onChange={(e) => setSelected(e.target.checked ? [...new Set([...selected, ...unassigned.map((i) => i.tempId)])] : selected.filter((id) => !unassigned.some((i) => i.tempId === id)))} />} label="Select all unassigned" />}
      <MenuTable draft={draft} items={visibleItems} issues={issues} selected={selected} onSelect={setSelected} onChange={onChange} onEdit={setEditing} onDelete={setDeleting}
        onRename={(c) => openName({ kind: 'category', categoryId: c.id, value: c.name })} onNewSub={(c) => openName({ kind: 'subcategory', categoryId: c.id, value: '' })} onRenameSub={(c, s) => openName({ kind: 'subcategory', categoryId: c.id, subcategoryId: s.id, value: s.name })} />
    <Button variant="contained" onClick={onReview}>Review & validate</Button>
    {editing && <EditableMenuDialog key={editing.tempId} item={editing} categories={draft.categories} onClose={() => setEditing(null)} onSave={(item) => {
      onChange({ ...draft, items: draft.items.some((i) => i.tempId === item.tempId) ? draft.items.map((i) => i.tempId === item.tempId ? item : i) : [...draft.items, item] }); setEditing(null);
    }} />}
    <Dialog open={!!naming} onClose={() => setNaming(null)} fullWidth maxWidth="xs"><DialogTitle>{naming?.kind === 'category' ? 'Category name' : 'Subcategory name'}</DialogTitle>
      <form onSubmit={(e) => { e.preventDefault(); nameSave(); }}><DialogContent><TextField fullWidth autoFocus label="Name" value={naming?.value ?? ''} onChange={(e) => setNaming((old) => old ? { ...old, value: e.target.value } : null)} error={!!nameError} helperText={nameError} /></DialogContent>
        <DialogActions><Button onClick={() => setNaming(null)}>Cancel</Button><Button type="submit" variant="contained">Save name</Button></DialogActions></form></Dialog>
    <Dialog open={!!deleting} onClose={() => setDeleting(null)}><DialogTitle>Delete this item?</DialogTitle><DialogContent>{deleting?.name || 'Unnamed item'} will be removed from the editable draft. Original source rows remain available.</DialogContent><DialogActions><Button onClick={() => setDeleting(null)}>Cancel</Button><Button color="error" onClick={() => {
      onChange({ ...draft, items: draft.items.filter((i) => i.tempId !== deleting?.tempId) }); setSelected(selected.filter((id) => id !== deleting?.tempId)); setDeleting(null);
    }}>Delete item</Button></DialogActions></Dialog>
    <Dialog open={resetOpen} onClose={() => setResetOpen(false)}><DialogTitle>Reset imported draft?</DialogTitle><DialogContent>This discards all edits, added items, and category changes, and restores the last column-mapped import.</DialogContent><DialogActions><Button onClick={() => setResetOpen(false)}>Cancel</Button><Button onClick={() => { onReset(); setSelected([]); setDestination('zone::'); setResetOpen(false); }}>Reset draft</Button></DialogActions></Dialog>
  </Stack>;
}
