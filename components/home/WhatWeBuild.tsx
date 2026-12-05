import Link from 'next/link';
import Image from 'next/image';
import { services } from '@/data/services';
import { servicePhotos } from '@/data/photos';
import { ArrowIcon, ClockIcon } from '@/components/ui/icons';
import WaveLines from '@/components/ui/WaveLines';

function ChevronDot() {
  return (
    <span className="arrow-dot" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 3.5L10.5 8 6 12.5" />
      </svg>
    </span>
  );
}

export default function WhatWeBuild() {
  return (
    <section className="section section-alt relative isolate overflow-hidden" aria-labelledby="what-we-build">
      <WaveLines className="pointer-events-none absolute -left-40 top-24 -z-10 hidden h-[520px] w-[900px] opacity-60 lg:block" color="#9B7BFF" />
      <div className="container-site">
        <div className="reveal mx-auto max-w-[760px] text-center">
          <p className="eyebrow justify-center">What we build</p>
          <h2 id="what-we-build" className="h-section mt-4">
            Four things we build, <span className="text-gradient">end to end</span>
          </h2>
          <p className="lead mt-5">
            Tell us your requirement. We send a proposal with the scope, timeline and pricing before any work starts.
          </p>
        </div>

        <div className="mt-16 flex flex-col gap-20 md:mt-24 md:gap-28">
          {services.map((s, i) => {
            const photo = servicePhotos[s.slug];
            return (
              <article key={s.slug} className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16" aria-labelledby={`pillar-${s.slug}`}>
                {/* Stays in view while the details scroll past on large screens */}
                <div className="lg:sticky lg:top-32 lg:self-start">
                  <p className="font-display text-sm font-semibold text-[var(--color-ink-2)]">0{i + 1} / 04</p>
                  <h3 id={`pillar-${s.slug}`} className="mt-3 text-3xl font-bold tracking-tight md:text-[2.5rem] md:leading-[1.1]">
                    <span className="text-gradient">{s.title}</span>
                  </h3>
                  <p className="mt-4 text-lg text-[var(--color-ink-2)]">{s.tagline}</p>
                  <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-white px-4 py-2 text-sm font-medium text-[var(--color-ink-2)]">
                    <ClockIcon />
                    Typically {s.timeline}
                  </p>
                </div>

                <div className="reveal">
                  {photo && (
                    <div className="relative aspect-[16/10] overflow-hidden rounded-[20px] shadow-[0_30px_60px_-30px_rgba(74,31,214,0.45)]">
                      <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 620px, 100vw" className="object-cover" />
                    </div>
                  )}
                  <p className="mt-7 text-lg leading-relaxed text-[var(--color-ink)]">{s.summary}</p>
                  <ul className="mt-5">
                    {s.includes.map((item) => (
                      <li key={item}>
                        <Link href={`/services#${s.slug}`} className="arrow-row">
                          <span>{item}</span>
                          <ChevronDot />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link href={`/book-a-demo?service=${s.slug}`} className="btn btn-primary btn-sm">Book a demo</Link>
                    <Link href={`/services#${s.slug}`} className="btn btn-outline btn-sm">
                      Explore more
                      <ArrowIcon />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
