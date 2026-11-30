'use client';
import { useEffect, useRef, useState } from 'react';
import { useForm, Controller, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, AlertTitle, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem as Option, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import { itemEditSchema, validateItem, type ItemEditValues } from '../models/menu.schema';
import type { Category, MenuItem } from '../models/menu.types';
import { finalPrice, money, sizesOf } from '../services/pricing.service';

const labels: Record<string, string> = {
  name: 'Item name', total_price: 'Total price', category: 'Category', sub_category: 'Subcategory', preparation_time_minutes: 'Preparation time',
  food_served: 'Veg / non-veg', owner_is_available: 'Availability', discount_type: 'Discount type', disc_percent: 'Discount percent',
  flat_amount: 'Flat discount', qty_types: 'Sizes', addons: 'Add-on IDs', img_id: 'Photo', description: 'Description',
};
const number = (v: string) => v.trim() === '' ? null : Number(v);
const issueText = (message: string) => {
  const size = /^qty_types\.(\d+)\.(\w+): (.*)$/.exec(message);
  return size ? `Size ${Number(size[1]) + 1} ${size[2] === 'qty_type' ? 'name' : 'price'} — ${size[3]}` : message.replace(/^[\w.]+: /, '');
};

function initialSizes(item: MenuItem) {
  const sizes = Array.isArray(item.qty_types) ? item.qty_types : [];
  return sizes.map((s) => ({ qty_type: String((s as { qty_type?: unknown })?.qty_type ?? ''), price: String((s as { price?: unknown })?.price ?? '') }));
}

/** Builds the item exactly as it would be saved, so the live checks match the Review step. */
function toItem(item: MenuItem, values: ItemEditValues, image: File | null): MenuItem {
  let addons: unknown = values.addons;
  try { addons = JSON.parse(values.addons); } catch { /* left as text; validation reports it */ }
  return { ...item,
    name: values.name.trim(), total_price: number(values.total_price), preparation_time_minutes: number(values.preparation_time_minutes),
    description: values.description, category: values.category, sub_category: values.sub_category, food_served: values.food_served,
    owner_is_available: values.owner_is_available === '' ? null : values.owner_is_available === 'true' ? true : values.owner_is_available === 'false' ? false : values.owner_is_available,
    discount_type: values.discount_type || null, disc_percent: number(values.disc_percent), flat_amount: number(values.flat_amount),
    addons, img_id: image,
    qty_types: values.qty_types.filter((s) => s.qty_type.trim() || s.price.trim()).map((s) => ({ qty_type: s.qty_type.trim(), price: number(s.price) })),
  };
}

export default function EditableMenuDialog({ item, categories, onClose, onSave }: {
  item: MenuItem; categories: Category[]; onClose: () => void; onSave: (item: MenuItem) => void;
}) {
  const [image, setImage] = useState<File | null>(item.img_id);
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageError, setImageError] = useState('');
  const { register, control, handleSubmit, reset, setValue, getValues, formState: { errors } } = useForm<ItemEditValues>({ resolver: zodResolver(itemEditSchema), defaultValues: { qty_types: [] } });
  const sizeRows = useFieldArray({ control, name: 'qty_types' });
  const unreadableSizes = item.qty_types !== null && item.qty_types !== undefined && !Array.isArray(item.qty_types) && String(item.qty_types).trim() !== '';
  useEffect(() => {
    reset({ name: item.name, total_price: item.total_price === null ? '' : String(item.total_price), preparation_time_minutes: item.preparation_time_minutes === null ? '' : String(item.preparation_time_minutes),
      description: item.description, food_served: item.food_served, category: item.category, sub_category: item.sub_category,
      owner_is_available: item.owner_is_available === null ? '' : String(item.owner_is_available), discount_type: item.discount_type ?? '',
      disc_percent: item.disc_percent === null ? '' : String(item.disc_percent), flat_amount: item.flat_amount === null ? '' : String(item.flat_amount),
      addons: JSON.stringify(item.addons, null, 2), qty_types: initialSizes(item) });
  }, [item, reset]);
  useEffect(() => {
    const node = imageRef.current;
    if (!node) return;
    if (!image) { node.removeAttribute('src'); return; }
    const url = URL.createObjectURL(image); node.src = url;
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const values = useWatch({ control }) as ItemEditValues;
  // Before the first reset() the watched values are still empty; fall back to the stored item.
  const draft = values?.name !== undefined && Array.isArray(values.qty_types) ? toItem(item, values, image) : item;
  const issues = validateItem(draft);
  const problem = (field: keyof ItemEditValues) => (errors[field] as { message?: string } | undefined)?.message ?? issues.filter((i) => i.field === field).map((i) => issueText(i.message)).join(' ');
  const sizes = sizesOf(draft);
  const largest = sizes.reduce<typeof sizes[number] | null>((max, s) => !max || s.price > max.price ? s : max, null);
  const category = categories.find((c) => c.name === values?.category);
  const discountType = values?.discount_type ?? '';

  const text = (field: 'name' | 'total_price' | 'preparation_time_minutes' | 'disc_percent' | 'flat_amount', label: string, hint?: string, numeric = true) =>
    <TextField label={label} {...register(field)} error={!!problem(field)} helperText={problem(field) || hint}
      slotProps={{ htmlInput: numeric ? { inputMode: 'decimal' } : {} }} />;
  const select = (name: 'category' | 'sub_category' | 'food_served' | 'owner_is_available' | 'discount_type', label: string, options: [string, string][], onPick?: (value: string) => void) =>
    <Controller name={name} control={control} defaultValue="" render={({ field }) => <TextField select label={label} {...field} error={!!problem(name)} helperText={problem(name) || undefined}
      onChange={(e) => { field.onChange(e); onPick?.(e.target.value); }}>
      {options.map(([value, caption]) => <Option key={value} value={value}>{caption}</Option>)}
      {field.value && !options.some(([value]) => value === field.value) && <Option value={field.value}>{field.value} (imported; review)</Option>}
    </TextField>} />;
  const section = (title: string, children: React.ReactNode, hint?: string) => <Box sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>{title}</Typography>
    {hint && <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{hint}</Typography>}
    <Stack spacing={2} sx={{ mt: hint ? 0 : 1.5 }}>{children}</Stack>
  </Box>;

  return <Dialog open onClose={onClose} fullWidth maxWidth="md">
    <DialogTitle>{item.sourceRow ? `Edit item · source row ${item.sourceRow}` : 'Menu item'}</DialogTitle>
    <form onSubmit={handleSubmit(() => onSave(toItem(item, getValues(), image)))}>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        <Alert severity={issues.length ? 'warning' : 'success'} role="status" aria-label="Item check">
          <AlertTitle>{issues.length ? `Check ${issues.length} field${issues.length > 1 ? 's' : ''} before submitting` : 'All fields pass validation'}</AlertTitle>
          {issues.length ? <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{issues.map((issue, i) => <li key={i}><strong>{labels[issue.field ?? ''] ?? 'Item'}:</strong> {issueText(issue.message)}</li>)}</Box>
            : 'Still check the sizes, discount and final prices below; they are sent to the backend as shown.'}
          <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>You can save an incomplete draft and finish it later. Items with problems cannot be submitted.</Typography>
        </Alert>

        {section('1. Item details', <>
          <TextField autoFocus label="Item name" {...register('name')} error={!!problem('name')} helperText={problem('name') || undefined} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            {select('category', 'Category', [['', 'Unassigned'], ...categories.map((c): [string, string] => [c.name, c.name])], () => setValue('sub_category', ''))}
            {select('sub_category', 'Subcategory', [['', 'No subcategory'], ...(category?.subcategories.map((s): [string, string] => [s.name, s.name]) ?? [])])}
            {text('preparation_time_minutes', 'Preparation time (minutes)')}
            {select('food_served', 'Food served', [['', 'Not specified'], ['veg', 'Vegetarian'], ['non_veg', 'Non-vegetarian'], ['egg', 'Egg']])}
            {select('owner_is_available', 'Owner availability', [['', 'Not specified'], ['true', 'Available'], ['false', 'Unavailable']])}
          </Box>
        </>)}

        {section('2. Price and sizes', <>
          {text('total_price', 'Total price', sizes.length ? 'Main price of the item (sent as total_price). Usually the largest size.' : 'Price of the item.')}
          {largest && draft.total_price !== null && !sizes.some((s) => s.price === draft.total_price) && <Alert severity="info"
            action={<Button size="small" onClick={() => setValue('total_price', String(largest.price), { shouldValidate: true })}>Use {largest.qty_type}</Button>}>
            Total price ({money(draft.total_price)}) doesn&apos;t match any size price.</Alert>}
          {unreadableSizes && <Alert severity="warning">The imported sizes could not be read and were not loaded: <code>{String(item.qty_types)}</code>. Add the sizes below.</Alert>}
          {!!problem('qty_types') && <Alert severity="error">{problem('qty_types')}</Alert>}
          {sizeRows.fields.length > 0 && <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) minmax(90px, .8fr) 40px', gap: 1, alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary">Size</Typography><Typography variant="caption" color="text.secondary">Price</Typography>
            <Typography variant="caption" color="text.secondary">Customer pays</Typography><span />
            {sizeRows.fields.map((row, index) => {
              const v = values?.qty_types?.[index];
              const price = v && v.price.trim() !== '' && Number.isFinite(Number(v.price)) ? Number(v.price) : null;
              const rowIssue = issues.find((i) => i.message.startsWith(`qty_types.${index}.`));
              return <Box key={row.id} sx={{ display: 'contents' }}>
                <TextField size="small" placeholder="e.g. Half Plate" {...register(`qty_types.${index}.qty_type`)} error={!!rowIssue && /qty_type:/.test(rowIssue.message)}
                  slotProps={{ htmlInput: { 'aria-label': `Size name ${index + 1}` } }} />
                <TextField size="small" placeholder="Price" {...register(`qty_types.${index}.price`)} error={!!rowIssue && /price:/.test(rowIssue.message)}
                  slotProps={{ htmlInput: { 'aria-label': `Price for size ${index + 1}`, inputMode: 'decimal' } }} />
                <Typography aria-label={`Customer pays for size ${index + 1}`} sx={{ fontWeight: 700 }}>{money(finalPrice(price, draft))}</Typography>
                <IconButton size="small" aria-label={`Remove size ${index + 1}`} onClick={() => sizeRows.remove(index)}><CloseIcon fontSize="small" /></IconButton>
              </Box>;
            })}
          </Box>}
          <Box><Button startIcon={<AddIcon />} variant="outlined" size="small" onClick={() => sizeRows.append({ qty_type: '', price: '' })}>Add size</Button></Box>
          {!sizeRows.fields.length && <Typography variant="body2" color="text.secondary">No sizes. Add sizes such as Half / Full or Small / Large if the price changes with the portion.</Typography>}
        </>, 'Each size has its own price. The customer chooses a size; the total price is used when no size is chosen.')}

        {section('3. Discount', <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            {select('discount_type', 'Discount type', [['', 'No discount'], ['percent', 'Percent off'], ['flat', 'Flat amount off']], (value) => {
              // Keep the unused amount at 0 so the contract's discount rules are met automatically.
              if (value !== 'percent') setValue('disc_percent', '0', { shouldValidate: true });
              if (value !== 'flat') setValue('flat_amount', '0', { shouldValidate: true });
            })}
            {(discountType === 'percent' || !!problem('disc_percent')) && text('disc_percent', 'Discount percent', '0 to 100')}
            {(discountType === 'flat' || !!problem('flat_amount')) && text('flat_amount', 'Flat discount amount', sizes.length ? 'Taken off every size' : undefined)}
          </Box>
          <Box sx={{ p: 1.5, bgcolor: '#faf8f5', borderRadius: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>Customer pays</Typography>
            {sizes.length ? sizes.map((s) => <Typography key={s.qty_type} variant="body2">{s.qty_type}: {money(s.price)} → <strong>{money(finalPrice(s.price, draft))}</strong></Typography>)
              : <Typography variant="body2">{money(draft.total_price)} → <strong>{money(finalPrice(draft.total_price, draft))}</strong></Typography>}
          </Box>
        </>, 'One discount applies to the whole item. A percent discount gives each size its own final price; a flat discount takes the same amount off every size.')}

        {section('4. More details', <>
          <TextField label="Description" multiline minRows={2} {...register('description')} />
          <details><summary>Add-on IDs (advanced)</summary>
            <TextField sx={{ mt: 1.5 }} fullWidth label="Add-on IDs (JSON array)" multiline minRows={2} {...register('addons')} error={!!problem('addons')} helperText={problem('addons') || 'Use existing backend add-on IDs only. Example shape: ["existing-id"].'} />
          </details>
        </>)}

        {section('5. Photo (optional for now)', <>
          <input aria-label="Item image" type="file" accept="image/*" onChange={(e) => {
            const file = e.target.files?.[0]; e.target.value = '';
            if (!file) return;
            if (!file.type.startsWith('image/') || !file.size) { setImageError('Choose a non-empty image file.'); return; }
            setImageError(''); setImage(file);
          }} />
          <Box component="img" ref={imageRef} alt="Attached menu item" sx={{ display: image ? 'block' : 'none', maxWidth: '100%', maxHeight: 180, objectFit: 'contain' }} />
          {image && <Box><Typography variant="caption" sx={{ display: 'block', overflowWrap: 'anywhere' }}>{image.name} · {(image.size / 1024).toFixed(1)} KB</Typography><Button onClick={() => setImage(null)}>Remove image</Button></Box>}
          {!image && <Typography color="text.secondary" variant="body2">No image attached yet — photos will be handled in a later step.</Typography>}
          {imageError && <Alert severity="error">{imageError}</Alert>}
        </>)}

        {item.sourceRow && <details><summary>Original values · {item.sourceSheet}, row {item.sourceRow}</summary><Typography component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{JSON.stringify(item.rawValues, null, 2)}</Typography></details>}
      </Stack></DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="contained">Save item</Button></DialogActions>
    </form>
  </Dialog>;
}
