"use client";

import * as React from "react";
import { FileWarning, Printer, Receipt, GraduationCap, Building2 } from "lucide-react";
import type { DocRecord } from "@/lib/types";
import { extractReferences } from "@/lib/regex-extract";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Separator } from "@/components/ui";

/**
 * "Lost Original" Recovery & Reference Sheet.
 * Turns a scanned document into an at-a-glance reference card plus the
 * exact re-issuance steps for Nigerian campus offices — printable in one tap.
 */

const CATEGORY_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  fees: Receipt,
  results: GraduationCap,
  clearance: Building2,
  general: FileWarning,
};

const REISSUE_STEPS: Record<string, { office: string; steps: string[] }> = {
  fees: {
    office: "Bursary Department",
    steps: [
      "Go to the Bursary Department (fee/payments desk) with your matric number.",
      "State the exact session, level and amount on this sheet — that is your search key.",
      "Quote the receipt/reference number if shown; ask for a certified reprint or duplicate receipt.",
      "If the receipt was generated via Remita/portal, request the e-ticket printout from the ICT portal desk instead.",
    ],
  },
  results: {
    office: "Examinations & Records Unit (Registry)",
    steps: [
      "Visit the Exams & Records desk in the Registry with your matric number and this sheet.",
      "Request a statement of results / transcript slip for the session shown here.",
      "Pay the processing fee (keep that teller — it is itself a document) and collect the stamped copy.",
      "For course-level slips, ask your departmental office for the course adviser's signed copy.",
    ],
  },
  clearance: {
    office: "Departmental Office / Student Affairs",
    steps: [
      "Report to your departmental office first — clearance forms originate there.",
      "Re-request the form for the session on this sheet and carry your matric number + this printout.",
      "For faculty-wide clearance, the department secretary directs you to the Faculty Officer.",
      "Admission letters: request a duplicate from Admissions/Registry with your JAMB number if listed below.",
    ],
  },
  general: {
    office: "Registry / Student Affairs",
    steps: [
      "Take this sheet to the Registry enquiries desk and describe the document type shown above.",
      "Provide your matric number and session — staff search the archive by both keys.",
      "Ask for a certified duplicate; note any processing fee and keep its receipt.",
    ],
  },
};

export function RecoverySheet({ doc }: { doc: DocRecord }) {
  const refs = React.useMemo(() => extractReferences(doc.ocrText || ""), [doc.ocrText]);
  const guide = REISSUE_STEPS[doc.category] ?? REISSUE_STEPS.general;
  const Icon = CATEGORY_ICON[doc.category] ?? FileWarning;

  const rows: { label: string; value: string | null }[] = [
    { label: "Document type", value: doc.title },
    { label: "Category", value: doc.category },
    { label: "Amount / Reference", value: doc.amountRef ?? refs.amountOrRef },
    { label: "Receipt / Ref no.", value: refs.receiptNo },
    { label: "Date on document", value: doc.issuedOn ?? refs.dates[0] ?? null },
    { label: "Academic session", value: doc.session ?? refs.session },
    { label: "Matric number", value: doc.matricNo ?? refs.matricNo },
    { label: "Last recorded physical location", value: doc.physicalLocation ?? null },
    { label: "Issuing office", value: refs.issuer ?? guide.office },
    { label: "Course codes", value: refs.courses.length > 0 ? refs.courses.join(", ") : null },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileWarning className="h-4 w-4 text-primary" />
          Lost-Original Recovery Sheet
          <Badge variant="outline">Keep one copy</Badge>
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Lost the paper original? These details identify the document — carry this sheet to the
          issuing office for a certified duplicate.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="print-sheet rounded-md border p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Reference Sheet
              </p>
              <p className="mt-0.5 text-base font-semibold">{doc.title}</p>
            </div>
            <Icon className="h-6 w-6 text-muted-foreground" />
          </div>
          <Separator className="my-3" />
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {rows
              .filter((r) => r.value)
              .map((r) => (
                <div key={r.label} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1">
                  <dt className="text-xs text-muted-foreground">{r.label}</dt>
                  <dd className="text-right font-medium">{r.value}</dd>
                </div>
              ))}
          </dl>
          <Separator className="my-3" />
          <p className="text-xs font-semibold">Re-issuance steps — {guide.office}</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
            {guide.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="mt-3 rounded bg-secondary px-2 py-1.5 text-xs">
            <strong>Say this at the desk:</strong> &quot;Good day, I need a duplicate of my{" "}
            {doc.category === "fees" ? "fee receipt" : doc.category === "results" ? "result slip" : "clearance form"}{" "}
            for {doc.session ?? "my session"}. My matric is {doc.matricNo ?? refs.matricNo ?? "(write it above)"}.
            Reference: {doc.amountRef ?? refs.receiptNo ?? "(details above)"}&quot;
          </p>
        </div>
        <Button variant="outline" className="w-full sm:w-auto" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print reference sheet
        </Button>
      </CardContent>
    </Card>
  );
}
