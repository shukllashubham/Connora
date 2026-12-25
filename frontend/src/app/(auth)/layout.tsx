import { Brand } from "@/components/brand";
import { IntroScene } from "@/components/intro-scene";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <Brand />
        <div className="mx-auto my-auto w-full max-w-md py-10">{children}</div>
      </main>
      <div className="hidden items-end overflow-hidden bg-brand lg:flex"><IntroScene /></div>
    </div>
  );
}
