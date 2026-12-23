"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintReceiptButton() {
  return (
    <Button variant="gold" size="sm" onClick={() => window.print()} className="no-print">
      <Printer className="h-4 w-4" />
      Print / Save PDF
    </Button>
  );
}
