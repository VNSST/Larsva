import { steps } from '@/data/services';

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="section section-alt" aria-labelledby="how-it-works-heading">
      <div className="container-site">
        <div className="reveal mx-auto max-w-[720px] text-center">
          <p className="eyebrow justify-center">How it works</p>
          <h2 id="how-it-works-heading" className="h-section mt-4">
            Three steps from <span className="text-gradient">brief to launch</span>
          </h2>
        </div>
        <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
          {/* Connector line behind the step numbers on larger screens */}
          <span aria-hidden="true" className="absolute left-[16%] right-[16%] top-[52px] hidden h-px bg-gradient-to-r from-[var(--color-brand-cyan)]/40 via-[var(--color-brand-green)]/60 to-[var(--color-brand-yellow)]/50 md:block" />
          {steps.map((step, i) => (
            <li key={step.title} className="card reveal relative p-7 text-center md:p-8">
              <span
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[var(--color-brand-cyan)] to-[var(--color-brand-green)] font-display text-lg font-bold text-[var(--color-dark)] shadow-[0_10px_24px_-10px_rgba(0,180,210,0.8)]"
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <h3 className="mt-5 text-xl font-bold">
                <span className="sr-only">Step {i + 1}: </span>
                {step.title}
              </h3>
              <p className="mt-3 leading-relaxed text-[var(--color-ink-2)]">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
