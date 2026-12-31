"""Afterglow's head-local hair guides, sourced at the end of visages.py.
The scalp, roots and nape are shared. The cap replaces the upper groom.
Lock guides below use millimetres, with the face towards negative Z."""
from random import Random
from math import asin
bone=1
toggle=0

def make_groom():
 global toggle
 rand=Random(42571)
 rnd=rand.uniform
 start=len(v)
 def edge(a):
  q=abs(atan2(sin(a),cos(a)))
  def fade(x,width):
   t=clamp((q-x)/width)
   return t*t*(3-2*t)
  # Slight widow's peak, points in front of the ears, broken nape.
  return (57+5*sin(4*q)-39*fade(.71,.51)-38*exp(-((q-1.325)/.108)**2)
          -92*fade(1.63,.88)+3*sin(3*a)+1.25*cos(19*a)+1.7*sin(32*a))
 def scalp(a,t,lift=0):
  blend=sin(t*pi*.5)
  y=edge(a)*(1-blend)+119.6*blend
  w,front,back=profile(y*.001)
  x=w*sin(a)
  z=face(x,y*.001) if cos(a)>0 else (back-front)*.5-(front+back)*.5*cos(a)
  n=Vector((sin(a),max(-.45,(y-34)*.012),-cos(a))).normalized()
  return Vector((x*1000,y,z*1000))+n*(2.6+lift+1.3*blend)
 def point(p,m,t=1,w=0):
  return addp(Vector(p)*.001,m,t,osc=w)
 def lock(guide,w,d,m=2,steps=8,n=5,wave=.08,tone=1,axis=None):
  # Sweep flattened locks in a parallel frame. Unequal radii, a curved
  # outline and a small moving ridge catch different bands of light.
  path=[Vector(guide(i/steps)) for i in range(steps+1)]
  prev=point(path[0],m,.68*tone)
  width=None
  for i in range(1,steps):
   u=i/steps;o=path[i]
   tangent=(path[i+1]-path[i-1]).normalized()
   if width is None:
    out=Vector(axis) if axis else o-Vector((0,28,6))
    width=out.cross(tangent).normalized()
   else:width=(width-tangent*width.dot(tangent)).normalized()
   norm=tangent.cross(width)
   r=sin(pi*u)**.55*(1.21-.45*u)
   if toggle==5:r=sin(pi*u)**.26*1.06
   base=len(v)
   for j in range(n):
    a=(j/n-.25)*2*pi+.29*sin(5*u)
    point(o+r*(width*w*cos(a)+norm*d*sin(a)),m,
      tone*(.79+.18*sin(a)+.13*sin(2*a+1.2*u)),wave*u**1.8)
   for j in range(n):
    a,b=base+j,base+(j+1)%n
    if i==1:f.append((prev,b,a))
    else:quad(a-n,b-n,b,a)
  tip=point(path[-1],m,.86*tone,wave)
  for j in range(n):f.append((base+j,base+(j+1)%n,tip))
 def tint(j):return [2,2,17,2,18,2,17,2,2][j%9]
 def crown(u,q):
  a=2*pi*(u-.5)
  point(scalp(a,q*.96,-2.55 if not q else .2*cos(37*a)),2,.6+.23*q+.09*sin(29*a+5*q))
 sheet(64,13,crown,closed=True)
 top=point((0,123.7,6),2,.66)
 for j in range(64):f.append((top,top-64+(j+1)%64,top-64+j))
 # Short swept roots break the edge all the way around to the nape.
 for j in range(67):
  a=(j+rnd(-.4,.4))*2*pi/67-pi
  length=rnd(.085,.22)
  slope=.1*sin(a)+rnd(-.041,.05)
  lock(lambda t:scalp(a+slope*t,length*t-.015,.6*sin(pi*t)),rnd(.44,1.72),.8,tint(j),4,3,.022,.84)
 # Six-panel cap, bound visor, piped panel joins and contrast embroidery.
 toggle=1
 def shell(a,t):
  b=t*1.541
  return Vector((90*cos(b)*sin(a),31+12*cos(a)*cos(b)+112*sin(b),6-116*cos(b)*cos(a)))
 sheet(28,8,lambda u,q:point(shell(2*pi*u,q),3,.8+.16*q+.07*cos(12*pi*u)),closed=True)
 for j in range(6):
  lock(lambda t:shell((j+.5)*pi/3,t),1.08,.9,5,8,4,0,.68)
 for j in range(2):
  lock(lambda t:shell(2*pi*t,.008+.028*j),1.45,1.28,3,32,4,0)
 def peak(u,q):
  a=(u-.5)*pi
  return (86*sin(a),46-12*sin(a)**2+5*q-6*q*q,-8-64*cos(a)-114*q*cos(a))
 for up in (True,False):
  sheet(20,4,lambda u,q:point(Vector(peak(u,q))+Vector((0,2 if up else -2,0)),3,1 if up else .55),not up)
 lock(lambda t:peak(t,1),2,1.9,0,24,4,0)
 for s in (-1,1):
  stitch((s*.014,.084,-.103),(0,.066,-.111),.0026,0)
  stitch((s*.016,.092,-.099),(s*.006,.078,-.106),.0011,6)
 oval((0,.145,.006),.007,.003,.007,3,10,4)
 # Kai. An asymmetric wave brushed across the part. Offset smaller
 # secondary locks rise out of the sweep and fall back into the crown.
 toggle=2
 for j in range(34):
  t=(j+rnd(.06,.94))/34;x=2*t-1
  root=scalp(x*1.09,.019)
  a=x*.98
  h=1-.67*x*x+rnd(-.09,.1)
  p=bz(root,(74*a+32,75+65*h,-126+53*x*x),
       (57*x-53,89+103*h,-22+17*x),(51*x-18,58+36*h,83-21*x*x))
  lock(p,rnd(5.2,8.5),rnd(5.8,9.7),tint(j),11,6,rnd(.04,.16),rnd(.86,1.14))
  if j%3==1:
   lock(lambda t:Vector(p(t))+Vector((1,8*sin(pi*t),-9*sin(2*pi*t))),1.3,1,17,9,3,.24)
 for s in (-1,1):
  for j in range(22):
   a=1.02+2*j/22
   h=.56+.139*abs(sin(a))
   curve=lambda t:scalp(s*(a+.13*t),h*(1-t)+.062*t,7*sin(pi*t))
   lock(curve,rnd(4,8),3.5,tint(j),7,5,.04)
  for j in range(4):
   x=46+j*5
   lock(bz((s*x,83,-60),(s*(x+20),99-j*7,-105),(s*66,60,-80),(s*(59+j*3),35-j*6,-67+j*4)),2.9,2.3,tint(j),8,4,.21)
 # Sol. Mirrored loose part and face-framing waves drawn back to the tie.
 toggle=3
 for s in (-1,1):
  for j in range(21):
   u=(j+rnd(0,.75))/21
   root=scalp(s*.018,.04+.94*u)
   h=sin(u*pi/2)
   p=bz(root,(s*(84-69*h**3),72+76*h,-121+68*u),
         (s*(138-129*h**3),-12+155*h,68),(s*12,42,121))
   lock(p,rnd(6.3,10.6),rnd(5.7,9.3),tint(j),11,5,.052,rnd(.86,1.13))
   if not j%3:
    lock(lambda t:Vector(p(t))+Vector((s*8,7,-6))*sin(pi*t),1.54,1.2,17,10,3,.16)
  for j in range(8):
   a=s*(1.31+.225*j)
   lock(lambda u:scalp(a*(1-u)+s*pi*u,(.08+.025*j)*(1-u)+.36*u,8*sin(pi*u)),6,4,tint(j),7,5,.033)
  for j in range(6):
   x=s*(62+3*j)
   lock(bz((s*42,70,-77),(s*(82+4*j),30,-87),(x,-16,-82+j*3),(s*(54+5*j+7*sin(3*j)),-81+j*8,-52+j*2)),
        rnd(1.4,3.7),2.3,tint(j),9,4,.31+.04*j)
 # Gather the short rear layers into the band.
 for s in (-1,1):
  for j in range(7):
   a=s*(1.55+.18*j)
   lock(lambda t:scalp(a+(s*pi-a)*t,.66-.34*t,5*sin(pi*t)),4.6,3,tint(j),7,4,.052)
 toggle=6
 oval((0,.041,.123),.028,.024,.032,7,12,6)
 for j in range(27):
  a=2*pi*j/27
  x,z=sin(a),cos(a)
  end=-252+24*sin(4*a)+rnd(-21,15)
  p=bz((16*x,43,115+16*z),(56*x,70+14*z,237+48*z),(-33+59*x,-173,218+50*z),(22+32*x,end,183+29*z))
  lock(lambda t:Vector(p(t))+Vector((7*sin(13*t+a),0,5*cos(15*t+a))),rnd(6,14),rnd(6,12),tint(j),12,5,rnd(.73,1),axis=(x,0,z))
  if j%3==0:lock(p,1.5,1,17,12,3,.97)
 # Milo. Staggered coils taper over the temples and nape. Their roots
 # lie just below the undercut and the irregular tips return toward it.
 toggle=4
 for k,n in enumerate((23,23,22,19,15,10,5)):
  for j in range(n):
   a=(j+k*.43+rnd(-.19,.19))*2*pi/n
   q=(k+rnd(.16,.88))/7
   q=.59*q+.41*2/pi*asin(q)
   o=scalp(a,q)
   across=(scalp(a+.04,q)-scalp(a-.04,q)).normalized()
   up=(scalp(a,q+.02)-scalp(a,q-.02)).normalized()
   normal=up.cross(across).normalized()
   r=rnd(10.8,14.3)*(.57+.52*min(1,q*4))
   omega=rnd(5.8,8.4);phase=rnd(0,2*pi)
   def coil(t):
    z=phase+omega*t
    return o+r*((across*cos(z)+up*sin(z))*(.7+.22*sin(pi*t))+normal*(1.42*sin(pi*t)-.25))
   lock(coil,r*.81,r*.76,tint(j),7,4,.063,rnd(.82,1.16),normal)
   if (j+k)%4==1:lock(lambda t:coil(t)+normal*6,1.65,1.5,17,8,3,.11)
 # Rae. A side part swept diagonally into a graduated bob. Long side
 # sections bend in below the jaw, with shorter layers in front of the ear.
 toggle=5
 for j in range(47):
  a=.92+(j+rnd(-.4,.4))/46*(2*pi-1.84)
  x,z=sin(a),-cos(a)
  l=109+rnd(-13,18)
  end=-107-33*abs(x)+12*cos(3*a)+rnd(-12,12)
  p=bz((23,119,28*z),(x*l,151+rnd(-11,15),z*143),
       (x*145,-80,z*159),(x*90-3,end,z*113+26))
  lock(lambda t:Vector(p(t))+Vector((5*sin(t*10+a),0,4*cos(t*13+a))),rnd(9,13),rnd(8,13),tint(j),10,5,rnd(.28,.52))
  if j%5==0:
   lock(lambda t:Vector(p(t))+Vector((11*x,6,10*z))*sin(pi*t),1.72,1.4,17,10,3,.56)
 for s in (-1,1):
  for j in range(13 if s<0 else 8):
   u=j/13
   root=(23+2*s,84+40*u,-66+63*u)
   p=bz(root,(12+40*s,57+109*u,-128+42*u),(s*(94+13*u),22+69*u,-93+37*u),(s*(76+8*u),-25-57*u,-39+23*u))
   lock(p,rnd(5.2,9),rnd(4,7),tint(j),10,5,.25+rnd(0,.12))
   if not j%2:lock(lambda t:Vector(p(t))+Vector((s*5,-4,-7))*sin(pi*t),1,.9,2,9,3,.38)
 for j in range(7):
  path=bz((22,88+j*2,-64),(5,58+j*3,-106),(-58,26+j*5,-99),(-77+j,6-4*j,-49))
  lock(path,1.38,.91,tint(j),9,3,.21)
 toggle=0
 print('Groom vertices',len(v)-start)
make_groom()
