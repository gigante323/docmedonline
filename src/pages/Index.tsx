import HeroSection from "@/components/HeroSection";
import StepsSection from "@/components/StepsSection";
import DigitalSecureSection from "@/components/DigitalSecureSection";
import StatsSection from "@/components/StatsSection";
import TestimonialsSection from "@/components/TestimonialsSection";
import DoctorsSection from "@/components/DoctorsSection";
import TrustSection from "@/components/TrustSection";
import FAQSection from "@/components/FAQSection";
import FooterSection from "@/components/FooterSection";
import ComunicadoModal from "@/components/ComunicadoModal";

const Index = () => {
  return (
    <div className="min-h-screen">
      <ComunicadoModal />
      <HeroSection />
      <StepsSection />
      <DigitalSecureSection />
      <StatsSection />
      <TestimonialsSection />
      <DoctorsSection />
      <TrustSection />
      <FAQSection />
      <FooterSection />
    </div>
  );
};

export default Index;
