"""Shadow-catching cyclorama and recessed practicals for the editable cast view."""
def studio():
 # The backdrop bends away from the floor to avoid a hard horizon.
 path=[(4,-.018),(-1.6,-.018)]
 for j in range(1,25):
  t=j*pi/48
  path.append((-1.6-.91*sin(t),.892-.91*cos(t)))
 path.extend([(-2.51,2.25),(-2.51,4)])
 mesh=bpy.data.meshes.new('Midnight cove')
 mesh.from_pydata([(x,y,z) for y,z in path for x in (-5,5)],[],[(i*2,i*2+2,i*2+3,i*2+1) for i in range(len(path)-1)])
 for p in mesh.polygons:p.use_smooth=True
 cove=bpy.data.objects.new('Studio / Cove',mesh);scene.collection.objects.link(cove)
 wall=mat('Blue graphite',0x212936);mesh.materials.append(wall)
 wall.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.34
 for i in (-1,1):
  for j in range(3):
   bpy.ops.mesh.primitive_cube_add(location=(i*(2.01+.086*j),-2.37,1.15))
   bar=bpy.context.object;bar.name='Studio / '+('Sunset' if i==1 else 'Ocean')+' strip '+str(j+1)
   bar.dimensions=(.018,.015,2.55);bar.rotation_euler[1]=.21
   bulb=mat(bar.name,0x101525);node=bulb.node_tree.nodes['Principled BSDF']
   node.inputs['Emission Color'].default_value=(1,.14,.045,1) if i==1 else (.04,.51,1,1)
   node.inputs['Emission Strength'].default_value=4.2-j*1.1
   bar.data.materials.append(bulb)
studio()
