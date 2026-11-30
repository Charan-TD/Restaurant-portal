'use client';
import { useState } from 'react';
import { Alert, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { z } from 'zod';

export default function BulkEditBar({ count, onApply }: { count: number; onApply: (changes: { preparation_time_minutes?: number; owner_is_available?: boolean }) => void }) {
  const [minutes, setMinutes] = useState('');
  const [available, setAvailable] = useState('');
  const [error, setError] = useState('');
  return <Card><CardContent><Stack spacing={2}>
    <Typography sx={{ fontWeight: 700 }}>Bulk edit selected items</Typography>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
      <TextField label="Bulk preparation time (minutes)" value={minutes} onChange={(e) => setMinutes(e.target.value)} size="small" helperText="Blank leaves existing values unchanged" slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
      <TextField select label="Bulk availability" value={available} onChange={(e) => setAvailable(e.target.value)} size="small" sx={{ minWidth: 200 }}>
        <MenuItem value="">Leave unchanged</MenuItem><MenuItem value="true">Available</MenuItem><MenuItem value="false">Unavailable</MenuItem>
      </TextField>
      <Button disabled={!count || (!minutes.trim() && !available)} variant="outlined" onClick={() => {
        setError('');
        if (minutes.trim() && (!/^\d+$/.test(minutes.trim()) || !z.number().int().positive().safeParse(Number(minutes)).success)) { setError('Preparation time must be a positive integer.'); return; }
        onApply({ ...(minutes.trim() ? { preparation_time_minutes: Number(minutes) } : {}), ...(available ? { owner_is_available: available === 'true' } : {}) });
      }}>Apply to {count} selected</Button>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
  </Stack></CardContent></Card>;
}
