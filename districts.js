// 25 regions, each 2,640 m across. Roads are 132 m apart.
export const LIMIT=6600, REGION=2640, ROAD=132
export const districts=[
 'Cape Celeste','Northbreak','Astra Beach','Pearl Keys','Sunrise Sound',
 'Sierra Roja','Mistral Hills','Crown Heights','Glass Harbor','Coral Point',
 'Red Bluff','West End','Vesper Bay','Ocean Drive','Cobalt Keys',
 'Echo Canyon','Vista Gardens','Southbank','Marlin Port','Pelican Beach',
 'Mirage Valley','Ironworks','Freight Island','Signal Quay','Lighthouse Key'
]
export const themes=['coast','hills','beach','islands','islands',
 'canyon','hills','suburban','downtown','coast',
 'canyon','suburban','downtown','beach','islands',
 'canyon','suburban','downtown','port','beach',
 'hills','industrial','port','industrial','islands']
export function district(x,z){
 return 12+Math.max(-2,Math.min(2,Math.floor(x/REGION+.5)))+5*Math.max(-2,Math.min(2,Math.floor(z/REGION+.5)))
}
export function theme(x,z){return themes[district(x,z)]}
export const districtX=i=>(i%5-2)*REGION,districtZ=i=>((i/5|0)-2)*REGION
// The block index is the floor of each world coordinate / road pitch.
export function gardenLot(ix,iz){
 if(ix>=-3&&ix<3&&iz>=-3&&iz<3)return false
 if(ix>=50||iz>=50||ix< -50||iz< -50)return false
 return (ix%20===0 && iz%20===0) || (ix===0&&iz===-4) || (ix===3&&iz===0) || ((ix*3+iz*7+2)%29===0)
}
// One address per buildable block. Shoreline clusters leave open water between islands.
export function addressLot(ix,iz){
 if(ix>=50||iz>=50||ix< -50||iz< -50||gardenLot(ix,iz))return false
 if(ix>=-3&&ix<3&&iz>=-3&&iz<3)return Math.abs(ix)<=2&&Math.abs(iz+.5)<2
 const type=theme(ix*132+66,iz*132+66)
 const centre=Math.abs(ix-20*Math.round(ix/20))<=2&&Math.abs(iz-20*Math.round(iz/20))<=2
 if(centre)return true
 if(type==='islands')return false
 if(type==='canyon'||type==='hills'||type==='coast'||type==='beach')return (ix*5+iz*3)%7===0
 return (ix+iz*3)%2===0
}
export function gardenWater(x,z){
 const i=Math.floor(x/132),j=Math.floor(z/132)
 if(!gardenLot(i,j))return false
 const a=x-i*132-81,b=z-j*132-65
 return a*a/(20*20)+b*b/(16*16)<1||a>6&&a<31&&Math.abs(b)<17
}
