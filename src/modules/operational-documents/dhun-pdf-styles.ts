import { StyleSheet } from "@react-pdf/renderer";
import { DOCUMENT_BORDER_COLOR } from "./document-pdf-shared";

export const DHUN_COLUMN_WIDTHS = {
  no: 26,
  nim: 76,
  name: 155,
  signature: 104,
  numericGrade: 54,
  letterGrade: 48,
  notes: 84,
} as const;

export const dhunPdfStyles = StyleSheet.create({
  table: {
    borderTopWidth: 0.75,
    borderLeftWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
  },
  cellBase: {
    borderRightWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
    paddingHorizontal: 4,
    paddingVertical: 4,
    justifyContent: "center",
  },
  headerText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    textAlign: "center",
  },
  studentRow: {
    flexDirection: "row",
    minHeight: 24,
  },
  centeredCell: {
    alignItems: "center",
  },
  minutesBox: {
    marginTop: 10,
    borderWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
    padding: 7,
    gap: 4,
  },
  minutesTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
  },
  minutesRow: {
    flexDirection: "row",
    gap: 12,
  },
  minutesItem: {
    flex: 1,
    fontSize: 7.5,
  },
  signatureGrid: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 16,
  },
  signatureSlot: {
    width: 245,
    fontSize: 8,
  },
});
