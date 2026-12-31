"""Run Blender in background from the project root. Writes four editable
character rigs plus a compact, bone-local browser mesh."""
import bpy, math, mathutils, os, base64, struct
from math import sin,cos,pi,sqrt
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
root=os.getcwd()
# Coordinates are in metres. Y up in game, Z up in Blender.
def toB(v):return (v[0],-v[2],v[1])
def sub(a,b):return tuple(v-u for v,u in zip(a,b))
def add(a,b):return tuple(v+u for v,u in zip(a,b))
swatches=[0xff5724,0xC48A6F,0x211C21,0x121926,0x293446,0x465773,0xe8e8de,0x090f18,0x17445a,0x98e0ec,0x7c443d,0xf9b031,0xb7c3d2,0xe93923,0x34363c,0x909491]
def mat(name,c):
 m=bpy.data.materials.new(name);m.diffuse_color=tuple(((c>>i&255)/255)**2.2 for i in [16,8,0])+(1,);m.roughness=.42
 if c in [0x17445a,0xb7c3d2]:m.metallic=.55;m.roughness=.2
 m.use_nodes=True
 node=m.node_tree.nodes.get('Principled BSDF')
 node.inputs['Base Color'].default_value=m.diffuse_color
 node.inputs['Roughness'].default_value=.48 if c!=0xffffff else .11
 node.inputs['Metallic'].default_value=m.metallic
 if c in [0xbc7754,0x985c42,0x7f4937,0xd49672]:
  node.inputs['Subsurface Weight'].default_value=.085
  node.inputs['Subsurface Scale'].default_value=.009
 if name.endswith(('Skin','Performance shell','Ripstop','Carbon weave','Slate')):
  skin=name.endswith('Skin')
  graph=m.node_tree
  noise=graph.nodes.new('ShaderNodeTexNoise');noise.location=(-650,-180)
  noise.inputs['Scale'].default_value=340 if skin else 220
  noise.inputs['Detail'].default_value=2.2
  coords=graph.nodes.new('ShaderNodeTexCoord');coords.location=(-860,-100)
  bump=graph.nodes.new('ShaderNodeBump');bump.location=(-380,-180)
  bump.inputs['Strength'].default_value=.16 if skin else .26
  bump.inputs['Distance'].default_value=.00026 if skin else .00054
  graph.links.new(coords.outputs['Object'],noise.inputs['Vector'])
  graph.links.new(noise.outputs['Fac'],bump.inputs['Height'])
  graph.links.new(bump.outputs['Normal'],node.inputs['Normal'])
  if not skin:node.inputs['Sheen Weight'].default_value=.24;node.inputs['Roughness'].default_value=.76
 if name.endswith(('Hair','Copper','Chocolate')):node.inputs['Roughness'].default_value=.35
 if name in ['Sclera','Iris','Pupil','Catchlight']:
  node.inputs['Coat Weight'].default_value=.06 if name in ['Iris','Pupil'] else .33
  node.inputs['Specular IOR Level'].default_value=.08
  node.inputs['Roughness'].default_value=.225
 return m
materials=[mat('Vesper / '+s,c) for s,c in zip(['Performance shell','Skin','Hair','Carbon weave','Ripstop','Slate','Ivory','Rubber','Polarised glass','Sky','Lip','Gold','Brushed','Vermilion','Graphite','Grey'],swatches)]
v=[];f=[];groups=[];tints=[];opts=[]
bone=0;toggle=0
# Blended profiles for the cheek, jaw, windbreaker, tailored cargo trousers and sneakers.
def loft(rows,col,n=16,offset=(0,0,0),squareness=1):
 rows=sorted(rows,key=lambda r:r[0]);start=len(v)
 def ex(x):return math.copysign(abs(x)**squareness,x)
 for i,row in enumerate(rows):
  y,w,d,*others=row;z=others[0] if others else 0;x=others[1] if len(others)>1 else 0
  for j in range(n):
   a=2*pi*j/n
   v.append(add(offset,(x+w*ex(sin(a)),y,z-d*ex(cos(a)))))
   groups.append(bone);tints.append(col);opts.append(toggle)
   if i:
    k=start+i*n+j;l=start+i*n+(j+1)%n
    f.extend([(k-n,k,l),(k-n,l,l-n)])
 f.append(tuple(range(start,start+n)));f.append(tuple(reversed(range(len(v)-n,len(v)))))
def oval(p,w,h,d,col,n=10,r=6):
 loft([(h*sin(t),w*cos(t),d*cos(t)) for t in [(-.499+.998*i/r)*pi for i in range(r+1)]],col,n,p)
