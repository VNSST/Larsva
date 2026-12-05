import Link from 'next/link';
import Image from 'next/image';
import { photos } from '@/data/photos';
import { projects } from '@/data/projects';
import WaveLines from '@/components/ui/WaveLines';

const capabilities = [
  'Websites',
  'Web apps and MVPs',
  'Mobile apps',
  'AI automation',
  'Tech hiring',
  'Corporate training',
];

export default function Hero() {
  return (
    <>
      <section className="hero-dark relative isolate flex min-h-[640px] items-end overflow-hidden bg-[var(--color-dark)] pb-16 pt-36 md:min-h-[86vh] md:pb-24">
        <Image
          src={photos.hero.src}
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover object-center"
        />
        {/* Logo-navy overlay so the white text always reads, darker at the bottom where the text sits */}
        <div
          className="absolute inset-0 -z-10"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,11,36,0.55) 0%, rgba(7,11,36,0.72) 45%, rgba(7,11,36,0.95) 100%), radial-gradient(60% 60% at 15% 100%, rgba(0,212,240,0.22), transparent 70%)',
          }}
        />
        <WaveLines className="wave-lines" />

        <div className="container-site text-center">
          <p className="eyebrow justify-center">Websites · Apps · AI · Talent</p>
          <h1 className="h-display mx-auto mt-5 max-w-[980px] text-white">
            We build it. <span className="text-gradient">You launch it.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[640px] text-lg leading-relaxed text-[var(--color-on-dark)]">
            Websites, apps and AI automation built around your requirement and delivered on a clear timeline. Book a
            free 30-minute demo and get a proposal within 24 hours.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/book-a-demo" className="btn btn-primary">Book a free demo</Link>
            <Link href="/works" className="btn btn-outline">See our work</Link>
          </div>
          <p className="mt-10 text-sm text-white/60">
            Recently built:{' '}
            {projects.map((p, i) => (
              <span key={p.slug}>
                {i > 0 && <span aria-hidden="true"> · </span>}
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="tap-link font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
                  {p.name}
                </a>
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* Capability strip, scrolling gently like a logo wall */}
      <div className="border-b border-[var(--color-line)] bg-white py-6" aria-label="What we do">
        <div className="marquee" aria-hidden="true">
          {[0, 1].map((k) => (
            <ul key={k} className="marquee-track">
              {capabilities.map((c) => (
                <li key={c} className="flex items-center gap-12 whitespace-nowrap font-display text-lg font-semibold text-[var(--color-ink)]/70">
                  {c}
                  <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[var(--color-brand-cyan)] to-[var(--color-brand-green)]" />
                </li>
              ))}
            </ul>
          ))}
        </div>
        <p className="sr-only">{capabilities.join(', ')}</p>
      </div>
    </>
  );
}
