import Link from 'next/link';
import WaveLines from '@/components/ui/WaveLines';

export default function CtaBanner() {
  return (
    <section className="section-dark py-20 md:py-24" aria-labelledby="cta-banner">
      <WaveLines className="wave-lines" />
      <div className="container-site reveal text-center">
        <h2 id="cta-banner" className="h-section mx-auto max-w-[820px]">
          Your proposal, <span className="text-gradient">within 24 hours</span> of a free demo
        </h2>
        <p className="lead mx-auto mt-5 max-w-[620px]">
          Stop waiting weeks for a quote. Tell us what you need and get a written scope, a delivery date and pricing.
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/book-a-demo" className="btn btn-primary">Book a free demo</Link>
          <Link href="/services" className="btn btn-outline">Explore services</Link>
        </div>
      </div>
    </section>
  );
}
