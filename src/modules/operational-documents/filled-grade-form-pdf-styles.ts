import { StyleSheet } from "@react-pdf/renderer";
import { DOCUMENT_BORDER_COLOR } from "./document-pdf-shared";

export const FILLED_GRADE_FORM_COLUMN_WIDTHS = {
  no: 26,
  nim: 72,
  name: 128,
  numericGrade: 62,
  letterGrade: 72,
  notes: 187,
} as const;

export const filledGradeFormPdfStyles = StyleSheet.create({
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
    fontSize: 7.2,
    textAlign: "center",
  },
  studentRow: {
    flexDirection: "row",
    minHeight: 26,
  },
  centeredCell: {
    alignItems: "center",
  },
  gradeScale: {
    marginTop: 8,
    fontSize: 7.5,
  },
  signatureGrid: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 14,
  },
  signatureSlot: {
    width: 245,
    fontSize: 8,
  },
});
