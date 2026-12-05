import { faqs } from '@/data/faq';
import FaqList from '@/components/ui/FaqList';

export default function Faq() {
  return (
    <section id="faq" className="section" aria-labelledby="faq-heading">
      <div className="container-site grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div className="reveal lg:sticky lg:top-32 lg:self-start">
          <p className="eyebrow">Questions</p>
          <h2 id="faq-heading" className="h-section mt-4">Before <span className="text-gradient">you ask</span></h2>
          <p className="lead mt-4">
            Something else on your mind? Email{' '}
            <a href="mailto:info@larsva.com" className="text-[var(--color-accent)] underline underline-offset-4">info@larsva.com</a>.
          </p>
        </div>
        <FaqList items={faqs} />
      </div>
    </section>
  );
}
