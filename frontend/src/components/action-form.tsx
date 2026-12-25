"use client";

import { startTransition, useActionState } from "react";
import type { ActionState } from "@/app/actions";

type Action = (state: ActionState, data: FormData) => Promise<ActionState>;
type Props = {
  action: Action; submit: string; children?: React.ReactNode; quiet?: boolean; className?: string; pendingText?: string;
};

/** A form that shows what went wrong and keeps everything the person typed when it does. */
export function ActionForm({ action, submit, children, quiet, className = "space-y-5", pendingText = "Saving…" }: Props) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    <form
      className={className}
      action={dispatch}
      onSubmit={(e) => {
        // Submitting this way stops React from clearing the fields, so an error doesn't lose the text.
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        startTransition(() => dispatch(data));
      }}
      key={state.done}
    >
      {children}
      {state.error && <p role="alert" className="font-medium text-bad">{state.error}</p>}
      {state.ok && <p role="status" className="font-medium text-good">{state.ok}</p>}
      <button className={quiet ? "btn-quiet" : "btn"} disabled={pending}>{pending ? pendingText : submit}</button>
    </form>
  );
}
