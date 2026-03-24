import HeroSection from "@/components/home/hero-section";
import FeatureGrid from "@/components/home/FeatureGrid";
import LatestUpdatesSlider from "@/components/home/latest-updates-slider";
import ChaptersGrid from "@/components/home/chapters-grid";
import { HomeContentShell } from "@/components/home/home-content-shell";

export default function HomePage() {
  return (
    <main>
      <HeroSection />
      <FeatureGrid />
      <HomeContentShell>
        <LatestUpdatesSlider />
        <ChaptersGrid />
      </HomeContentShell>
    </main>
  );
}
