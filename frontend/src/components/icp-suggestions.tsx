import type { PlanAnswer } from "@connora/backend/types";
import { takeSuggestions } from "@/app/actions";
import { ActionForm } from "./action-form";

const times = (n: number) => (n === 1 ? "1 prospect" : `${n} prospects`);

/** Changes to the ideal customer that someone's likes and passes point to. */
export function IcpSuggestions({ plan }: { plan: NonNullable<PlanAnswer["plan"]> }) {
  if (!plan.suggestions.length) return null;
  return (
    <section className="panel mb-8" aria-labelledby="icp">
      <h2 id="icp" className="text-xl">Your likes point to a sharper ideal customer</h2>
      <p className="mt-1 max-w-[65ch] text-soft">Pick the changes you agree with. Future leads will follow them.</p>
      <ActionForm action={takeSuggestions} submit="Update my ideal customer" className="mt-4 space-y-4">
        <ul className="space-y-1">
          {plan.suggestions.map((s) => (
            <li key={s.key}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" name="keys" value={s.key} defaultChecked className="size-4 shrink-0 accent-brand" />
                <span><span className="font-medium">{s.add ? "Add" : "Remove"} {s.value}</span> <span className="text-soft">({s.field}). You {s.add ? `liked ${times(s.yes)}` : `passed on ${times(s.no)}`} like this.</span></span>
              </label>
            </li>
          ))}
        </ul>
      </ActionForm>
    </section>
  );
}
