import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl">We couldn&apos;t find that page</h1>
      <p className="mt-3 text-soft">It may have been closed, or you may not have access to it.</p>
      <Link href="/app" className="btn mt-6">Go to your home page</Link>
    </main>
  );
}
