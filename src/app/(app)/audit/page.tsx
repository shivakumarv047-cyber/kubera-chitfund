import { ScrollText } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AuditLog } from "@/types/database";

export default async function AuditLogPage() {
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(150);

  const logs = (data ?? []) as AuditLog[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">Audit Log</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Immutable database-level trail of every creation, edit, confirmation, undo, lift, and reminder.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-gold" />
            Recent Activity ({logs.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div key={log.id} className="rounded-xl border border-border p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="gold">{log.action}</Badge>
                      <Badge variant="outline">{log.table_name}</Badge>
                      {log.actor_role && (
                        <span className="text-[10px] uppercase font-bold text-muted-foreground">
                          by {log.actor_role}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-muted-foreground tabular-money">
                      {new Date(log.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="text-xs text-foreground">{log.summary}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
