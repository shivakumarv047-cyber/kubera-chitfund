import { MessageSquareText } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatDateIN } from "@/lib/domain/chit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function RemindersPage() {
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("reminders")
    .select("*, members(name, slot_number), groups(code)")
    .order("sent_at", { ascending: false })
    .limit(150);

  const logs = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">Reminder Log</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Every WhatsApp reminder opened from Today or Member pages is logged here.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquareText className="h-4 w-4 text-emerald-brand" />
            Logged Reminders ({logs.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No reminders logged yet. Open the Today screen to send Tamil or English WhatsApp reminders.
            </p>
          ) : (
            <div className="space-y-2.5">
              {logs.map((r) => {
                const m = Array.isArray(r.members) ? r.members[0] : r.members;
                const g = Array.isArray(r.groups) ? r.groups[0] : r.groups;
                return (
                  <div key={r.id} className="rounded-xl border border-border p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm">{m?.name ?? "Member"}</span>
                        <Badge variant="outline">{g?.code} #{m?.slot_number}</Badge>
                        <Badge variant={r.language === "ta" ? "violet" : "gold"}>
                          {r.language === "ta" ? "தமிழ்" : "English"}
                        </Badge>
                        <Badge variant="secondary">{r.category.replace("_", " ")}</Badge>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDateIN(r.sent_at)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground whitespace-pre-line bg-secondary/40 rounded-lg p-2">
                      {r.message}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
