import Link from "next/link";
import { useId } from "react";

export function PageHead({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl wrap-anywhere">{title}</h1>
        {children && <div className="mt-2 max-w-[65ch] text-soft">{children}</div>}
      </div>
      {action}
    </header>
  );
}

export function Section({ title, children, note }: { title: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <h2 className="text-xl">{title}</h2>
      {note && <p className="mt-1 max-w-[65ch] text-soft">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const tones = {
  plain: "bg-wash text-soft", active: "bg-brand/10 text-brand-deep", wait: "bg-amber/30 text-ink",
  good: "bg-good/10 text-good", bad: "bg-bad/10 text-bad",
};
export type Tone = keyof typeof tones;
export const Badge = ({ tone = "plain", children }: { tone?: Tone; children: React.ReactNode }) => (
  <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap ${tones[tone]}`}>{children}</span>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="panel max-w-[65ch] text-soft">{children}</div>
);

export function Tabs({ items, current }: { items: { href: string; label: string; key: string }[]; current: string }) {
  return (
    <nav className="mb-6 flex gap-6 overflow-x-auto border-b border-line" aria-label="Views">
      {items.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === current ? "page" : undefined}
          className="flex min-h-11 shrink-0 items-center border-b-2 border-transparent font-medium text-soft hover:text-ink aria-[current=page]:border-brand aria-[current=page]:text-ink">
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export const Person = ({ id, name }: { id: string; name: string }) => (
  <Link href={`/app/people/${id}`} className="link">{name}</Link>
);

export function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0"><dt className="text-sm text-soft">{k}</dt><dd className="font-medium wrap-anywhere">{v}</dd></div>
      ))}
    </dl>
  );
}

export const Outside = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="link">{children}</a>
);

/* ---------- Form fields ---------- */

type Base = { label: string; name: string; hint?: string; required?: boolean };
function Wrap({ id, label, hint, required, children }: Base & { id: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="font-medium">{label}{!required && <span className="font-normal text-soft"> (optional)</span>}</label>
      {hint && <p id={`${id}-hint`} className="text-sm text-soft">{hint}</p>}
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
const described = (id: string, p: Base) => ({ id, name: p.name, required: p.required, "aria-describedby": p.hint ? `${id}-hint` : undefined });

export function Field({ label, name, hint, required, ...rest }: Base & Omit<React.ComponentProps<"input">, keyof Base>) {
  const id = useId();
  const base = { label, name, hint, required };
  return <Wrap id={id} {...base}><input {...described(id, base)} {...rest} className="input" /></Wrap>;
}
export function Area({ label, name, hint, required, ...rest }: Base & Omit<React.ComponentProps<"textarea">, keyof Base>) {
  const id = useId();
  const base = { label, name, hint, required };
  return <Wrap id={id} {...base}><textarea rows={4} {...described(id, base)} {...rest} className="input" /></Wrap>;
}
export function Choice({ label, name, hint, required, options, defaultValue = "" }: Base & { options: readonly string[]; defaultValue?: string }) {
  const id = useId();
  const base = { label, name, hint, required };
  return (
    <Wrap id={id} {...base}>
      <select {...described(id, base)} defaultValue={defaultValue} className="input">
        <option value="">Choose…</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </Wrap>
  );
}
export function Checks({ label, name, options, selected = [] }: {
  label: string; name: string; options: readonly (string | readonly [string, string])[]; selected?: readonly string[];
}) {
  return (
    <fieldset>
      <legend className="font-medium">{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((o) => {
          const [value, text] = typeof o === "string" ? [o, o] : o;
          return (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#8d98aa] px-3 has-checked:border-brand has-checked:bg-brand/10">
              <input type="checkbox" name={name} value={value} defaultChecked={selected.includes(value)} className="size-4 accent-brand" />{text}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Search({ value, label, children }: { value?: string; label: string; children?: React.ReactNode }) {
  return (
    <form className="mb-6 flex max-w-xl gap-2" role="search">
      {children}
      <input name="q" defaultValue={value} aria-label={label} placeholder={label} className="input" />
      <button className="btn-quiet">Search</button>
    </form>
  );
}

export function Pager({ page, more, params }: { page: number; more: boolean; params: Record<string, string | undefined> }) {
  if (page === 1 && !more) return null;
  const to = (n: number) => `?${new URLSearchParams(Object.entries({ ...params, page: String(n) }).filter((e): e is [string, string] => Boolean(e[1])))}`;
  return (
    <nav className="mt-6 flex gap-3" aria-label="Pages">
      {page > 1 && <Link className="btn-quiet" href={to(page - 1)}>Newer</Link>}
      {more && <Link className="btn-quiet" href={to(page + 1)}>Older</Link>}
    </nav>
  );
}
