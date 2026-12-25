import type { ThreadKind, ThreadPage } from "@connora/backend/types";
import { showTime } from "@connora/shared";
import { postMessage } from "@/app/actions";
import { get } from "@/lib/api";
import { ActionForm } from "./action-form";
import { Area, Section } from "./ui";

export async function Thread({ kind, id }: { kind: ThreadKind; id: string }) {
  const { open, messages } = await get<ThreadPage>(`/threads/${kind}/${encodeURIComponent(id)}`);
  if (!open && !messages.length) return null;
  return (
    <Section title="Messages">
      <ol className="max-w-2xl space-y-3">
        {messages.map((m) => (
          <li key={m.id} className={`w-fit max-w-[85%] rounded-xl px-4 py-3 ${m.mine ? "ml-auto bg-brand text-white" : "bg-wash"}`}>
            <p className="whitespace-pre-wrap wrap-anywhere">{m.body}</p>
            <p className={`mt-1 text-sm ${m.mine ? "text-white/80" : "text-soft"}`}>{m.mine ? "You" : m.sender}, {showTime(m.createdAt)}</p>
          </li>
        ))}
      </ol>
      {open && (
        <ActionForm action={postMessage.bind(null, kind, id)} submit="Send" className="mt-5 max-w-2xl space-y-3">
          <Area label="Write a message" name="body" required rows={3} />
        </ActionForm>
      )}
    </Section>
  );
}
