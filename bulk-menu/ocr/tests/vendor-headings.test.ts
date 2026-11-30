import { describe, expect, it } from 'vitest';
import { suggestMapping } from '../src/features/menu-import/services/column-mapper.service';
import { parsePrice } from '../src/features/menu-import/services/menu-normalizer.service';

describe('vendor sheet headings', () => {
  it('maps "Dish / Food Item", "Menu Section", "Rate (Rs.)", "Veg / Non-Veg", "Item Details"', () => {
    const m = suggestMapping(['SI No.', 'Dish / Food Item', 'Menu Section', 'Rate (Rs.)', 'Veg / Non-Veg', 'Item Details', 'Photo File']);
    expect(m).toMatchObject({ name: 1, category: 2, total_price: 3, food_served: 4, description: 5 });
  });
  it('parses rupee-prefixed prices', () => expect(parsePrice('₹ 110')).toBe(110));
});
