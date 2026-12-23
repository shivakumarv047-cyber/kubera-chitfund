"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GroupFormDialog } from "./group-form-dialog";
import type { Group } from "@/types/database";

export function NewGroupButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="gold" size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        New Group
      </Button>
      <GroupFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function EditGroupButton({ group }: { group: Group }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Edit Group
      </Button>
      <GroupFormDialog open={open} onOpenChange={setOpen} group={group} />
    </>
  );
}
