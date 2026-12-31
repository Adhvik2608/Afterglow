// Instance buffers have fixed pool capacity. Only the current live prefix
// needs copying. Keep one range per attribute between visible frames.
export function uploadPrefix(attr,n){
 if(!attr||n<=0)return
 attr.clearUpdateRanges()
 attr.addUpdateRange(0,n*attr.itemSize)
 attr.needsUpdate=true
}
export function uploadBatch(mesh){
 uploadPrefix(mesh.instanceMatrix,mesh.count)
 uploadPrefix(mesh.instanceColor,mesh.count)
}
