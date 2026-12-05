import "./globals.css";
import DemoBanner from "@/components/DemoBanner";
import LiveUpdates from "@/components/LiveUpdates";
import Navbar from "@/components/Navbar";
import Link from "next/link";

export const metadata = { title: "Acad — Academic Freelance Marketplace", description: "academic services marketplace for institutional assignments and projects. Buyers hire vetted freelancers; sellers deliver with escrow protection." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Navbar />
        <DemoBanner />
        <LiveUpdates />
        <main className="min-h-[70vh]">{children}</main>
        <footer className="bg-acad-navy text-white mt-16">
          <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
            <div><div className="text-xl font-extrabold mb-2">Acad<span className="text-acad-green">.</span></div><p className="text-gray-300">The marketplace for institutional assignments & projects. Connect with experts, manage deliveries and collaborate confidently.</p></div>
            <div><b>Marketplace</b><ul className="mt-2 space-y-1 text-gray-300"><li><Link href="/gigs">Browse Gigs</Link></li><li><Link href="/gigs/new">Sell on Acad</Link></li><li><Link href="/dashboard">Dashboard</Link></li></ul></div>
            <div><b>Policies</b><ul className="mt-2 space-y-1 text-gray-300"><li><Link href="/policies">Escrow & Payments</Link></li><li><Link href="/policies">Revisions & Delivery</Link></li><li><Link href="/policies">Disputes</Link></li><li><Link href="/policies">Academic Integrity</Link></li><li><Link href="/privacy">Privacy</Link></li></ul></div>
            <div><b>Trust</b><ul className="mt-2 space-y-1 text-gray-300"><li>🔒 Escrow on every order</li><li>⭐ Seller profiles</li><li>↩️ Revision guarantees</li><li>⚖️ Resolution Center</li></ul></div>
          </div>
          <div className="border-t border-white/10 text-center text-xs text-gray-400 py-4">© 2026 Acad. All rights reserved. Acad is a study-support marketplace — see Academic Integrity policy.</div>
        </footer>
      </body>
    </html>
  );
}