def box(p,w,h,d,col):
 loft([(-h,w*.94,d*.95),(-h*.74,w,d),(h*.74,w,d),(h,w*.94,d*.95)],col,8,p,.25)
def stitch(a,b,r,col):
 u=Vector(a);dv=Vector(b)-u
 if dv.length==0:return
 q=dv.to_track_quat('Y','Z');k=len(v);loft([(0,r,r),(dv.length,r,r)],col,6)
 for j in range(k,len(v)):v[j]=tuple(u+q@Vector(v[j]))
def source(name):exec(compile(open(name).read(),name,'exec'),globals())
for name,c in zip(['Sclera','Chocolate','Copper','Lower lip','Occlusion','Crease','Iris','Pupil','Catchlight'],[0xc4b9aa,0x302326,0x452c21,0xa06152,0x391c1a,0x764532,0x304439,0x0a0608,0xffffff]):
 materials.append(mat(name,c));swatches.append(c)
source('wardrobe.py')
source('visages.py')
# Rest positions. Each body panel is attached to a named Blender bone.
names=['Spine','Head','Arm.L','Arm.R','Forearm.L','Forearm.R','Thigh.L','Thigh.R','Calf.L','Calf.R','Foot.L','Foot.R','Hips']
roots=[(0,.91,0),(0,1.542,-.034),(-.222,1.315,0),(.222,1.315,0),(-.222,.992,0),(.222,.992,0),(-.1,.91,0),(.1,.91,0),(-.1,.472,0),(.1,.472,0),(-.1,.074,0),(.1,.074,0),(0,.91,0)]
tips=[(0,.47,0),(0,.15,0)]+[(0,-.323,0)]*4+[(0,-.438,0)]*2+[(0,-.398,0)]*2+[(0,0,-.18)]*2+[(0,.1,0)]
parents=[12,0,0,0,2,3,12,12,6,7,8,9,None]
def player(name,x,slim,hair,outfit,coat,skin,lock):
 arm=bpy.data.armatures.new(name+' / Rig')
 obj=bpy.data.objects.new(name,arm)
 bpy.context.collection.objects.link(obj);bpy.context.view_layer.objects.active=obj
 bpy.ops.object.mode_set(mode='EDIT')
 for i,n in enumerate(names):
  b=arm.edit_bones.new(n);b.head=toB(roots[i]);b.tail=toB(add(roots[i],tips[i]))
 for i,p in enumerate(parents):
  if p!=None:arm.edit_bones[i].parent=arm.edit_bones[p]
 bpy.ops.object.mode_set(mode='OBJECT')
 mesh=bpy.data.meshes.new(name+' / Model')
 selected={0,hair+2,10+outfit}
 if hair==1:selected.add(6)
 indices=[i for i in range(len(v)) if opts[i] in selected]
 ids={i:k for k,i in enumerate(indices)}
 faces=[[ids[i] for i in face] for face in f if opts[face[0]] in selected]
 def vertex(i):
  a,b,c=v[i]
  if groups[i]==1:
   jaw=clamp((-b-.02)*12)
   a*=1+(.025-.141*slim)*jaw
   b*=1-.048*slim
   c*=1-.044*slim
   a*=1.05;b*=1.035
  if groups[i] in (2,3) and b>-.19:a*=.91
  return toB(add((a,b,c),roots[groups[i]]))
 mesh.from_pydata([vertex(i) for i in indices],[],faces)
 body=bpy.data.objects.new(name+' / '+['Velocity','Riviera','Cargo'][outfit],mesh)
 bpy.context.collection.objects.link(body)
 for m in materials:mesh.materials.append(m)
 for j,color in [(0,coat),(1,skin),(2,lock)]:mesh.materials[j]=mat(name+' / '+materials[j].name.split('/')[-1],color)
 for poly in mesh.polygons:poly.use_smooth=True;poly.material_index=tints[indices[poly.vertices[0]]]
 for i,n in enumerate(names):body.vertex_groups.new(name=n).add([k for k,j in enumerate(indices) if groups[j]==i],1,'REPLACE')
 body.parent=obj;obj.location.x=x;obj.scale=(.90,.96,.966) if slim else (1,1,1)
 body.modifiers.new('Shared pose','ARMATURE').object=obj
 mesh.update()
 body.shape_key_add(name='Rest')
 for label,values in [('Blink',fold),('Smile',expression),('Breeze',flutter)]:
  key=body.shape_key_add(name=label)
  for i,w in values.items():
   if i not in ids:continue
   pos=key.data[ids[i]].co
   if label=='Blink':pos.z+=w;pos.y-=w*.2
   elif label=='Smile':pos.z+=w*.004
   else:pos.x+=w*.022;pos.y-=w*.015
  if label=='Blink':
   for frame,amt in [(1,0),(35+int(x*7),0),(37+int(x*7),1),(40+int(x*7),0),(92+int(x*3),0),(94+int(x*3),1),(97+int(x*3),0),(121,0)]:
    key.value=amt;key.keyframe_insert(data_path='value',frame=frame)
 return body
