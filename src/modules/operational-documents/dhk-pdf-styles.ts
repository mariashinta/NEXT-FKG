import { StyleSheet } from "@react-pdf/renderer";
import { DOCUMENT_BORDER_COLOR } from "./document-pdf-shared";

export const DHK_COLUMN_WIDTHS = {
  no: 24,
  nim: 72,
  name: 155,
  meeting: 27,
  total: 52,
  percent: 58,
} as const;

export const DHK_LEFT_SPAN_WIDTH =
  DHK_COLUMN_WIDTHS.no + DHK_COLUMN_WIDTHS.nim + DHK_COLUMN_WIDTHS.name;

export const DHK_MEETINGS_SPAN_WIDTH = DHK_COLUMN_WIDTHS.meeting * 16;

export const DHK_RECAP_SPAN_WIDTH = DHK_COLUMN_WIDTHS.total + DHK_COLUMN_WIDTHS.percent;

export const dhkPdfStyles = StyleSheet.create({
  table: {
    borderTopWidth: 0.75,
    borderLeftWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
  },
  row: {
    flexDirection: "row",
  },
  cellBase: {
    borderRightWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
    paddingHorizontal: 3,
    paddingVertical: 3,
    justifyContent: "center",
  },
  headerText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    textAlign: "center",
  },
  meetingGroupHeader: {
    width: DHK_MEETINGS_SPAN_WIDTH,
    borderRightWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
    paddingVertical: 2,
    justifyContent: "center",
  },
  meetingSubRow: {
    flexDirection: "row",
  },
  meetingSubCell: {
    width: DHK_COLUMN_WIDTHS.meeting,
    borderRightWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
    paddingVertical: 2,
    justifyContent: "center",
  },
  studentRow: {
    flexDirection: "row",
    minHeight: 18,
  },
  footerLabelCell: {
    width: DHK_LEFT_SPAN_WIDTH,
    borderRightWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: DOCUMENT_BORDER_COLOR,
    paddingHorizontal: 4,
    paddingVertical: 4,
    justifyContent: "center",
  },
  footerLabelText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
  },
  signatureBlock: {
    marginTop: 14,
    alignSelf: "flex-end",
    width: 220,
    fontSize: 8,
  },
});
