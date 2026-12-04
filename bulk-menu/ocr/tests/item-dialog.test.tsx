import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EditableMenuDialog from '../src/features/menu-import/components/EditableMenuDialog';
import { emptyMenuItem, type MenuItem } from '../src/features/menu-import/models/menu.types';
import { finalPrice } from '../src/features/menu-import/services/pricing.service';

const categories = [{ id: 'c1', name: 'Breakfast', subcategories: [] }];
const idli = (): MenuItem => ({ ...emptyMenuItem(), name: 'Idli', category: 'Breakfast', total_price: 50, preparation_time_minutes: 10,
  qty_types: [{ qty_type: 'Half Plate', price: 30 }, { qty_type: 'Full Plate', price: 50 }] });

describe('final price per size', () => {
  it('applies one percent or flat discount to every size', () => {
    expect(finalPrice(30, { discount_type: 'percent', disc_percent: 10, flat_amount: 0 })).toBe(27);
    expect(finalPrice(50, { discount_type: 'percent', disc_percent: 10, flat_amount: 0 })).toBe(45);
    expect(finalPrice(30, { discount_type: 'flat', disc_percent: 0, flat_amount: 5 })).toBe(25);
    expect(finalPrice(50, { discount_type: null, disc_percent: 0, flat_amount: 0 })).toBe(50);
  });
});

describe('item edit dialog', () => {
  it('shows sizes as editable rows with the customer price, and saves them as qty_types', async () => {
    const user = userEvent.setup(); const onSave = vi.fn();
    render(<EditableMenuDialog item={idli()} categories={categories} onClose={() => {}} onSave={onSave} />);
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText('Size name 1')).toHaveValue('Half Plate');
    expect(dialog.getByLabelText('Price for size 2')).toHaveValue('50');
    await user.click(dialog.getByRole('combobox', { name: 'Discount type' }));
    await user.click(screen.getByRole('option', { name: 'Percent off' }));
    await user.clear(dialog.getByLabelText('Discount percent')); await user.type(dialog.getByLabelText('Discount percent'), '10');
    expect(dialog.getByLabelText('Customer pays for size 1')).toHaveTextContent('₹27');
    expect(dialog.getByLabelText('Customer pays for size 2')).toHaveTextContent('₹45');
    await user.click(dialog.getByRole('button', { name: 'Add size' }));
    await user.type(dialog.getByLabelText('Size name 3'), 'Family Pack'); await user.type(dialog.getByLabelText('Price for size 3'), '90');
    await user.click(dialog.getByRole('button', { name: 'Save item' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ discount_type: 'percent', disc_percent: 10, flat_amount: 0,
      qty_types: [{ qty_type: 'Half Plate', price: 30 }, { qty_type: 'Full Plate', price: 50 }, { qty_type: 'Family Pack', price: 90 }] }));
  });
  it('lists every problem at the top while the vendor edits', async () => {
    const user = userEvent.setup();
    render(<EditableMenuDialog item={{ ...idli(), preparation_time_minutes: null }} categories={categories} onClose={() => {}} onSave={() => {}} />);
    const check = within(screen.getByRole('status', { name: 'Item check' }));
    expect(check.getByText(/Check 1 field/)).toBeInTheDocument();
    expect(check.getByText('Preparation time:')).toBeInTheDocument();
    const dialog = within(screen.getByRole('dialog'));
    await user.clear(dialog.getByLabelText('Price for size 1'));
    expect(check.getByText(/Size 1 price — Each size needs a price/)).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Preparation time (minutes)'), '10');
    await user.type(dialog.getByLabelText('Price for size 1'), '30');
    expect(check.getByText('All fields pass validation')).toBeInTheDocument();
    await user.click(dialog.getByRole('combobox', { name: 'Discount type' }));
    await user.click(screen.getByRole('option', { name: 'Flat amount off' }));
    await user.clear(dialog.getByLabelText('Flat discount amount')); await user.type(dialog.getByLabelText('Flat discount amount'), '40');
    expect(check.getByText(/Flat discount is more than the Half Plate price/)).toBeInTheDocument();
  });
});
