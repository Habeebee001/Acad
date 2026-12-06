import Icon from "./Icon";
import Link from "next/link";
import { formatRating, money } from "@/lib/utils";

export default function GigCard({ gig }: { gig: any }) {
  const from = Math.min(...(gig.packages || [{ price: 0 }]).map((p: any) => p.price));
  return (
    <Link href={`/gigs/${gig.id}`} className="card overflow-hidden hover:shadow-lg hover:shadow-green-950/5 hover:border-gray-300 transition group">
      <div className="h-48 bg-gray-100 overflow-hidden">
        {gig.images?.[0] ? <img src={gig.images[0]} alt={gig.title} className="w-full h-full object-cover group-hover:scale-105 transition" /> : <div className="w-full h-full flex items-center justify-center text-acad-green bg-[#edf3ef]"><Icon name="book" className="w-12 h-12" /></div>}
      </div>
      <div className="p-4">
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-3 flex-wrap">
          <span className="w-6 h-6 rounded-full bg-acad-green text-white flex items-center justify-center font-bold text-[10px]">{gig.seller?.name?.[0] || "S"}</span>
          <span className="font-semibold text-gray-700">{gig.seller?.name || "Seller"}</span>
          <span className="badge bg-green-50 text-acad-green ml-auto !text-[10px]">{gig.seller?.sellerLevel || "New Seller"}</span>
        </div>
        <h3 className="font-medium text-sm line-clamp-2 min-h-[40px]">{gig.title}</h3>
        <div className="flex items-center gap-1 text-sm mt-2"><span className="text-acad-gold text-acad-gold" style={{ color: "#f5b301" }}>★</span><b>{gig.ratingCount ? formatRating(gig.rating) : "New"}</b><span className="text-gray-400">({gig.ratingCount || 0})</span></div>
        <div className="flex items-center justify-between mt-3 pt-3 border-t">
          <span className="text-xs text-gray-500 uppercase">Starting at</span>
          <span className="font-extrabold text-lg">{money(from)}</span>
        </div>
      </div>
    </Link>
  );
}
