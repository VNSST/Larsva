import ConsultationForm from '@/components/forms/ConsultationForm';
import { TickIcon } from '@/components/ui/icons';
import WaveLines from '@/components/ui/WaveLines';

const agenda = [
  'Projects like yours that we have already built',
  'A walkthrough of how we would approach your idea',
  'Honest answers on timeline, cost and what to build first',
];

export default function DemoSection() {
  return (
    <section id="demo" className="section section-dark" aria-labelledby="demo-heading">
      <WaveLines className="wave-lines" />
      <div className="container-site grid items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div>
          <p className="eyebrow">Book a demo</p>
          <h2 id="demo-heading" className="h-section mt-4">
            See how we would <span className="text-gradient">build it</span>
          </h2>
          <p className="lead mt-4 max-w-[460px]">
            A free 30-minute call. Within 24 hours of it, you get a written scope, a delivery date and pricing for your requirement.
          </p>
          <ul className="tick-list mt-8">
            {agenda.map((item) => (
              <li key={item}>
                <TickIcon />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-white/60">Prefer email?</p>
          <a href="mailto:info@larsva.com" className="tap-link font-display text-lg font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
            info@larsva.com
          </a>
        </div>
        <div className="card p-6 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)] md:p-8">
          <ConsultationForm />
        </div>
      </div>
    </section>
  );
}
