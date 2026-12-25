import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-display text-xl font-semibold tracking-tight">
      <svg viewBox="26 26 148 148" className="size-7" aria-hidden="true">
        <path d="M172.02 83A74 74 0 1 0 172.02 117L136.21 117A40 40 0 1 1 136.21 83Z" fill="currentColor" />
        <rect x="136.21" y="83" width="35.81" height="34" className="fill-(--mark,var(--color-brand))" />
      </svg>
      Connora
    </Link>
  );
}