player('Kai',-.41,False,0,0,0xf05523,0xbc7754,0x291a15)
player('Sol',.41,True,1,0,0x16b6ba,0x985c42,0x1d1215)
player('Milo',-1.23,False,2,1,0x65888b,0x7f4937,0x141315)
player('Rae',1.23,True,3,2,0x8a3651,0xd49672,0x633129)
source('motion.py')
web=bpy.data.meshes.new('Packed')
web.from_pydata([toB(pt) for pt in v],[],f);web.update();web.calc_loop_triangles()
assert len(v)<65535
data=bytearray(struct.pack('<II',len(v),len(web.loop_triangles)))
for i,pt in enumerate(v):
 normal=web.vertices[i].normal
 data+=struct.pack('<hhhbbbBBBbbbb',*[round(x*32000) for x in pt],*[round(x*127) for x in (normal.x,normal.z,-normal.y)],groups[i],tints[i],opts[i],min(127,round(tones.get(i,1)*96)),max(-127,round(fold.get(i,0)*10000)),round(flutter.get(i,0)*120),-127 if i in pupil else round(expression.get(i,0)*120))
for tri in web.loop_triangles:data+=struct.pack('<HHH',*tri.vertices)
print('Mesh',len(v),len(web.loop_triangles),'packed',len(data))
# Group equal channels then delta code them before raw DEFLATE. Packing is
# deterministic and lossless relative to the original quantised buffer.
import zlib
n=len(v);m=len(web.loop_triangles)*3
packed=bytearray(data[:8])
for i in range(16):
 col=data[8+i:8+16*n:16]
 packed.extend((a-b)&255 for a,b in zip(col,b'\0'+col))
indices=struct.unpack_from('<%dH'%m,data,8+16*n)
deltas=[a-b for a,b in zip(indices,(0,)+indices)]
packed.extend(i&255 for i in deltas)
packed.extend((i>>8)&255 for i in deltas)
enc=zlib.compressobj(9,zlib.DEFLATED,-15)
data=enc.compress(packed)+enc.flush()
print('Compressed',len(data))
open('drivers-asset.js','w').write('export const meshData="'+base64.b64encode(data).decode()+'"\nexport const colors='+str(swatches)+'\n')
bpy.data.meshes.remove(web)
# Editable portrait studio, characters deliberately lit from both sides.
scene=bpy.context.scene
scene.world=bpy.data.worlds.new('Blue hour');scene.world.color=(.027,.045,.081)
def orient(ob,at):
 ob.rotation_euler=(Vector(at)-ob.location).to_track_quat('-Z','Y').to_euler()
for name,pos,energy,tint,width in [('Key',(-2.2,2.8,3.6),320,(1,.81,.67),3),('Softbox',(3,2.3,2),185,(.60,.76,1),2.7),('Edge',(-1.6,-2.9,2.6),500,(.38,.72,1),1.9),('Rim',(1.7,-2.1,2.4),350,(1,.46,.25),1.5)]:
 d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.color=tint;d.shape='DISK';d.size=width
 ob=bpy.data.objects.new(name,d);scene.collection.objects.link(ob);ob.location=pos;orient(ob,(0,0,1))
for name,pos,at,lens in [('Cast',(0,6.25,1.31),(0,0,.95),60),('Portrait',(-.73,1.62,1.61),(-.41,0,1.53),83)]:
 ob=bpy.data.objects.new(name,bpy.data.cameras.new(name));ob.data.lens=lens;ob.location=pos;orient(ob,at);scene.collection.objects.link(ob)
source('studio.py')
scene.camera=bpy.data.objects['Cast'];scene.render.resolution_x=1800;scene.render.resolution_y=1000
scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=True
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=bpy.data.objects['Kai']
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sh=area.spaces.active;sh.shading.color_type='MATERIAL'
  sh.overlay.show_overlays=False;sh.region_3d.view_location.z=.92;sh.region_3d.view_distance=4.35
  sh.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Drivers.blend'),compress=True)
