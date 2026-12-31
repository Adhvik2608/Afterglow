import {routeStops} from './infrastructure.js'
import {district} from './districts.js'
// Angles in radians, coordinates in metres. Scenic stops switch to a
// parked car so their boarding and collision rules match the rest of the road.
export const overlooks=[
 ['Star Tide Pier',-5346,-5148,0,'Cape Celeste’s illuminated Ferris wheel above the wooden pier. Try Night in the garage.'],
 ['Ocean Drive',2640,0,-.46,'Look west for a skyline of Art Deco hotels. Drive north to follow the neon strip.'],
 ['Mistral Heights',-2706,-2640,0,'Catch the hilltop sign from the boulevard at sunset.'],
 ['Red Bluff Station',-5346,0,0,'A roadside stop between sandstone ridges and the long western avenues.'],
 ['Celeste Beach',-5214,-5280,0,'Seafront courts, workout equipment, lifeguard stands and palms.'],
 ['Coral Causeway',5256,0,Math.PI/2,'Head east through the keys on the coastal crossing.'],
 ['Copper Ridge',-1386,-1324,0,'Drive north along the ochre trail. Stop on the crest and press F to explore the ridge on foot.'],
 ['Sunset Dunes',1386,128,0,'Head north between the palms. Sand slows the car, especially on the climb.'],
 ...routeStops
].map(([name,x,z,a,blurb],i)=>({name,x,z,a,id:10000+i,kind:6,r:district(x,z),blurb}))
export const specialName=(id,k)=>id<10000&&id%3===1?(k===4?'Aurelia Resort':k===3?'Vesper Collection':''):''
