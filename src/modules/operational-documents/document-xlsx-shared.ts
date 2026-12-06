import type ExcelJS from "exceljs";
import {
  DHK_INSTITUTION_TITLE,
  DHK_SYSTEM_SUBTITLE,
  escapeHeaderFooterText,
} from "./document-metadata";

export const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

export const headerFill: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE2E8F0" },
};

export function estimateKopRowHeight(
  leftText: string,
  rightText: string,
  charsPerLine: number,
): number {
  const longest = Math.max(leftText.length, rightText.length);
  const lineCount = Math.max(1, Math.ceil(longest / charsPerLine));

  return Math.max(20, lineCount * 14 + 6);
}

export function estimateNameRowHeight(
  name: string,
  charsPerLine: number,
  minHeight: number,
  padding: number,
): number {
  const lineCount = Math.max(1, Math.ceil(name.length / charsPerLine));

  return Math.max(minHeight, lineCount * 14 + padding);
}

export function addKopTitleRows(
  worksheet: ExcelJS.Worksheet,
  documentTitle: string,
  totalColumns: number,
): void {
  worksheet.addRow([DHK_INSTITUTION_TITLE]);
  worksheet.addRow([DHK_SYSTEM_SUBTITLE]);
  worksheet.addRow([documentTitle]);

  for (const rowNumber of [1, 2, 3]) {
    worksheet.mergeCells(rowNumber, 1, rowNumber, totalColumns);
    const cell = worksheet.getCell(rowNumber, 1);
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.font = { bold: rowNumber !== 2, size: rowNumber === 1 ? 12 : 10 };
  }
}

export function styleKopPairRows(
  worksheet: ExcelJS.Worksheet,
  pairs: Array<[number, string, string]>,
  leftEndColumn: number,
  totalColumns: number,
  charsPerLine: number,
): void {
  const rightStartColumn = leftEndColumn + 1;

  for (const [rowNumber, leftText, rightText] of pairs) {
    worksheet.mergeCells(rowNumber, 1, rowNumber, leftEndColumn);
    worksheet.mergeCells(rowNumber, rightStartColumn, rowNumber, totalColumns);
    worksheet.getRow(rowNumber).height = estimateKopRowHeight(leftText, rightText, charsPerLine);

    for (const column of [1, rightStartColumn]) {
      const cell = worksheet.getCell(rowNumber, column);
      cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      cell.font = { size: 9.5 };
    }
  }
}

export function writeTextCell(cell: ExcelJS.Cell, value: string, align: "left" | "center"): void {
  cell.value = String(value);
  cell.numFmt = "@";
  cell.alignment = { horizontal: align, vertical: "middle", wrapText: align === "left" };
}

export function applySheetPrintConfig(
  worksheet: ExcelJS.Worksheet,
  orientation: "landscape" | "portrait",
  headerEndRow: number,
  printTitlesRow: string,
  marginHorizontal: number,
  headerLeft: string,
  footerCenter: string,
): void {
  worksheet.views = [{ state: "frozen", ySplit: headerEndRow }];

  worksheet.pageSetup = {
    paperSize: 9,
    orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow,
    margins: {
      left: marginHorizontal,
      right: marginHorizontal,
      top: 0.55,
      bottom: 0.55,
      header: 0.25,
      footer: 0.25,
    },
  };

  worksheet.headerFooter = {
    oddHeader: `&L${escapeHeaderFooterText(headerLeft)}&RHalaman &P dari &N`,
    oddFooter: `&C${escapeHeaderFooterText(footerCenter)}`,
  };
}
