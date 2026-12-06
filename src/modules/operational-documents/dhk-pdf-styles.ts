import { StyleSheet } from "@react-pdf/renderer";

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

const BORDER_COLOR = "#94a3b8";

export const dhkPdfStyles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 8,
    paddingTop: 34,
    paddingBottom: 32,
    paddingHorizontal: 24,
    color: "#0f172a",
  },
  runningHeader: {
    position: "absolute",
    top: 12,
    left: 24,
    right: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    fontSize: 7,
    color: "#475569",
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 3,
  },
  runningHeaderTitle: {
    flex: 1,
  },
  runningHeaderPage: {
    flexShrink: 0,
  },
  kopContainer: {
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1.5,
    borderBottomColor: "#1e3a5f",
  },
  kopInstitution: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
    color: "#1e3a5f",
  },
  kopSubtitle: {
    fontSize: 8,
    textAlign: "center",
    color: "#334155",
    marginTop: 1,
  },
  kopDocTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 5,
  },
  metaRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 2,
  },
  metaCol: {
    flex: 1,
    fontSize: 7.5,
  },
  table: {
    borderTopWidth: 0.75,
    borderLeftWidth: 0.75,
    borderColor: BORDER_COLOR,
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
    borderColor: BORDER_COLOR,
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
    borderColor: BORDER_COLOR,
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
    borderColor: BORDER_COLOR,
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
    borderColor: BORDER_COLOR,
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
  signatureGap: {
    height: 32,
  },
  signatureName: {
    fontFamily: "Helvetica-Bold",
  },
  pageFooter: {
    position: "absolute",
    bottom: 14,
    left: 24,
    right: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    color: "#64748b",
  },
});
