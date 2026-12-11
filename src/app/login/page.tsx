import { LoginForm } from "@/components/login-form";
import { LoopMark } from "@/components/loop-mark";
import { usingDevDefaults } from "@/lib/auth/users";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#0C2229] p-14 text-white lg:flex">
        <div className="flex items-center gap-3 text-[#5FD0C4]"><LoopMark size={44} /><span className="font-heading text-[2.2rem] font-extrabold tracking-[0.04em] text-white">CINC</span></div>
        <div>
          <p className="max-w-lg font-heading text-[2.6rem] font-bold leading-[1.12]">Electronic nu înseamnă urmărit.</p>
          <p className="mt-5 max-w-md text-lg text-white/70">Fiecare trimitere pleacă de la cabinet și trebuie să se întoarcă — ca scrisoare medicală.</p>
        </div>
        <p className="text-sm text-white/45">PH_27_CINC · Hackathon MEDFAM · Toate datele sunt sintetice</p>
        <LoopMark size={760} progress={0.86} strokeWidth={0.7} className="pointer-events-none absolute -right-72 -top-40 text-white/[0.06]" />
      </section>
      <section className="flex items-center justify-center bg-background p-10">
        <LoginForm devDefaults={usingDevDefaults()} />
      </section>
    </main>
  );
}
