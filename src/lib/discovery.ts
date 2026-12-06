import { z } from "zod";
import type { Gig, User } from "./db";
const numberFilter = (max: number) => z.preprocess(v => v === "" || v == null ? undefined : v, z.coerce.number().finite().min(0).max(max).optional());
export const discoverySchema = z.object({
 q:z.string().trim().max(200).default(""), category:z.string().trim().max(80).default(""), discipline:z.string().trim().max(80).default(""),
 language:z.string().trim().max(40).default(""), maxPrice:numberFilter(10000), deliveryDays:numberFilter(180).refine(v=>v===undefined||Number.isInteger(v)&&v>=1,"Use whole delivery days from 1 to 180"),
 sort:z.enum(["recommended","rating","price_asc","price_desc","newest"]).default("recommended"),
});
export type DiscoveryFilters = z.infer<typeof discoverySchema>;
export function qualifyingPackage(gig: Pick<Gig,"packages">, filters: Pick<DiscoveryFilters,"maxPrice"|"deliveryDays">) {
 return gig.packages.filter(p => (filters.maxPrice===undefined||p.price<=filters.maxPrice) && (filters.deliveryDays===undefined||p.deliveryDays<=filters.deliveryDays)).sort((a,b)=>a.price-b.price||a.deliveryDays-b.deliveryDays)[0];
}
export function discover(gigs:Gig[], users:User[], filters:DiscoveryFilters) {
 const sellers = new Map(users.filter(u=>!u.suspended&&u.role!=="BUYER").map(u=>[u.id,u]));
 const languages = [...new Set([...sellers.values()].filter(u=>gigs.some(g=>g.sellerId===u.id&&g.status==="ACTIVE")).flatMap(u=>u.languages).map(s=>s.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const results = gigs.filter(g=>g.status==="ACTIVE"&&sellers.has(g.sellerId)).filter(g=>{
  const seller=sellers.get(g.sellerId)!;
  return (!filters.q||`${g.title} ${g.description} ${g.tags.join(" ")}`.toLowerCase().includes(filters.q.toLowerCase())) && (!filters.category||g.category===filters.category) && (!filters.discipline||g.discipline===filters.discipline) && (!filters.language||seller.languages.some(l=>l.trim().toLowerCase()===filters.language.toLowerCase())) && !!qualifyingPackage(g,filters);
 }).map(g=>{const s=sellers.get(g.sellerId)!;return {...g,matchingPackage:qualifyingPackage(g,filters)!,seller:{id:s.id,name:s.name,username:s.username,rating:s.rating,sellerLevel:s.sellerLevel,languages:s.languages,isOnline:s.isOnline}};});
 results.sort((a,b)=>{
  switch(filters.sort){case "price_asc":return a.matchingPackage.price-b.matchingPackage.price;case "price_desc":return b.matchingPackage.price-a.matchingPackage.price;case "rating":return b.rating-a.rating||b.ratingCount-a.ratingCount;case "newest":return Date.parse(b.createdAt)-Date.parse(a.createdAt);default:return b.rating-a.rating||b.ratingCount-a.ratingCount;}
 });
 return {gigs:results,languages};
}
