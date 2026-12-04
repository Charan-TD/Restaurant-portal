'use client';
import { useEffect, useRef, useState } from 'react';
import { Box, Button, Checkbox, Chip, IconButton, MenuItem as Option, Stack, TextField, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import type { Category, MenuDraft, MenuItem, ValidationIssue } from '../models/menu.types';
import { discountLabel, finalPrice, money, sizesOf } from '../services/pricing.service';

function InlineText({ value, label, onCommit, error = false, numeric = false, placeholder = '' }: {
  value: string | number | null; label: string; onCommit: (value: string) => void; error?: boolean; numeric?: boolean; placeholder?: string;
}) {
  const [text, setText] = useState(String(value ?? ''));
  return <TextField key={String(value ?? '')} size="small" value={text} placeholder={placeholder} error={error} onChange={(e) => setText(e.target.value)}
    onBlur={() => { if (text !== String(value ?? '')) onCommit(text); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.querySelector('input')?.blur(); }}
    helperText={error ? (text.trim() ? 'Check value' : 'Required') : undefined}
    slotProps={{ htmlInput: { 'aria-label': label, inputMode: numeric ? 'decimal' : 'text' } }} sx={{ width: '100%', minWidth: numeric ? 90 : 160 }} />;
}
function ImageCell({ item, onChange }: { item: MenuItem; onChange: (file: File | null) => void }) {
  const imageRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const node = imageRef.current;
    if (!node) return;
    if (!item.img_id) { node.removeAttribute('src'); return; }
    const objectUrl = URL.createObjectURL(item.img_id); node.src = objectUrl;
    return () => URL.revokeObjectURL(objectUrl);
  }, [item.img_id]);
  return <Stack spacing={.5} sx={{ minWidth: 145, maxWidth: 180 }}>
    <Stack direction="row" sx={{ gap: .5, alignItems: 'center' }}>
      <Box component="img" ref={imageRef} alt={`${item.name} photo`} sx={{ display: item.img_id ? 'block' : 'none', width: 32, height: 32, objectFit: 'cover', borderRadius: 1 }} />
      <Button component="label" size="small" color={item.img_id ? 'primary' : 'warning'} variant="outlined">{item.img_id ? 'Replace photo' : 'Add photo'}<input type="file" hidden accept="image/*" aria-label={`Photo for ${item.name || `row ${item.sourceRow}`}`} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file?.size && file.type.startsWith('image/')) onChange(file); }} /></Button>
      {item.img_id && <IconButton size="small" aria-label={`Remove photo for ${item.name}`} onClick={() => onChange(null)}><CloseIcon fontSize="small" /></IconButton>}
    </Stack>
    {item.img_id && <Typography variant="caption" sx={{ overflowWrap: 'anywhere' }}>{item.img_id.name}</Typography>}
  </Stack>;
}
export default function MenuTable({ draft, items, issues, selected, onSelect, onChange, onEdit, onDelete, onRename, onNewSub, onRenameSub }: {
  draft: MenuDraft; items: MenuItem[]; issues: ValidationIssue[]; selected: string[]; onSelect: (ids: string[]) => void;
  onChange: (draft: MenuDraft) => void; onEdit: (item: MenuItem) => void; onDelete: (item: MenuItem) => void;
  onRename: (category: Category) => void; onNewSub: (category: Category) => void; onRenameSub: (category: Category, sub: { id: string; name: string }) => void;
}) {
  const update = (item: MenuItem, patch: Partial<MenuItem>) => onChange({ ...draft, items: draft.items.map((i) => i.tempId === item.tempId ? { ...i, ...patch } : i) });
  const toNumber = (text: string) => text.trim() && /^-?\d+(?:\.\d+)?$/.test(text.trim()) && Number.isFinite(Number(text)) ? Number(text) : null;
  const row = (item: MenuItem) => {
    const name = item.name || `row ${item.sourceRow ?? 'new'}`;
    const itemIssues = issues.filter((i) => i.itemId === item.tempId);
    const category = draft.categories.find((c) => c.name === item.category);
    const hasError = (field: string) => itemIssues.some((i) => i.field === field);
    return <tr key={item.tempId}>
      <td><Checkbox size="small" checked={selected.includes(item.tempId)} onChange={(e) => onSelect(e.target.checked ? [...selected, item.tempId] : selected.filter((id) => id !== item.tempId))} slotProps={{ input: { 'aria-label': `Select ${name}` } }} /></td>
      <td><InlineText value={item.name} label={`Item name for ${name}`} error={hasError('name')} placeholder="Item name required" onCommit={(value) => update(item, { name: value.trim() })} /><Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: .5 }}>{item.sourceRow ? `Row ${item.sourceRow}` : 'Added manually'}</Typography></td>
      <td><InlineText value={item.total_price} label={`Total price for ${name}`} numeric error={hasError('total_price')} placeholder="Add price" onCommit={(value) => update(item, { total_price: toNumber(value) })} /></td>
      <td><SizesCell item={item} name={name} error={['qty_types', 'discount_type', 'disc_percent', 'flat_amount'].some(hasError)} onEdit={() => onEdit(item)} /></td>
      <td><TextField select size="small" value={item.category} error={hasError('category')} slotProps={{ select: { displayEmpty: true, renderValue: (value) => String(value || 'Unassigned'), inputProps: { 'aria-label': `Category for ${name}` } } }} sx={{ minWidth: 150 }} onChange={(e) => update(item, { category: e.target.value, sub_category: '' })}>
        <Option value="">Unassigned</Option>{draft.categories.map((c) => <Option key={c.id} value={c.name}>{c.name}</Option>)}
      </TextField></td>
      <td><TextField select size="small" value={item.sub_category} slotProps={{ select: { displayEmpty: true, renderValue: (value) => String(value || 'None'), inputProps: { 'aria-label': `Subcategory for ${name}` } } }} sx={{ minWidth: 140 }} onChange={(e) => update(item, { sub_category: e.target.value })}>
        <Option value="">None</Option>{category?.subcategories.map((s) => <Option key={s.id} value={s.name}>{s.name}</Option>)}
        {item.sub_category && !category?.subcategories.some((s) => s.name === item.sub_category) && <Option value={item.sub_category}>{item.sub_category} (review)</Option>}
      </TextField></td>
      <td><TextField select size="small" value={item.food_served} error={hasError('food_served')} slotProps={{ select: { displayEmpty: true, renderValue: (value) => ({ veg: 'Veg', non_veg: 'Non-veg', egg: 'Egg' } as Record<string, string>)[String(value)] ?? (value ? `${value} (review)` : 'Not set'), inputProps: { 'aria-label': `Veg or non-veg for ${name}` } } }} sx={{ minWidth: 115 }} onChange={(e) => update(item, { food_served: e.target.value })}>
        <Option value="">Not set</Option><Option value="veg">Veg</Option><Option value="non_veg">Non-veg</Option><Option value="egg">Egg</Option>
        {item.food_served && !['veg', 'non_veg', 'egg'].includes(item.food_served) && <Option value={item.food_served}>{item.food_served} (review)</Option>}
      </TextField></td>
      <td><InlineText value={item.description} label={`Description for ${name}`} placeholder="Description" onCommit={(value) => update(item, { description: value.trim() })} /></td>
      <td><InlineText value={item.preparation_time_minutes} label={`Preparation minutes for ${name}`} numeric error={hasError('preparation_time_minutes')} placeholder="Add time" onCommit={(value) => update(item, { preparation_time_minutes: toNumber(value) })} /></td>
      <td><TextField select size="small" value={item.owner_is_available === null ? '' : String(item.owner_is_available)} error={hasError('owner_is_available')} slotProps={{ select: { displayEmpty: true, renderValue: (value) => value === '' ? 'Not specified' : value === 'true' ? 'Available' : value === 'false' ? 'Unavailable' : String(value), inputProps: { 'aria-label': `Availability for ${name}` } } }} sx={{ minWidth: 135 }} onChange={(e) => update(item, { owner_is_available: e.target.value === '' ? null : e.target.value === 'true' })}>
        <Option value="">Not specified</Option><Option value="true">Available</Option><Option value="false">Unavailable</Option>
        {typeof item.owner_is_available === 'string' && <Option value={item.owner_is_available}>{item.owner_is_available} (review)</Option>}
      </TextField></td>
      <td><ImageCell item={item} onChange={(file) => update(item, { img_id: file })} /></td>
      <td><Tooltip title={itemIssues.map((i) => i.message).join(' ')}><Chip size="small" color={itemIssues.length ? 'warning' : 'success'} label={itemIssues.length ? `${itemIssues.length} to fix` : 'Ready'} /></Tooltip></td>
      <td><Button size="small" aria-label={`Edit ${name}`} onClick={() => onEdit(item)}>More details</Button><Button size="small" color="error" aria-label={`Delete ${name}`} onClick={() => onDelete(item)}>Delete</Button></td>
    </tr>;
  };
  const groups = [{ category: null, name: 'Unassigned Items', rows: items.filter((i) => !i.category) }, ...draft.categories.map((category) => ({ category, name: category.name, rows: items.filter((i) => i.category === category.name) }))];
  return <Stack spacing={1}>
    <Typography variant="caption" color="text.secondary">Edit cells directly. Tab or Enter saves the cell. Highlighted fields need attention. Scroll across the table for photos and more details.</Typography>
    <Box role="region" aria-label="Editable menu table" tabIndex={0} sx={{ overflowX: 'auto', maxWidth: '100%', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
      <table className="raw-table" style={{ minWidth: 1900 }}><thead><tr>
        <th><Checkbox size="small" checked={!!items.length && items.every((i) => selected.includes(i.tempId))} indeterminate={items.some((i) => selected.includes(i.tempId)) && !items.every((i) => selected.includes(i.tempId))} onChange={(e) => onSelect(e.target.checked ? [...new Set([...selected, ...items.map((i) => i.tempId)])] : selected.filter((id) => !items.some((i) => i.tempId === id)))} slotProps={{ input: { 'aria-label': 'Select all visible items' } }} /></th>
        {['Item name', 'Price', 'Sizes & discount', 'Category', 'Subcategory', 'Veg / Non-veg', 'Description', 'Prep (min)', 'Availability', 'Photo', 'Status', 'Other details'].map((h) => <th key={h}>{h}</th>)}
      </tr></thead>
      {groups.filter((g) => g.rows.length || (g.category && items.length === draft.items.length)).map((group) => <tbody key={group.category?.id ?? 'unassigned'}>
        <tr><td colSpan={13} style={{ background: '#fff5ea' }}><Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography component="h3" variant="subtitle2">{group.name} ({group.rows.length})</Typography>
          {group.category && <><Button size="small" onClick={() => onRename(group.category!)}>Rename category</Button><Button size="small" onClick={() => onNewSub(group.category!)}>New subcategory</Button></>}
        </Stack></td></tr>
        {group.category ? <>
          {group.rows.filter((i) => !i.sub_category || !group.category!.subcategories.some((s) => s.name === i.sub_category)).map(row)}
          {group.category.subcategories.map((sub) => <Rows key={sub.id} sub={sub} count={group.rows.filter((i) => i.sub_category === sub.name).length} onRename={() => onRenameSub(group.category!, sub)}>{group.rows.filter((i) => i.sub_category === sub.name).map(row)}</Rows>)}
        </> : group.rows.map(row)}
      </tbody>)}
      </table>
    </Box>
    {!items.length && <Typography color="text.secondary">No items match this filter.</Typography>}
  </Stack>;
}
function SizesCell({ item, name, error, onEdit }: { item: MenuItem; name: string; error: boolean; onEdit: () => void }) {
  const sizes = sizesOf(item);
  const discounted = item.discount_type !== null;
  return <Stack spacing={.5} sx={{ minWidth: 190 }}>
    {sizes.length ? sizes.map((s) => <Typography key={s.qty_type} variant="body2">{s.qty_type}: {money(s.price)}{discounted && <> → <strong>{money(finalPrice(s.price, item))}</strong></>}</Typography>)
      : <Typography variant="body2" color="text.secondary">Single price{discounted && <> → <strong>{money(finalPrice(item.total_price, item))}</strong></>}</Typography>}
    <Chip size="small" variant="outlined" color={error ? 'warning' : discounted ? 'primary' : 'default'} label={error ? 'Check sizes / discount' : discountLabel(item)} sx={{ alignSelf: 'flex-start' }} />
    <Button size="small" sx={{ alignSelf: 'flex-start' }} aria-label={`Edit sizes and discount for ${name}`} onClick={onEdit}>{sizes.length ? 'Edit sizes / discount' : 'Add sizes / discount'}</Button>
  </Stack>;
}
function Rows({ sub, count, onRename, children }: { sub: { name: string }; count: number; onRename: () => void; children: React.ReactNode }) {
  return <><tr><td colSpan={13} style={{ background: '#faf8f5' }}><Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>{sub.name} ({count})</Typography><Button size="small" onClick={onRename}>Rename subcategory</Button></Stack></td></tr>{children}</>;
}
