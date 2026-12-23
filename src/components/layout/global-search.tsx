"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Users, Layers, Receipt, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { globalSearchAction } from "@/lib/actions/members";
import { formatINR } from "@/lib/domain/chit";

interface SearchResults {
  groups: Array<{ id: string; code: string; name: string; status: string }>;
  members: Array<{
    id: string;
    name: string;
    phone: string;
    slot_number: number;
    group_id: string;
    groups?: { name: string; code: string } | { name: string; code: string }[] | null;
  }>;
  payments: Array<{
    id: string;
    receipt_number: string;
    amount: number;
    method: string;
    payment_date: string;
    status: string;
    member_id: string;
    members?: { name: string } | { name: string }[] | null;
  }>;
}

export function GlobalSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({ groups: [], members: [], payments: [] });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults({ groups: [], members: [], payments: [] });
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await globalSearchAction(query);
        setResults(res as SearchResults);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  function go(path: string) {
    onOpenChange(false);
    setQuery("");
    router.push(path);
  }

  const hasResults =
    results.groups.length > 0 || results.members.length > 0 || results.payments.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-4 gap-3">
        <DialogHeader className="pb-0">
          <DialogTitle className="text-base">Global Search</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search member, phone, group code, or receipt no..."
            className="pl-9"
          />
          {loading && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
          )}
        </div>

        <div className="max-h-80 overflow-y-auto space-y-3 pt-1">
          {query.trim().length < 2 && (
            <p className="text-xs text-muted-foreground text-center py-6">
              Type at least 2 characters to search across groups, members, and receipts.
            </p>
          )}
          {query.trim().length >= 2 && !loading && !hasResults && (
            <p className="text-xs text-muted-foreground text-center py-6">
              No matches found for &ldquo;{query}&rdquo;.
            </p>
          )}

          {results.groups.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Groups
              </div>
              {results.groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => go(`/groups/${g.id}`)}
                  className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-secondary transition-colors cursor-pointer"
                >
                  <Layers className="h-4 w-4 text-gold shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{g.name}</div>
                    <div className="text-xs text-muted-foreground">{g.code}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {results.members.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Members
              </div>
              {results.members.map((m) => {
                const grp = Array.isArray(m.groups) ? m.groups[0] : m.groups;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => go(`/members/${m.id}`)}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-secondary transition-colors cursor-pointer"
                  >
                    <Users className="h-4 w-4 text-emerald-brand shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">
                        {m.name}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          (Slot #{m.slot_number})
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {m.phone} {grp ? `• ${grp.code}` : ""}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {results.payments.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Receipts
              </div>
              {results.payments.map((p) => {
                const mem = Array.isArray(p.members) ? p.members[0] : p.members;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => go(`/payments/${p.id}/receipt`)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-secondary transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Receipt className="h-4 w-4 text-violet-brand shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{p.receipt_number}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {mem?.name ?? "Member"} • {p.method.toUpperCase()}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-bold tabular-money shrink-0">
                      {formatINR(p.amount)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
