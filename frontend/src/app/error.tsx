"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl">Something went wrong on our side</h1>
      <p className="mt-3 text-soft">Nothing you did caused this. Try again in a moment.</p>
      <button className="btn mt-6" onClick={reset}>Try again</button>
    </main>
  );
}
