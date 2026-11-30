import { expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MenuImportApp from '../src/features/menu-import/MenuImportApp';
import Providers from '../src/shared/theme/Providers';

async function closeDialog() { await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); }
it('uploads → maps → bulk edits → categorizes → attaches images → previews multipart → mocks partial failure → retries only failure', async () => {
  const user = userEvent.setup();
  const fetcher = vi.spyOn(globalThis, 'fetch');
  render(<Providers><MenuImportApp /></Providers>);
  await user.upload(await screen.findByLabelText('Upload menu file'), new File(['Food,Rate,Group\nIdli,₹40,\nVada,₹50,\n'], 'vendor.csv', { type: 'text/csv' }));
  await screen.findByText('2 missing images');
  await user.click(screen.getByRole('button', { name: 'New category', exact: true }));
  await user.type(within(screen.getByRole('dialog')).getByLabelText('Name'), 'Morning');
  await user.click(screen.getByRole('button', { name: 'Save name' })); await closeDialog();
  await user.click(screen.getByRole('button', { name: 'Rename category' }));
  await user.clear(within(screen.getByRole('dialog')).getByLabelText('Name'));
  await user.type(within(screen.getByRole('dialog')).getByLabelText('Name'), 'Breakfast');
  await user.click(screen.getByRole('button', { name: 'Save name' })); await closeDialog();
  await user.click(screen.getByRole('button', { name: 'New subcategory' }));
  await user.type(within(screen.getByRole('dialog')).getByLabelText('Name'), 'Steamed');
  await user.click(screen.getByRole('button', { name: 'Save name' })); await closeDialog();
  await user.click(screen.getByRole('checkbox', { name: 'Select all unassigned' }));
  await user.click(screen.getByRole('combobox', { name: 'Move to' }));
  await user.click(screen.getByRole('option', { name: 'Breakfast → Steamed' }));
  await user.click(screen.getByRole('button', { name: 'Move selected' }));
  await user.click(screen.getByRole('button', { name: 'Select all items', exact: true }));
  await user.type(screen.getByLabelText('Bulk preparation time (minutes)'), '12');
  await user.click(screen.getByRole('combobox', { name: 'Bulk availability' }));
  await user.click(screen.getByRole('option', { name: 'Unavailable', exact: true }));
  await user.click(screen.getByRole('button', { name: 'Apply to 2 selected' }));
  for (const name of ['Idli', 'Vada']) {
    await user.click(screen.getByRole('button', { name: `Edit ${name}`, exact: true }));
    const dialog = within(screen.getByRole('dialog'));
    if (name === 'Idli') {
      await user.clear(dialog.getByLabelText('Item name')); await user.type(dialog.getByLabelText('Item name'), 'Mini Idli');
      await user.clear(dialog.getByLabelText('Total price')); await user.type(dialog.getByLabelText('Total price'), '45');
    }
    await user.upload(dialog.getByLabelText('Item image'), new File(['image'], `${name}.png`, { type: 'image/png' }));
    await user.click(dialog.getByRole('button', { name: 'Save item' })); await closeDialog();
  }
  expect(screen.getByText('2 valid')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Review & validate', exact: true }));
  await user.click(screen.getByRole('checkbox', { name: /I have checked/ }));
  await user.click(screen.getByRole('button', { name: 'Preview multipart requests' }));
  expect(screen.getByRole('table', { name: 'Multipart fields for Mini Idli' })).toBeInTheDocument();
  const debug = JSON.parse(screen.getByLabelText('Normalized debug JSON').textContent!);
  expect(debug[0]).toMatchObject({ name: 'Mini Idli', category: 'Breakfast', sub_category: 'Steamed', total_price: 45, preparation_time_minutes: 12, owner_is_available: false });
  expect(debug[0]).not.toHaveProperty('img_id');
  await user.click(screen.getByRole('combobox', { name: 'Simulate a rejection' }));
  await user.click(screen.getByRole('option', { name: 'Vada', exact: true }));
  await user.click(screen.getByRole('button', { name: 'Run local mock (2)', exact: true }));
  await screen.findByText('Mock created: 1'); expect(screen.getByText('Failed: 1')).toBeInTheDocument();
  await user.click(screen.getByRole('combobox', { name: 'Simulate a rejection' }));
  await user.click(screen.getByRole('option', { name: 'No mock failures' }));
  await user.click(screen.getByRole('checkbox', { name: 'Retry the mock failures explicitly' }));
  await user.click(screen.getByRole('button', { name: 'Retry failed items only (1)' }));
  await screen.findByText('Mock created: 2'); expect(screen.getByText('Failed: 0')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Return to editing' }));
  await user.click(screen.getByRole('button', { name: 'Review & validate', exact: true }));
  await user.click(screen.getByRole('checkbox', { name: /I have checked/ }));
  await user.click(screen.getByRole('button', { name: 'Preview multipart requests' }));
  expect(screen.getByText('Mock created: 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Run local mock (0)' })).toBeDisabled();
  expect(fetcher).not.toHaveBeenCalled(); fetcher.mockRestore();
});

it('keeps invalid rows visible, blocks their requests, and supports cancel, image replacement/removal, and reset', async () => {
  const user = userEvent.setup();
  render(<Providers><MenuImportApp /></Providers>);
  await user.upload(await screen.findByLabelText('Upload menu file'), new File(['Food,Rate,Group\nIdli,,Breakfast\nVada,40,Breakfast'], 'invalid.csv', { type: 'text/csv' }));
  await user.click(await screen.findByRole('button', { name: 'Edit Idli', exact: true }));
  const dialog = within(screen.getByRole('dialog'));
  await user.upload(dialog.getByLabelText('Item image'), new File(['first'], 'first.png', { type: 'image/png' }));
  await user.upload(dialog.getByLabelText('Item image'), new File(['second'], 'second.png', { type: 'image/png' }));
  expect(dialog.getByText(/second.png/)).toBeInTheDocument();
  await user.click(dialog.getByRole('button', { name: 'Remove image' }));
  expect(dialog.getByText(/No image attached yet/)).toBeInTheDocument();
  await user.type(dialog.getByLabelText('Item name'), ' unsaved');
  await user.click(dialog.getByRole('button', { name: 'Cancel', exact: true })); await closeDialog();
  expect(screen.queryByText('Idli unsaved')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Review & validate', exact: true }));
  expect(screen.getByText('Sheet1 · Row 2')).toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: /I have checked/ }));
  await user.click(screen.getByRole('button', { name: 'Preview multipart requests' }));
  expect(screen.getByRole('button', { name: 'Run local mock (0)' })).toBeDisabled();
  expect(screen.getAllByText('(no photo — added in a later step)')).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: 'Return to editing' }));
  await user.click(screen.getByRole('button', { name: 'Reset imported draft' }));
  await user.click(screen.getByRole('button', { name: 'Reset draft', exact: true })); await closeDialog();
  expect(screen.getByText('2 missing images')).toBeInTheDocument();
});

