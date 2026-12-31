"""Head sculpture and groom in head-local metres. The same connected skin surface
runs from the chin over the nose and eyes to the occiput. Each accessory has an
independent material index and can be selected as a linked island in Blender."""
from math import exp,acos,atan2,hypot
from random import Random
rnd=Random(87)
bone=1; toggle=0
tones={};fold={};pupil=set();flutter={};expression={}
# Planes of the head, as triplets of half-width, front and rear depth by height.
profiles=[
 (-.116,.006,.080,-.058),(-.113,.025,.095,-.025),(-.103,.042,.099,.008),
 (-.088,.059,.095,.041),(-.067,.068,.096,.059),(-.044,.071,.094,.076),
 (-.024,.076,.094,.087),(-.002,.075,.092,.096),(.016,.075,.096,.103),
 (.037,.077,.095,.102),(.059,.077,.089,.094),(.081,.070,.075,.083),
 (.102,.052,.053,.064),(.116,.026,.026,.042),(.120,.001,-.005,.009)]
def clamp(v):return min(1,max(0,v))
def profile(y):
 j=0
 while j<len(profiles)-2 and y>profiles[j+1][0]:j+=1
 a,b=profiles[j:j+2];t=clamp((y-a[0])/(b[0]-a[0]))
 l,r=profiles[max(0,j-1)],profiles[min(j+2,len(profiles)-1)]
 def curve(i):
  u=(b[i]-l[i])*(b[0]-a[0])/(b[0]-l[0])
  w=(r[i]-a[i])*(b[0]-a[0])/(r[0]-a[0])
  return (1-t)*a[i]+t*b[i]+t*(1-t)*((b[i]-a[i])*(2*t-1)+u*(1-t)-w*t)
 return curve(1),curve(2),curve(3)
def gauss(x,y,a,b,w,d):return exp(-(((x-a)/w)**2+((y-b)/d)**2))
def face(x,y):
 w,front,back=profile(y)
 ax=abs(x);s=min(1,ax/w)
 f=sqrt(max(0,1-s*s))
 z=(back-front)*.5-(front+back)*.5*f
 if s==1:return z
 # A flattened facial plane with a curved temple, full cheek and hollow orbit.
 z-=.014*s*s*f*exp(-((y+.018)/.092)**4)
 z-=.0068*gauss(ax,y,.043,-.021,.025,.022)
 z+=.004*gauss(ax,y,.052,-.053,.017,.021)
 z-=.004*gauss(ax,y,.019,-.057,.018,.021)
 z+=.008*gauss(ax,y,.031,.000,.025,.015)
 z-=.0049*gauss(ax,y,.03,.017,.025,.009)
 z-=.008*gauss(ax,y,0,.002,.012,.026)
 z-=.017*gauss(ax,y,0,-.023,.009,.023)
 z-=.0168*gauss(ax,y,.001,-.033,.011,.010)
 z-=.0116*gauss(ax,y,.012,-.039,.0067,.0068)
 z-=.004*gauss(ax,y,.000,-.043,.004,.006)
 z+=.0031*gauss(ax,y,.009,-.044,.004,.003)
 z-=.0023*gauss(ax,y,.004,-.054,.0028,.007)
 z-=.0021*gauss(ax,y,.033,-.009,.017,.005)
 z+=.0018*gauss(ax,y,.025,-.014,.016,.0045)
 z+=.0025*gauss(ax,y,.017+max(0,-y-.042)*.5,-.056,.004,.014)
 z+=.0017*gauss(ax,y,.024,-.064,.005,.006)
 z+=.002*gauss(ax,y,0,-.053,.002,.006)
 z-=.004*gauss(ax,y,0,-.064,.027,.012)
 z+=.003*gauss(ax,y,0,-.079,.02,.006)
 z-=.002*gauss(ax,y,.012,-.098,.015,.012)
 return z
def addp(p,col,tone=1,blink=0,osc=0,smile=0):
 i=len(v);v.append(tuple(p));groups.append(bone);tints.append(col);opts.append(toggle)
 tones[i]=tone
 if blink:fold[i]=blink
 if osc:flutter[i]=osc
 if smile:expression[i]=smile
 return i
def quad(a,b,c,d,flip=False):
 if flip:f.extend([(c,b,a),(d,c,a)])
 else:f.extend([(a,b,c),(a,c,d)])
def sheet(cols,rows,func,reverse=False,closed=False):
 start=len(v);n=cols if closed else cols+1
 for k in range(rows+1):
  for j in range(n):
   func(j/cols,k/rows)
   if k and (j or closed):
    i=start+n*k+j;left=i-1 if j else i+n-1
    quad(left-n,left,i,i-n,reverse)
