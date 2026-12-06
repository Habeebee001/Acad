import test from 'node:test';
import assert from 'node:assert/strict';
import { discover, discoverySchema, qualifyingPackage } from '../src/lib/discovery.ts';
const users=[{id:'seller',role:'SELLER',name:'Seller',languages:['English','French'],sellerLevel:'New Seller'}, {id:'suspended',role:'SELLER',suspended:true,languages:['Hidden']}];
const gig={id:'one',sellerId:'seller',status:'ACTIVE',title:'Data analysis mentoring',description:'Research project guidance',tags:['statistics'],category:'Research',discipline:'Data Science',rating:4.8,ratingCount:3,createdAt:'2026-12-01T00:00:00Z',packages:[{name:'Basic',price:20,deliveryDays:14,revisions:1,features:[]},{name:'Express',price:80,deliveryDays:2,revisions:2,features:[]}]};
test('budget and delivery filters must be satisfied by one package',()=>{
 assert.equal(qualifyingPackage(gig,{maxPrice:30,deliveryDays:3}),undefined);
 assert.equal(qualifyingPackage(gig,{maxPrice:100,deliveryDays:3}).name,'Express');
 assert.equal(discover([gig],users,discoverySchema.parse({maxPrice:'30',deliveryDays:'3'})).gigs.length,0);
});
test('seller language matching is case insensitive and excludes suspended sellers and inactive gigs',()=>{
 const result=discover([gig,{...gig,id:'hidden',sellerId:'suspended'},{...gig,id:'paused',status:'PAUSED'}],users,discoverySchema.parse({language:'french',q:'statistics'}));
 assert.deepEqual(result.gigs.map(g=>g.id),['one']);
 assert.deepEqual(result.languages,['English','French']);
 assert.equal(discover([gig],users,discoverySchema.parse({language:'German'})).gigs.length,0);
 assert.equal(Object.hasOwn(result.gigs[0].seller,'email'),false);
});
test('matching package price determines sorting without mutating stored packages',()=>{
 const other={...gig,id:'two',packages:[{...gig.packages[0],price:50,deliveryDays:1}]};
 const result=discover([gig,other],users,discoverySchema.parse({deliveryDays:'3',sort:'price_asc'}));
 assert.deepEqual(result.gigs.map(g=>g.id),['two','one']);
 assert.equal(result.gigs[1].matchingPackage.price,80);
 assert.equal(gig.packages[0].name,'Basic');
});
test('invalid numeric and sort filters fail instead of silently producing misleading results',()=>{
 for(const values of [{maxPrice:'NaN'},{maxPrice:'-1'},{deliveryDays:'0'},{deliveryDays:'1.5'},{deliveryDays:'181'},{sort:'unknown'}])assert.equal(discoverySchema.safeParse(values).success,false);
 assert.equal(discoverySchema.parse({maxPrice:'',deliveryDays:''}).maxPrice,undefined);
});
