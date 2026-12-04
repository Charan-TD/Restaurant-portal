'use client';
import { useRef, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';

export default function UploadDropzone({ onFile, loading }: { onFile: (file: File) => void; loading: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [hover, setHover] = useState(false);
  return <Box onDragOver={(e) => { e.preventDefault(); setHover(true); }} onDragLeave={() => setHover(false)}
    onDrop={(e) => { e.preventDefault(); setHover(false); if (!loading && e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]); }}
    sx={{ border: '2px dashed', borderColor: hover ? 'primary.main' : '#e5c6b0', bgcolor: hover ? '#fff0e3' : '#fffcf8', borderRadius: 3, p: { xs: 3, md: 6 }, textAlign: 'center' }}>
    <Stack sx={{ alignItems: 'center' }} spacing={2}>
      <UploadFileIcon color="primary" sx={{ fontSize: 44 }} />
      <Typography variant="h6">Drop your menu spreadsheet here</Typography>
      <Typography color="text.secondary">Excel (.xlsx, .xls) or CSV · Up to 20 MB</Typography>
      <Button variant="contained" disabled={loading} onClick={() => input.current?.click()}>{loading ? 'Reading file…' : 'Browse files'}</Button>
      <input ref={input} aria-label="Upload menu file" type="file" hidden disabled={loading} accept=".xlsx,.xls,.csv" onChange={(e) => { if (e.target.files?.[0]) onFile(e.target.files[0]); e.target.value = ''; }} />
    </Stack>
  </Box>;
}
