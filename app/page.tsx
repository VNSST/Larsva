import Hero from '@/components/home/Hero';
import WhoWeAre from '@/components/home/WhoWeAre';
import WhatWeBuild from '@/components/home/WhatWeBuild';
import CtaBanner from '@/components/home/CtaBanner';
import TalentTeaser from '@/components/home/TalentTeaser';
import HowItWorks from '@/components/home/HowItWorks';
import Faq from '@/components/home/Faq';
import DemoSection from '@/components/home/DemoSection';

export default function HomePage() {
  return (
    <>
      <Hero />
      <WhoWeAre />
      <WhatWeBuild />
      <CtaBanner />
      <TalentTeaser />
      <HowItWorks />
      <Faq />
      <DemoSection />
    </>
  );
}
