import "./globals.css";
import DemoBanner from "@/components/DemoBanner";
import LiveUpdates from "@/components/LiveUpdates";
import Navbar from "@/components/Navbar";
import Link from "next/link";

export const metadata = { title: "Acad — Academic Freelance Marketplace", description: "academic services marketplace for institutional assignments and projects. Find specialist guidance, collaborate with experts and manage academic support projects in one workspace." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <Navbar />
        <DemoBanner />
        <LiveUpdates />
        <main id="main-content" className="min-h-[70vh]">{children}</main>
        <footer className="bg-acad-navy text-white mt-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
            <div><div className="text-xl font-extrabold mb-2">Acad<span className="text-acad-green">.</span></div><p className="text-gray-300">The marketplace for institutional assignments & projects. Connect with experts, manage deliveries and collaborate confidently.</p></div>
            <div><b>Marketplace</b><ul className="mt-2 space-y-1 text-gray-300"><li><Link href="/gigs">Explore services</Link></li><li><Link href="/gigs/new">Become a seller</Link></li><li><Link href="/dashboard">Dashboard</Link></li></ul></div>
            <div><b>Policies</b><ul className="mt-2 space-y-1 text-gray-300"><li><Link href="/policies">Escrow & Payments</Link></li><li><Link href="/policies">Revisions & Delivery</Link></li><li><Link href="/policies">Disputes</Link></li><li><Link href="/policies">Academic Integrity</Link></li><li><Link href="/privacy">Privacy</Link></li></ul></div>
            <div><b>Trust</b><ul className="mt-2 space-y-1 text-gray-300"><li> Order tracking</li><li> Seller profiles</li><li> Agreed revision limits</li><li> Resolution Center</li></ul></div>
          </div>
          <div className="border-t border-white/10 text-center text-xs text-gray-400 py-4"> 2026 Acad. All rights reserved. Acad is a study-support marketplace — see Academic Integrity policy.</div>
        </footer>
      </body>
    </html>
  );
}
