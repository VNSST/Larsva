import Link from 'next/link';
import Image from 'next/image';
import { photos } from '@/data/photos';
import { talentTerms } from '@/data/talent';

function ChevronDot() {
  return (
    <span className="arrow-dot" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 3.5L10.5 8 6 12.5" />
      </svg>
    </span>
  );
}

export default function TalentTeaser() {
  return (
    <section className="section" aria-labelledby="talent-heading">
      <div className="container-site grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        {/* Two photos, offset like a collage */}
        <div className="reveal relative mx-auto w-full max-w-[560px] pb-10 pr-10 lg:mx-0">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] shadow-[0_30px_60px_-30px_rgba(18,10,51,0.45)]">
            <Image src={photos.talentScreening.src} alt={photos.talentScreening.alt} fill sizes="(min-width: 1024px) 520px, 90vw" className="object-cover" />
          </div>
          <div className="absolute bottom-0 right-0 aspect-[4/3] w-[48%] overflow-hidden rounded-[16px] border-4 border-white shadow-[0_20px_40px_-20px_rgba(18,10,51,0.5)]">
            <Image src={photos.corporateTraining.src} alt={photos.corporateTraining.alt} fill sizes="260px" className="object-cover" />
          </div>
        </div>

        <div className="reveal">
          <p className="eyebrow">Talent Solutions</p>
          <h2 id="talent-heading" className="h-section mt-4">
            Hiring or upskilling? <span className="text-gradient">We do both.</span>
          </h2>
          <p className="lead mt-5">
            Our sourcing engines find candidates and our team screens them, so you only meet people worth
            interviewing. Our corporate training upskills the team you already have.
          </p>
          <ul className="mt-6">
            <li>
              <Link href="/talent-solutions#hiring" className="arrow-row">
                <span>Hiring: engineering, AI and data, product and design</span>
                <ChevronDot />
              </Link>
            </li>
            <li>
              <Link href="/talent-solutions#corporate-training" className="arrow-row">
                <span>Corporate training for your team</span>
                <ChevronDot />
              </Link>
            </li>
          </ul>
          <dl className="mt-8 grid grid-cols-2 gap-3">
            {talentTerms.map((t) => (
              <div key={t.label} className="card-glow px-5 py-4">
                <dt className="text-sm text-[var(--color-ink-2)]">{t.label}</dt>
                <dd className="mt-1 font-display font-semibold leading-snug">{t.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
