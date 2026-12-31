// A 26 m crossing takes a walker roughly 14 s. Allow time to clear the
// zebra before cross traffic starts, with a short all-red clearance.
// Offsets create a green wave from one junction to the next.
export const halfCycle=16,amberAt=13.2,redAt=15.25,walkUntil=2.72
export function lightPhase(t,vertical,x=0,z=0){
 const offset=8*Math.round(x/132)-9*Math.round(z/132)
 const phase=(t+offset+(vertical?0:halfCycle))%(2*halfCycle)
 return phase<0?phase+2*halfCycle:phase
}
export function streetLight(t,vertical,x,z){
 const seconds=lightPhase(t,vertical,x,z)
 return seconds<amberAt?2:seconds<redAt?1:0
}
