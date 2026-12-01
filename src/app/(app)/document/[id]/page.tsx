"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { DocumentInspector } from "@/components/document/document-inspector";

export default function DocumentPage() {
  const params = useParams<{ id: string }>();
  const docId = typeof params.id === "string" ? params.id : "";
  return <DocumentInspector docId={docId} />;
}