def strip(path,radius,material,steps=10,sides=6,bright=1,wave=0,blink=None):
 pts=[Vector(path(i/steps)) for i in range(steps+1)]
 # Sweep an elliptic section over an open guide, parallel-transporting the frame.
 side=None;start=len(v)
 for j,o in enumerate(pts):
  u=j/steps;axis=(pts[min(j+1,steps)]-pts[max(0,j-1)]).normalized()
  if side is None:
   seed=Vector((0,0,1)) if abs(axis.z)<.89 else Vector((1,0,0))
   side=axis.cross(seed).normalized()
  else:side=(side-axis*side.dot(axis)).normalized()
  b=axis.cross(side)
  r=radius(u) if callable(radius) else radius
  w,d=r if type(r)==tuple else (r,r)
  for k in range(sides):
   a=k*2*pi/sides
   idx=addp(o+side*(w*cos(a))+b*(d*sin(a)),material,bright*(.85+.17*cos(2*a+.28*j))*(.79+.3*sin(pi*u)) if material in [2,17,18] else bright,blink(u) if blink else 0,wave*u**2)
   prev=idx-1 if k else idx+sides-1
   if j:quad(prev-sides,prev,idx,idx-sides)
def bz(a,b,c,d):
 return lambda t:tuple(x*(1-t)**3+3*y*(1-t)**2*t+3*z*(1-t)*t*t+w*t*t*t for x,y,z,w in zip(a,b,c,d))
def headPoint(u,vv):
 # More samples per millimetre on the front and around the lower eyelids.
 a=2*pi*(u-.5);a-=.61*sin(a)
 y=-.116+.236*vv
 w,front,back=profile(y)
 x=w*sin(a)
 z=face(x,y) if cos(a)>0 else (back-front)*.5-(front+back)*.5*cos(a)
 ax=abs(x)
 eye=gauss(ax,y,.032,.003,.024,.016)
 ao=1-.38*eye-.31*gauss(ax,y,.011,-.045,.017,.005)-.09*gauss(ax,y,.058,-.055,.014,.019)
 ao-=.20*gauss(ax,y,.024,-.064,.011,.007)
 ao-=.14*gauss(ax,y,.032,-.013,.018,.0045)
 ao-=.07*gauss(ax,y,.02+max(0,-y-.042)*.45,-.056,.004,.014)
 ao-=.20*gauss(ax,y,0,-.076,.016,.0045)
 ao=1-(1-ao)*clamp((-z-.01)*23)
 addp((x,y,z),1,ao,smile=gauss(ax,y,.023,-.066,.019,.012))
sheet(102,84,headPoint,closed=True)
# Closed lip line. The lower lip is rounder and picks up a wet highlight.
def mouth(t):
 x=.0253*t
 seam=-.0647+.00098*t*t+.00067*cos(2*pi*t)+.00036*t
 upper=seam+(.004+.0022*exp(-((abs(t)-.26)/.19)**2))*(1-abs(t)**1.5)
 lower=seam-.0078*(1-t*t)
 return x,seam,upper,lower
for top in (True,False):
 def lip(u,q):
  t=2*u-1;x,mid,a,b=mouth(t)
  y=mid+(a-mid)*q if top else b+(mid-b)*q
  z=face(x,y)-.0006-(1-t*t)*(.0011+(.0019 if top else .0028)*sin(q*pi))
  addp((x,y,z),10 if top else 19,.76+.22*sin(q*pi),smile=t*t)
 sheet(32,6,lip)
def line(t):
 x,y,_,_=mouth(2*t-1)
 return x,y,face(x,y)-.00084-.0018*sin(t*pi)
strip(line,lambda t:.00012+.00042*sin(pi*t),20,26,5)
# A recessed mouth surface is revealed as the jaw opens.
def oral(u,q):
 x,mid,a,b=mouth(2*u-1)
 y=mid-(1-q)*.005*sin(pi*u)
 addp((x,y,face(x,y)-.00092*sin(pi*u)-.0005),20,.51,smile=(2*u-1)**2)
