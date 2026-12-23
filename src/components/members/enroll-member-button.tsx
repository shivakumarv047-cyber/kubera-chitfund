"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemberFormDialog } from "./member-form-dialog";
import type { Group } from "@/types/database";

export function EnrollMemberButton({
  groups,
  defaultGroupId,
  takenSlots = [],
  isOwner = false,
  label = "Add Member",
}: {
  groups: Pick<Group, "id" | "name" | "code" | "max_members">[];
  defaultGroupId?: string;
  takenSlots?: number[];
  isOwner?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="gold"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={groups.length === 0}
      >
        <UserPlus className="h-4 w-4" />
        {label}
      </Button>
      <MemberFormDialog
        open={open}
        onOpenChange={setOpen}
        groups={groups}
        defaultGroupId={defaultGroupId}
        takenSlots={takenSlots}
        isOwner={isOwner}
      />
    </>
  );
}
