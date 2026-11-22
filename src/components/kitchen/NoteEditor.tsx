import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toISODate } from "@/lib/kitchen";
import { NOTE_KINDS, noteFields, type NoteChoice } from "@/lib/misa-workflow";

export function NoteEditor({ onClose }: { onClose: () => void }) {
  const [choice, setChoice] = useState<NoteChoice>("important");
  const [date, setDate] = useState(toISODate(new Date()));
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.from("notes").insert({ note_date: date, body: body.trim(), ...noteFields(choice) });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries({ queryKey: ["notes"] }); toast.success("Note added"); onClose();
  }
  return <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Add note</DialogTitle></DialogHeader><form onSubmit={save} className="space-y-4">
    <div><Label>Type</Label><Select value={choice} onValueChange={(v) => setChoice(v as NoteChoice)}><SelectTrigger className="mt-2" aria-label="Note type"><SelectValue /></SelectTrigger><SelectContent>{NOTE_KINDS.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}</SelectContent></Select></div>
    <div><Label htmlFor="note-date">Date</Label><Input id="note-date" className="mt-2" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
    <div><Label htmlFor="note-body">Text</Label><Textarea id="note-body" className="mt-2" required maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} /></div>
    <Button type="submit" disabled={busy || !body.trim()}>Save note</Button>
  </form></DialogContent></Dialog>;
}

