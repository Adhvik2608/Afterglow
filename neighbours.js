// Conversation prompts use nearby simulated residents. Each one recommends
// a reachable local venue, then remembers the recommendation for this visit.
import {district,districts} from './districts.js'
import {closest} from './addresses.js'
export const names=['Zia','Remy','Cal','Rae','Teo','Mira','Asa','Luz','Arlo','Tess','Jo','Lio','Nico','Azra','Mar','Izzy']
const phrases=[
 'There’s a little place off this road where you can catch your breath.',
 'The espresso here is good. I’ll mark the café for you.',
 'New jackets came in this week. Try one on.',
 'I know a crew that can get those panels straightened out.',
 'Pick up something for the road before you head out.',
 'Take the garden path past the lights. You can hear the falls from there.'
]
export function meetLocal(g,i){
 const p=g.crowd[i],r=district(g.x,g.z)
 const k=g.damage>.18?3:g.rain>.35&&i%3===0?1:g.boost<.6?4:(i+Math.floor(p.phase)*5+r)%6
 const a=closest(r,k,g.x,g.z)
 p.chatUntil=g.time+4.6;p.social=true;g.shared?.greet(i)
 return {place:a,line:names[i%16]+'   /   '+phrases[k]+'   ·   GPS set in '+districts[r]}
}
export function nearResident(g){
 let winner=-1,d=4.75*4.75
 for(let i=0;i<g.walkers;i++){
   const p=g.crowd[i]
   if(p.panic||p.cross||p.wait||!p.active)continue
   const dist=(p.x-g.x)**2+(p.z-g.z)**2
   if(dist<d){winner=i;d=dist}
 }
 return winner
}
