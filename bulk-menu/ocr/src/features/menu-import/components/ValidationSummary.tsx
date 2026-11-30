import { Box, Chip, Stack } from '@mui/material';
import type { MenuDraft, ValidationIssue } from '../models/menu.types';

export default function ValidationSummary({ draft, issues }: { draft: MenuDraft; issues: ValidationIssue[] }) {
  const invalid = new Set(issues.map((i) => i.itemId)).size;
  return <Box><Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }} aria-label="Menu validation summary">
    <Chip label={`${draft.items.length} imported / added items`} />
    <Chip color="success" variant="outlined" label={`${draft.items.length - invalid} valid`} />
    <Chip color={invalid ? 'error' : 'default'} variant="outlined" label={`${invalid} invalid`} />
    <Chip color="warning" variant="outlined" label={`${draft.items.filter((i) => !i.category).length} unassigned`} />
    <Chip variant="outlined" label={`${draft.items.filter((i) => !i.img_id).length} missing images`} />
  </Stack></Box>;
}