sheet(26,2,oral)
for side in (-1,1):
 s=side
 # Ear cartilage and the occluded fossae of each ear.
 oval((s*.074,-.014,.004),.012,.032,.016,1,12,8)
 oval((s*.08,-.011,-.006),.006,.019,.005,21,9,5)
 strip(lambda u:(s*(.075+.011*sin(u*pi)),.009-.045*u,-.006-.004*sin(pi*u*1.6)),.0025,1,10)
 strip(lambda t:(s*(.0056+.007*t),-.0438+.0018*sin(pi*t)+.0007*t,face(.0056+.007*t,-.0438+.0018*sin(pi*t)+.0007*t)-.00055),lambda t:.00018+.00098*sin(pi*t),20,8,5,.64)
 # Tapered eyebrow arch. Individual hairs at the wider medial end.
 def brow(t):
  x=.0105+.047*t;y=.0133+.0059*sin(pi*t**1.4)-.0027*t+.00052*s
  return (s*x,y,face(x,y)-.001)
 strip(brow,lambda t:(.00012+.00265*sin(pi*t**.64)**.62,.00046),2,24,6,.65)
 for j in range(46):
  a=j/48
  def tuft(t):
   x,y,z=brow(min(1,a+t*(.035+.105*a)))
   y+=.0023*(2*t-1)*(1-.78*a)+.00089*sin(j*2.88)+.0013*sin(pi*t)
   return x,y,face(x,y)-.0018
  strip(tuft,lambda t:.00008+(.00025+.0001*cos(1.2*j))*(1-t*t),17 if j%5==0 else 2,3,3,.78+.31*sin(7.4*j))
 # Almond-shaped cornea bounded by a sculpted upper and lower lid. The iris
 # uses real concentric surfaces so it catches a second highlight off axis.
 def lid(t):
  x=.032+.0150*t;r=max(0,1-t*t)**.82
  mid=-.00075+.0014*t
  return x,mid,mid+.0050*r*(1-.22*t),mid-.0039*r*(1+.16*t)
 def wet(x,y):
  xx=(x-.032)/.0150
  return face(x,y)-.0012-.0058*max(0,1-xx*xx)-.00068*exp(-((y+.001)/.005)**2)
 def eyeball(u,q):
  x,mid,upper,lower=lid(2*u-1);y=lower+q*(upper-lower)
  addp((s*x,y,wet(x,y)),16,.6+.39*sin(pi*q))
 sheet(24,8,eyeball,s<0)
 for radius,col,zoff in [(.00595,7,.00035),(.00539,22,.00061),(.00342,23,.00096)]:
  def iris(u,q):
   x=.0316+radius*q*sin(u*2*pi);y=-.0001+radius*q*cos(u*2*pi)
   a=lid((x-.032)/.0157)
   y=min(a[2],max(a[3],y))
   pupil.add(addp((s*x,y,wet(x,y)-zoff),col,.8+.28*sin(59*u)))
  sheet(22,3,iris,s<0,True)
 for dx,dy,r in [(-.0018,.002,.00105),(.0022,-.0014,.00038)]:
  x=.0316+dx*s;y=dy-.0001
  oval((s*x,y,wet(x,y)-.00114),r,r,.00045,24,7,4)
 for top in (True,False):
  def eyelid(u,q):
   t=2*u-1;x,mid,upper,lower=lid(t);rim=upper if top else lower
   y=rim+(.010 if top else -.007)*q*(1-.68*t*t)
   z=wet(x,rim)-.00118
   z=z*(1-q)+q*(face(x,y)+.00045)-(.0011 if top else .00036)*sin(pi*q)
   addp((s*x,y,z),1,.78+.21*q,(lower-upper-.0008)*(1-q) if top else 0)
  sheet(24,6,eyelid,(s<0)==top)
  def lash(t):
   x,mid,a,b=lid(2*t-1);y=a if top else b
   return s*x,y,wet(x,y)-.00142
  strip(lash,lambda t:.0002+(.0005 if top else .00008)*sin(pi*t),7 if top else 21,19,5,1,(0),lambda t:(lid(2*t-1)[3]-lid(2*t-1)[2]-.0008) if top else 0)
  if top:
   def crease(t):
    x,mid,a,b=lid(2*t-1);y=a+.0046
    return s*x,y,(wet(x,a)+face(x,y))*.5-.00145
   strip(crease,lambda t:.0003*sin(pi*t),21,18,4,.94,blink=lambda t:-.004*sin(pi*t))
   for n in range(22):
    u=.09+n*.039
    x,y,z=lash(u)
    h=.001+.0021*sin(u*pi)
    strip(bz((x,y,z),(x+s*.0005,y-.00024,z-.0014),(x+s*.0011,y+.00039,z-.0027),(x+s*.0018,y+h,z-.0034)),lambda t:.000045+.000165*(1-t),2,3,3,.53,0,lambda t:lid(2*u-1)[3]-lid(2*u-1)[2]-.0008)
source('hair.py')
