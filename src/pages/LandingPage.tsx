import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { GlassNavbar } from '../components/navbar/GlassNavbar';
import { ExperimentsSection } from '../components/sections/ExperimentsSection';
import { FinalCTA } from '../components/sections/FinalCTA';
import { HeroSection } from '../components/sections/HeroSection';
import { HowItWorks } from '../components/sections/HowItWorks';
import { MathShowcase } from '../components/sections/MathShowcase';
import { SiteFooter } from '../components/sections/SiteFooter';
import { WhySignalScope } from '../components/sections/WhySignalScope';
import { SignalDivider } from '../components/ui/SignalDivider';

export function LandingPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const targetId = hash.replace('#', '');
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [hash]);

  return (
    <div className="app-shell">
      <GlassNavbar />

      <main>
        <HeroSection />
        <SignalDivider delayIndex={0} />
        <ExperimentsSection />
        <SignalDivider delayIndex={1} />
        <MathShowcase />
        <SignalDivider delayIndex={2} />
        <HowItWorks />
        <SignalDivider delayIndex={3} />
        <WhySignalScope />
        <SignalDivider delayIndex={4} />
        <FinalCTA />
      </main>

      <SiteFooter />
    </div>
  );
}
