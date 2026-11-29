"use client";

import HeroSection from '@/Components/General/HeroSection';
import SectionToggle from '@/Components/General/SectionToggle';
import CategorySection from '@/Components/General/CategorySection';
import ContactStrip from '@/Components/General/Contact';
import ShoppingSection from '@/Components/Shopping/ShoppingSection';
import PCPartsSection from '@/Components/General/PCPartsSection';
import { useShopState } from './ClientAppShell';

export default function HomePage() {
  // Pull existing context data globally instead of instantiating isolated static copies
  const { isPCParts, setIsPCParts, search } = useShopState();

  return (
    <>
      <main className="w-full mx-auto">
        <ContactStrip />
        <CategorySection />
        <SectionToggle isPCParts={isPCParts} setIsPCParts={setIsPCParts} />
        <div className={isPCParts ? 'hidden' : undefined}>
          <HeroSection />
        </div>
        {isPCParts && <PCPartsSection />}
        
      {!isPCParts && (
        <div className="max-w-7xl mx-auto px-1 py-2">
          <header className="flex flex-col px-2 mb-10">
            <h1 className="text-4xl font-black text-gray-900 tracking-tight leading-tight">
              <>Console Store: <span className="text-indigo-600">Your One-Stop Kenyan Store</span></>
            </h1>
            <div className="h-1 w-20 bg-indigo-600 mt-2 rounded-full" />
            <p className="mt-4 text-gray-600 max-w-2xl">
              Shop the latest PlayStation, Xbox, and Nintendo consoles with door-to-door delivery.
            </p>
          </header>
        </div>
      )}

      {/* Only the shop needs this wrapper: in PC parts mode the footer follows the products directly. */}
      {!isPCParts && (
        <section className="w-full py-4">
          <ShoppingSection searchQuery={search} />
        </section>
      )}
      
      {/* DUPLICATE FOOTER REMOVED - Managed systematically via root layout */}
    </main>
    </>
  );
}
