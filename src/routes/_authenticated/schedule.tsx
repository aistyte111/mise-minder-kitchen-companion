import { z } from "zod";
import type { Tables } from "@/integrations/supabase/types";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { FileUp, Pencil, Plus, Trash2 } from "lucide-react";
import { ScheduleImportDialog } from "@/components/kitchen/ScheduleImport";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  addDays,
  formatDay,
  formatTime,
  roleQuery,
  SCHEDULE_KINDS,
  scheduleQuery,
  toISODate,
} from "@/lib/kitchen";
import { PageHeader } from "@/components/kitchen/ui-bits";
import { cn } from "@/lib/utils";

const range = () => {
  const t = new Date();
  return { from: toISODate(t), to: toISODate(addDays(t, 20)) };
};

export const Route = createFileRoute("/_authenticated/schedule")({
  validateSearch: z.object({ tab: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Schedule — Mise" },
      { name: "description", content: "Shifts, prep tasks and events for the next three weeks." },
      { property: "og:title", content: "Schedule — Mise" },
      { property: "og:description", content: "Shifts, prep tasks and events for the next three weeks." },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const { from, to } = range();
    await context.queryClient.ensureQueryData(scheduleQuery(from, to));
  },
  component: SchedulePage,
});

const kindStyle: Record<string, string> = {
  shift: "bg-secondary text-secondary-foreground",
  prep: "bg-herb text-herb-foreground",
  event: "bg-primary text-primary-foreground",
};

function SchedulePage() {
  const { from, to } = range();
  const { data: items } = useSuspenseQuery(scheduleQuery(from, to));
  const { data: role } = useQuery(roleQuery);
  const [dialog, setDialog] = useState<null | "item" | "import">(null);
  const [editing, setEditing] = useState<Tables<"schedule_items"> | null>(null);
  const params = Route.useSearch();
  const tab = params.tab === "ops" ? "ops" : "shifts";
  const navigate = Route.useNavigate();
  const setTab = (value: string) => void navigate({ search: (prev) => ({ ...prev, tab: value }) });
  const qc = useQueryClient();

  const days = Array.from({ length: 21 }, (_, i) => toISODate(addDays(new Date(), i)));

  async function del(id: string) {
    const { error } = await supabase.from("schedule_items").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["schedule"] });
  }

  return (
    <>
      <PageHeader
        title="Schedule"
        subtitle="Next three weeks"
        action={
          role?.isAdmin && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setDialog("import")}>
                <FileUp className="h-4 w-4" /> Upload file
              </Button>
              <Button onClick={() => setDialog("item")}>
                <Plus className="h-4 w-4" /> Shift / task
              </Button>
            </div>
          )
        }
      />
      <div role="tablist" className="mb-4 inline-flex rounded-xl bg-muted p-1">
        {([["shifts", "Shifts"], ["ops", "Operations"]] as const).map(([v, l]) => (
          <button
            key={v}
            role="tab"
            aria-selected={tab === v}
            onClick={() => setTab(v)}
            className={cn("rounded-lg px-4 py-2 text-sm font-medium", tab === v ? "bg-card shadow-card" : "text-muted-foreground")}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {days.map((d, i) => {
          const dayItems = items.filter((x) => x.item_date === d && (tab === "shifts") === (x.kind === "shift"));
          const empty = !dayItems.length;
          return (
            <section key={d} className={cn("rounded-2xl bg-card p-4 shadow-card", empty && "opacity-60")}>
              <h2 className="text-xl">
                {i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatDay(d)}
                {i < 2 && <span className="ml-2 font-sans text-sm text-muted-foreground">{formatDay(d)}</span>}
              </h2>
              {empty && <p className="mt-1 text-sm text-muted-foreground">Nothing planned</p>}
              <ul className="mt-2 space-y-2">
                {dayItems.map((it) => (
                  <li key={it.id} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                    <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", kindStyle[it.kind])}>
                      {SCHEDULE_KINDS.find((k) => k.value === it.kind)?.label ?? it.kind}
                    </span>
                    <div className="min-w-0 flex-1 break-words">
                      <p className="font-medium">{it.title}</p>
                      {(it.start_time || it.end_time) && (
                        <p className="text-muted-foreground">
                          {formatTime(it.start_time)}
                          {it.end_time && ` – ${formatTime(it.end_time)}`}
                        </p>
                      )}
                      {it.details && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{it.details}</p>}
                    </div>
                    {role?.isAdmin && (
                      <div className="flex shrink-0 gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Edit ${it.title}`} onClick={() => setEditing(it)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => del(it.id)} aria-label={`Delete ${it.title}`}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {dialog === "item" && <ItemDialog item={null} defaultKind={tab === "ops" ? "event" : "shift"} onClose={() => setDialog(null)} />}
      {editing && <ItemDialog item={editing} defaultKind={editing.kind} onClose={() => setEditing(null)} />}
      {dialog === "import" && <ScheduleImportDialog onClose={() => setDialog(null)} />}
    </>
  );
}

function ItemDialog({ item, defaultKind, onClose }: { item: Tables<"schedule_items"> | null; defaultKind: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ kind: item?.kind ?? defaultKind, title: item?.title ?? "", item_date: item?.item_date ?? toISODate(new Date()), start_time: item?.start_time?.slice(0, 5) ?? "", end_time: item?.end_time?.slice(0, 5) ?? "", details: item?.details ?? "" });
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const fields = { ...f, title: f.title.trim(), start_time: f.start_time || null, end_time: f.end_time || null };
      const result = item
        ? await supabase.from("schedule_items").update(fields).eq("id", item.id).select("id").single()
        : await supabase.from("schedule_items").insert(fields).select("id").single();
      if (result.error) throw result.error;
      await qc.invalidateQueries({ queryKey: ["schedule"] });
      toast.success(item ? "Schedule entry saved" : "Schedule entry added");
      onClose();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save the schedule entry."); }
    finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{item ? "Edit schedule entry" : "Add to schedule"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SCHEDULE_KINDS.map((k) => (
              <button
                type="button"
                key={k.value}
                onClick={() => setF({ ...f, kind: k.value })}
                className={cn("flex-1 rounded-lg border py-2 text-sm", f.kind === k.value && "border-primary bg-primary text-primary-foreground")}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t">{f.kind === "shift" ? "Who / station" : "What"}</Label>
            <Input id="t" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-3 space-y-1.5 sm:col-span-1">
              <Label htmlFor="d">Date</Label>
              <Input id="d" type="date" value={f.item_date} onChange={(e) => setF({ ...f, item_date: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s">From</Label>
              <Input id="s" type="time" value={f.start_time} onChange={(e) => setF({ ...f, start_time: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="e">To</Label>
              <Input id="e" type="time" value={f.end_time} onChange={(e) => setF({ ...f, end_time: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="det">Details</Label>
            <Textarea id="det" value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} />
          </div>
          <Button type="submit" disabled={busy || !f.title.trim()} className="w-full">{busy ? "Saving…" : item ? "Save changes" : "Add"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

