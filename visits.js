// Deterministic local foot traffic. Both sides of a doorway sample the
// same trip directly from city time, even after a scene has been unloaded.
export const visitSlots=3
const {abs,floor,max,min,imul}=Math
function hash(n){
 n=imul(n^(n>>>16),0x7feb352d)
 n=imul(n^(n>>>15),0x846ca68b)
 return (n^(n>>>16))>>>0
}
function key(place){
 const id=place.id
 if(typeof id==='number')return hash(id)
 let n=0
 for(let i=0;i<id.length;i++)n=imul(n,31)+id.charCodeAt(i)
 return hash(n)
}
const coats=[0x476489,0xb26e48,0x8e3440,0x2b786b,0x46566b,0xc89c42,0x6c496e,0x9aa6a9,0xdacdb9,0x365148,0x5f6798,0x854930]
const trousers=[0x1e2d40,0x323d51,0x564d41,0x27232a,0x232933,0x77665a]
const skin=[0x7c4932,0xd69b6c,0xa77251,0x5e392b,0xb77155,0xeab68a,0x9e6046]
const hair=[0x20171a,0x492e23,0x14141b,0x8a5137,0xac804f,0x523733,0x343038,0x81756a]
const approach=10.8,crossing=1.85
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function visitAt(place,clock,slot=0,out={}){
 const seed=key(place)
 const period=(place.kind===0?68:51)+(seed%13)*.44
 // Two shoppers often arrive together. They queue a few strides apart,
 // and the third arrives after the previous customer clears the exit.
 const gap=slot===1?4.6:slot===2?period*.5:0
 const elapsed=clock+(seed%4096)*period/4096-gap
 const cycle=floor(elapsed/period),t=elapsed-period*cycle
 const enter=approach+crossing,leave=enter+period*.5-8.65,end=leave+crossing
 const n=hash(seed+imul(0x27d4eb2d,slot+1)),v=hash(n+37)
 out.slot=slot;out.cycle=cycle;out.actorId=n%1048573
 out.inside=t>=enter&&t<leave
 out.indoors=min(1,max(0,(t-enter)/(leave-enter)))
 if(t<approach){out.stage='arrive';out.progress=t/approach}
 else if(t<enter){out.stage='enter';out.progress=(t-approach)/crossing}
 else if(t<leave){out.stage='browse';out.progress=out.indoors}
 else if(t<end){out.stage='leave';out.progress=(t-leave)/crossing}
 else if(t<end+approach){out.stage='depart';out.progress=(t-end)/approach}
 else{out.stage='away';out.progress=(t-end-approach)/(period-end-approach)}
 out.opening=max(smooth((1.44-abs(t-enter))/.79),smooth((1.44-abs(t-leave))/.79))
 out.slim=!!(n&1);out.hat=(n>>>1)%9===0
 out.haircut=(v>>>5)%4;out.style=(n>>>8)%3
 out.stature=.937+(n>>>12)%126*.001
 out.jacket=coats[(n>>>9)%coats.length];out.hair=hair[v%hair.length]
 out.skin=skin[(n>>>16)%skin.length];out.pants=trousers[(v>>>13)%trousers.length]
 out.trainers=v&8?0xe4dacc:0x242836;out.cover=coats[(v>>>17)%coats.length]
 out.carry=(n>>>11)%4
 out.side=(hash(seed)&1)?1:-1
 if(slot===1)out.side=-out.side
 return out
}
const sample={}
// A boarding point or raised landing has no continuous shopping pavement.
// Indoor staff and guests retain the full independent visit schedule.
export function streetSlots(place){
 if(place.outdoor)return place.original&&place.type==='park'?1:0
 if(place.type==='marina'||place.type==='construction'||place.type==='pier'||place.y>1)return 0
 return place.type==='warehouse'||place.type==='lighthouse'?1:visitSlots
}
export function doorActivity(place,clock){
 if(place.outdoor)return 0
 let amount=0
 const n=streetSlots(place)
 for(let i=0;i<n;i++)amount=max(amount,visitAt(place,clock,i,sample).opening)
 return amount
}
