"use client";

import { useState } from "react";
import { icons } from "./social-buttons";
import { setLinkedinStatus } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Badge } from "./ui";

type Props = { id: string; note: string; url: string; found: boolean; status: "none" | "sent" | "connected" };
const LIMIT = 200;

/** One click copies the note and opens the profile. The person presses Connect there, because LinkedIn doesn't let apps do it. */
export function LinkedinStep({ id, note: first, url, found, status }: Props) {
  const [note, setNote] = useState(first);
  const [copied, setCopied] = useState<boolean | null>(null);
  if (status === "connected") return <div className="flex flex-wrap items-center gap-3"><Badge tone="good">Connected on LinkedIn</Badge><a href={url} target="_blank" rel="noopener noreferrer" className="link">Open LinkedIn</a></div>;
  return (
    <div className="space-y-3">
      {status === "none" && (
        <div>
          <label htmlFor="note" className="font-medium">Your note</label>
          <textarea id="note" className="input mt-1.5" rows={3} maxLength={LIMIT} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby="note-hint" />
          <p id="note-hint" className="mt-1 text-sm text-soft">{note.length} of {LIMIT} characters. Check it reads like you.</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {status === "sent" && <Badge tone="wait">Request sent</Badge>}
        <a href={url} target="_blank" rel="noopener noreferrer" className="btn-quiet inline-flex items-center gap-2.5"
          onClick={() => { if (status === "none") navigator.clipboard.writeText(note).then(() => setCopied(true), () => setCopied(false)); }}>
          {icons.linkedin}{status === "sent" ? "Open LinkedIn" : found ? "Copy note and open profile" : "Copy note and find them on LinkedIn"}
        </a>
        {status === "none" && <ActionForm action={setLinkedinStatus.bind(null, id, "sent")} submit="I sent the request" quiet />}
        {status === "sent" && <><ActionForm action={setLinkedinStatus.bind(null, id, "connected")} submit="They accepted" quiet /><ActionForm action={setLinkedinStatus.bind(null, id, "none")} submit="Undo" quiet /></>}
      </div>
      <p role="status" className="text-soft">
        {copied === true && "Your note is copied. On LinkedIn, press Connect, choose Add a note and paste it."}
        {copied === false && "Your browser blocked copying. Select the note above and copy it yourself."}
      </p>
    </div>
  );
}
