// Keep the six printable columns separate from hidden operational metadata.
function salesSheetLayout_(sheet) {
  const headers = sheet.getRange(8, 1, 1, sheet.getMaxColumns()).getDisplayValues()[0];
  const compact = headers[0] === "日期" && headers[1] === "批號";
  return { compact: compact, idColumn: compact ? 8 : 3, firstSaleRow: 9 };
}

function formatSaleRow_(legacyRow, compact) {
  if (!compact) return legacyRow;
  const target = legacyRow[5] || TARGET_TYPE_LABELS[legacyRow[4]] || legacyRow[4] || "";
  return [legacyRow[0], legacyRow[3], target, legacyRow[6], legacyRow[9], legacyRow[10],
    legacyRow[1], legacyRow[2], legacyRow[4], legacyRow[5], legacyRow[7], legacyRow[8], legacyRow[11], legacyRow[12]];
}

function appendSaleRows_(sheet, legacyRows) {
  const layout = salesSheetLayout_(sheet);
  const rows = legacyRows.map(function (row) { return formatSaleRow_(row, layout.compact); });
  const startRow = Math.max(sheet.getLastRow() + 1, layout.firstSaleRow);
  const lastRow = startRow + rows.length - 1;
  if (lastRow > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), lastRow - sheet.getMaxRows());
  sheet.getRange(startRow, 1, rows.length, rows[0].length).setValues(rows);
  if (layout.compact) {
    sheet.getRange(startRow, 1, rows.length, 1).setNumberFormat("yyyy/mm/dd");
    sheet.getRange(startRow, 1, rows.length, 6)
      .setBorder(true, true, true, true, true, true)
      .setWrap(true).setVerticalAlignment("middle");
    sheet.getRange(startRow, 4, rows.length, 1).setNumberFormat("0");
    sheet.setRowHeights(startRow, rows.length, 36);
  }
}
