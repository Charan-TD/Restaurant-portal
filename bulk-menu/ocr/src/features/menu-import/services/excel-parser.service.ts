import * as XLSX from 'xlsx';
import type { RawRow, RawValue, RawWorkbook } from '../models/menu.types';

export function parseSpreadsheet(buffer: ArrayBuffer, filename: string, size = buffer.byteLength): RawWorkbook {
  if (!/\.(xlsx|xls|csv)$/i.test(filename)) throw new Error('Choose an .xlsx, .xls, or .csv file.');
  if (!buffer.byteLength) throw new Error('This file is empty.');
  let book: XLSX.WorkBook;
  try {
    if (/\.xlsx$/i.test(filename) && new Uint8Array(buffer)[0] !== 0x50) throw new Error('Invalid XLSX signature');
    const bytes = new Uint8Array(buffer);
    if (/\.csv$/i.test(filename)) {
      // Decode in the browser so Unicode currency symbols do not depend on
      // optional SheetJS codepage tables. TextDecoder also removes the BOM.
      const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
        : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
      book = XLSX.read(new TextDecoder(encoding).decode(bytes), { type: 'string', raw: true });
    } else {
      book = XLSX.read(bytes, { type: 'array', raw: true, cellDates: false });
    }
  } catch {
    throw new Error('The spreadsheet could not be read. Check that it is a valid, unencrypted Excel or CSV file.');
  }
  const sheets = book.SheetNames.map((name) => {
    const sheet = book.Sheets[name];
    const rows: RawRow[] = [];
    if (!sheet['!ref']) return { name, rows };
    const range = XLSX.utils.decode_range(sheet['!ref']);
    for (let r = range.s.r; r <= range.e.r; r++) {
      const values: RawValue[] = [];
      for (let c = 0; c <= range.e.c; c++) {
        const value = sheet[XLSX.utils.encode_cell({ r, c })]?.v;
        values.push(value === undefined ? null : value as RawValue);
      }
      rows.push({ sourceRow: r + 1, values });
    }
    return { name, rows };
  });
  if (!sheets.some((s) => s.rows.some((r) => r.values.some((v) => v !== null && v !== '')))) {
    throw new Error('No usable cells were found in this file.');
  }
  return { filename, size, sheets };
}