it('automatically groups imported items and restores the local draft after remount', async () => {
  const user = userEvent.setup();
  const first = render(<Providers><MenuImportApp /></Providers>);
  await user.upload(await screen.findByLabelText('Upload menu file'), new File(['Food,Rate,Group,Subgroup\nIdli,40,Breakfast,Steamed\nDosa,60,Breakfast,\nJuice,50,Drinks,Cold'], 'grouped.csv', { type: 'text/csv' }));
  await screen.findByRole('heading', { name: 'Breakfast (2)' });
  expect(screen.getByRole('heading', { name: 'Drinks (1)' })).toBeInTheDocument();
  expect(screen.getByText('Steamed (1)')).toBeInTheDocument();
  expect(screen.getByText('0 unassigned')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Edit Idli', exact: true }));
  const dialog = within(screen.getByRole('dialog'));
  await user.clear(dialog.getByLabelText('Total price')); await user.type(dialog.getByLabelText('Total price'), '45');
  await user.click(dialog.getByRole('button', { name: 'Save item' })); await closeDialog();
  await screen.findByText('Menu saved on this device.');
  first.unmount();
  render(<Providers><MenuImportApp /></Providers>);
  await screen.findByRole('heading', { name: 'Breakfast (2)' });
  await user.click(screen.getByRole('button', { name: 'Edit Idli', exact: true }));
  expect(within(screen.getByRole('dialog')).getByLabelText('Total price')).toHaveValue('45');
  await user.click(screen.getByRole('button', { name: 'Cancel', exact: true })); await closeDialog();
  await user.click(screen.getByRole('button', { name: 'Clear saved menu', exact: true }));
  await user.click(screen.getByRole('button', { name: 'Clear saved data', exact: true }));
  await screen.findByLabelText('Upload menu file');
  expect(screen.queryByRole('heading', { name: 'Breakfast (2)' })).not.toBeInTheDocument();
});
