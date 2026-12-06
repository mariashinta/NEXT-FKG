import { StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import {
  DHK_INSTITUTION_TITLE,
  DHK_SYSTEM_SUBTITLE,
  formatSemesterLabel,
} from "./document-metadata";
import type { DocumentContext } from "./types";

export const DOCUMENT_BORDER_COLOR = "#94a3b8";

export const documentPdfCommonStyles = StyleSheet.create({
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

export function DocumentRunningHeader({ title }: { title: string }) {
  return (
    <View fixed style={documentPdfCommonStyles.runningHeader}>
      <Text style={documentPdfCommonStyles.runningHeaderTitle}>{title}</Text>
      <Text
        style={documentPdfCommonStyles.runningHeaderPage}
        render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`}
      />
    </View>
  );
}

export function DocumentKopShell({
  documentTitle,
  children,
}: {
  documentTitle: string;
  children: ReactNode;
}) {
  return (
    <View style={documentPdfCommonStyles.kopContainer}>
      <Text style={documentPdfCommonStyles.kopInstitution}>{DHK_INSTITUTION_TITLE}</Text>
      <Text style={documentPdfCommonStyles.kopSubtitle}>{DHK_SYSTEM_SUBTITLE}</Text>
      <Text style={documentPdfCommonStyles.kopDocTitle}>{documentTitle}</Text>
      {children}
    </View>
  );
}

export function DocumentPageFooter({ context }: { context: DocumentContext }) {
  return (
    <View fixed style={documentPdfCommonStyles.pageFooter}>
      <Text>Semester {formatSemesterLabel(context)}</Text>
      <Text>{context.program.name}</Text>
    </View>
  );
}
