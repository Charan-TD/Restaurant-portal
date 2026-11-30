import { fields, type ColumnMapping, type RawValue } from '../models/menu.types';
const aliases: Record<typeof fields[number], string[]> = {
  name: ['itemname', 'name', 'food', 'dish', 'product', 'item', 'dishname', 'foodname', 'fooditem', 'dishfooditem', 'dishitem', 'menuitem', 'menuitemname', 'productname'],
  total_price: ['totalprice', 'price', 'rate', 'cost', 'amount', 'sellingprice', 'itemprice', 'menuprice', 'mrp'],
  category: ['category', 'group', 'section', 'menusection', 'menucategory', 'categoryname', 'menugroup'], sub_category: ['subcategory', 'subgroup', 'subsection'],
  description: ['description', 'details', 'notes', 'itemdetails', 'itemdescription', 'fooddescription'],
  food_served: ['foodserved', 'foodtype', 'type', 'diet', 'dietarytype', 'vegnonveg', 'vegnveg', 'vegornonveg'],
  preparation_time_minutes: ['preparationtimeminutes', 'preparationtime', 'preptime', 'prepminutes', 'cookingtime'],
  owner_is_available: ['ownerisavailable', 'available', 'availability', 'isavailable'],
  discount_type: ['discounttype'], disc_percent: ['discpercent', 'discountpercent', 'discountpercentage'],
  flat_amount: ['flatamount', 'flatdiscount'], addons: ['addons', 'addonids'], qty_types: ['qtytypes', 'quantitytypes', 'variants'],
};
export function suggestMapping(headers: RawValue[]): ColumnMapping {
  const normalized = headers.map(normalizeHeader);
  return Object.fromEntries(fields.map((field) => {
    const index = normalized.findIndex((header) => aliases[field].includes(header));
    return [field, index < 0 ? null : index];
  })) as ColumnMapping;
}
export function normalizeHeader(header: RawValue): string {
  return String(header ?? '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/\b(inr|usd|eur|rupees|rs)\b/g, '').replace(/[^a-z0-9]/g, '');
}
export function matchingColumns(headers: RawValue[], field: keyof ColumnMapping): number[] {
  return headers.flatMap((header, index) => aliases[field].includes(normalizeHeader(header)) ? [index] : []);
}
export function mappingErrors(mapping: ColumnMapping): string[] {
  const selected = Object.values(mapping).filter((v) => v !== null);
  return new Set(selected).size !== selected.length ? ['Each source column can only be mapped once.'] : [];
}
const sizePattern = /^(?:price|rate|cost)?(half|full|quarter|small|medium|large|regular|single|double|mini|jumbo|family)(?:plate|price|portion|size|rate|serving|qty)?$/;
/** Columns priced per size, e.g. "Half Plate" / "Full Plate", "Small", "Price (Large)". Brackets are kept so "Price (Half)" is not just "Price". */
export function sizePriceColumns(headers: RawValue[]): number[] {
  const found = headers.flatMap((header, index) => sizePattern.test(String(header ?? '').toLowerCase().replace(/(inr|usd|eur|rupees|rs)/g, '').replace(/[^a-z0-9]/g, '')) ? [index] : []);
  return found.length >= 2 ? found : [];
}
const photoAliases = ['photofile', 'photo', 'photoname', 'imagefile', 'image', 'imagename', 'picture', 'picturefile', 'filename', 'img', 'imgfile'];
/** Column that names each item's photo file. Import-only: it is never sent to the backend. */
export function photoColumn(headers: RawValue[]): number | null {
  const found = headers.flatMap((header, index) => photoAliases.includes(normalizeHeader(header)) ? [index] : []);
  return found.length === 1 ? found[0] : null;
}
