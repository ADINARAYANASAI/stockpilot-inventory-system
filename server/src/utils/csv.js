/**
 * Escapes a cell value for RFC 4180 CSV output.
 */
function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Converts an array of row objects into CSV string using column descriptors [{ key, header }].
 */
function buildCsv(columns, rows) {
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((col) => {
        const val = typeof col.accessor === 'function' ? col.accessor(row) : row[col.key];
        return escapeCsvCell(val);
      })
      .join(',')
  );
  return [headerLine, ...dataLines].join('\r\n');
}

module.exports = {
  escapeCsvCell,
  buildCsv,
};
