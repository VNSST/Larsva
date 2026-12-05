import Link from 'next/link';
import { ArrowIcon } from '@/components/ui/icons';

// Facts only: these come straight from how we work, not invented metrics.
const highlights = [
  { value: '30 min', label: 'free demo call' },
  { value: '24 hrs', label: 'to your written proposal' },
  { value: '4', label: 'things we build' },
  { value: '100%', label: 'source code handed over' },
];

export default function WhoWeAre() {
  return (
    <section className="section" aria-labelledby="who-we-are">
      <div className="container-site">
        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          {highlights.map((h) => (
            <li key={h.label} className="card-glow reveal px-5 py-7 text-center md:py-9">
              <p className="font-display text-3xl font-bold tracking-tight text-[var(--color-accent)] md:text-[2.75rem]">{h.value}</p>
              <p className="mt-2 text-sm font-medium text-[var(--color-ink)] md:text-base">{h.label}</p>
            </li>
          ))}
        </ul>

        <div className="reveal mx-auto mt-20 max-w-[860px] text-center md:mt-28">
          <p className="eyebrow justify-center">Who we are</p>
          <h2 id="who-we-are" className="h-section mt-4">
            A build partner for <span className="text-gradient">ambitious businesses</span>
          </h2>
          <p className="lead mx-auto mt-6 max-w-[760px]">
            Larsva is a team of engineers and designers based in India. We build websites, web apps, mobile apps and AI
            automations, and we help companies hire and train tech talent. Every project starts with a written scope
            and a delivery date. No fluff. No surprises. Just work that ships.
          </p>
          <p className="mt-6 font-display text-lg font-semibold text-[var(--color-ink)]">
            You share it. We scope it. <span className="text-gradient">We ship it.</span>
          </p>
          <Link href="/about" className="link-arrow mt-6 justify-center">
            More about us
            <ArrowIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}
