import * as XLSX from 'xlsx';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('public/samples', { recursive: true });
const entries = [
  ['Plain Dosa', 60, 'Breakfast', 'Dosa'], ['Masala Dosa', 90, 'Breakfast', 'Dosa'],
  ['Idli', 40, 'Breakfast', 'Steamed'], ['Vada', 50, 'Breakfast', 'Fried'],
  ['Pongal', 80, 'Breakfast', ''], ['Upma', 65, 'Breakfast', ''],
  ['Veg Biryani', 150, 'Rice', 'Biryani'], ['Paneer Biryani', 190, 'Rice', 'Biryani'],
  ['Lemon Rice', 90, 'Rice', ''], ['Curd Rice', 85, 'Rice', ''],
  ['Paneer Curry', 180, 'Curries', 'Paneer'], ['Dal Tadka', 120, 'Curries', 'Dal'],
  ['Chana Masala', 140, 'Curries', ''], ['Veg Korma', 160, 'Curries', ''],
  ['Roti', 25, 'Breads', ''], ['Butter Naan', 45, 'Breads', ''],
  ['Filter Coffee', 40, 'Beverages', 'Hot'], ['Masala Tea', 30, 'Beverages', 'Hot'],
  ['Lime Soda', 60, 'Beverages', 'Cold'], ['Mango Lassi', 90, 'Beverages', 'Cold'],
  ['Gulab Jamun', 70, 'Desserts', ''], ['Payasam', 80, 'Desserts', ''],
];
const headerA = ['Item Name', 'Total Price', 'Category', 'Subcategory', 'Description', 'Food Served', 'Preparation Time Minutes', 'Owner Is Available', 'Discount Type', 'Disc Percent', 'Flat Amount', 'Addons', 'Qty Types'];
const vendorA = [headerA, ...entries.map(([name, price, category, sub]) => [name, price, category, sub, `Freshly prepared ${name}`, 'veg', 15, true, '', 0, 0, '[]', '[]'])];
const vendorB = [['Food', 'Rate', 'Group', 'Subgroup', 'Notes', 'Type', 'Prep Time', 'Available', 'Discount Type', 'Discount Percent', 'Flat Discount', 'Addon IDs', 'Quantity Types'], ...entries.map(([name, price, category, sub]) => [name, `₹${price}`, category, sub, '', 'VEG', 15, 'yes', '', 0, 0, '[]', '[]'])];
const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(vendorA), 'Vendor A');
XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(vendorB), 'Vendor B');
writeFileSync('public/samples/menu-vendor-a.xlsx', XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }));
writeFileSync('public/samples/menu-legacy.xls', XLSX.write(book, { type: 'buffer', bookType: 'biff8' }));
const edge = vendorA.map((r) => [...r]);
edge[2][1] = '';
edge[3][2] = ''; edge[3][3] = '';
edge[4][0] = '';
edge[5][1] = 'not a number';
edge[6][1] = -5;
edge[7][6] = 'soon';
edge[8][6] = 0;
edge[9][8] = 'percent'; edge[9][9] = 120;
edge[10][8] = 'flat'; edge[10][10] = 999;
edge[11][11] = 'not-json';
edge[12][12] = '[{"qty_type":"Large","price":"bad"}]';
edge.push([...edge[1]], [], ['Only a name', '', '', '', '', '']);
const edgeBook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(edgeBook, XLSX.utils.aoa_to_sheet(edge), 'Needs review');
XLSX.utils.book_append_sheet(edgeBook, XLSX.utils.aoa_to_sheet([]), 'Empty sheet');
writeFileSync('public/samples/menu-edge-cases.xlsx', XLSX.write(edgeBook, { type: 'buffer', bookType: 'xlsx' }));
const csvSheet = XLSX.utils.aoa_to_sheet(vendorB);
writeFileSync('public/samples/menu-vendor-b.csv', '\uFEFF' + XLSX.utils.sheet_to_csv(csvSheet), 'utf8');
writeFileSync('public/samples/menu-semicolon.csv', '\uFEFF' + XLSX.utils.sheet_to_csv(csvSheet, { FS: ';' }), 'utf8');
writeFileSync('public/samples/menu-tab.csv', '\uFEFF' + XLSX.utils.sheet_to_csv(csvSheet, { FS: '\t' }), 'utf8');
writeFileSync('public/samples/sample-item.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'));
console.log(`Generated Excel, legacy XLS, and comma/semicolon/tab CSV examples with ${entries.length} items each, plus edge cases.`);
