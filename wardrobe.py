"""Garment patterns for the Vesper avatar. Coordinates in metres, bone-local,
Y up and -Z forward. Run in the mesh namespace supplied by make-drivers.py.
The only exported data are additions to v, f, groups, tints and opts.
"""
def _tailor_vesper():
    from math import sin, cos, pi, exp, floor, copysign
    from mathutils import Vector
    tau=2*pi
    slot=joint=0
    dye,skin,carbon,rip,slate,chalk,rubber,gold,metal,denim,grey=0,1,3,4,5,6,7,11,12,14,15

    def emit(p,c):
        v.append(tuple(p));groups.append(joint);tints.append(c);opts.append(slot)

    def grid(rows,c,closed=True,cap=True):
        n=len(rows[0]);base=len(v)
        for i,row in enumerate(rows):
            for j,p in enumerate(row):
                emit(p,c(i,j) if callable(c) else c)
                if i and (closed or j+1<n):
                    k=base+i*n+j;l=base+i*n+(j+1)%n
                    f.extend(((k-n,k,l),(k-n,l,l-n)))
        if closed and cap:
            f.append(tuple(range(base,base+n)))
            f.append(tuple(reversed(range(len(v)-n,len(v)))))

    def pipe(points,r,c,n=5):
        # Parallel transport keeps zipper tape and welts from twisting around bends.
        pts=[Vector(p) for p in points]
        ring=[];x=None
        for i,p in enumerate(pts):
            axis=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
            if x is None:x=axis.orthogonal().normalized()
            else:x=(x-axis*x.dot(axis)).normalized()
            z=x.cross(axis)
            w=r[i] if isinstance(r,list) else r
            ring.append([tuple(p+w*(x*sin(j*tau/n)-z*cos(j*tau/n))) for j in range(n)])
        grid(ring,c)

    def body(rows,c,n=20,power=.91,folds=0,phase=0,warp=None):
        # Rings are asymmetric about the centre line. The cloth bias changes
        # down each limb, preserving the direction of tension at a bent joint.
        rr=[]
        def signed(q):return copysign(abs(q)**power,q)
        for i,row in enumerate(rows):
            y,w,d,*o=row;z=o[0] if o else 0;x=o[1] if len(o)>1 else 0
            ring=[]
            for j in range(n):
                a=j*tau/n
                fw=max(0,1-abs(cos(a))**7)
                t=i/(len(rows)-1)
                wave=sin(4*a+phase+12*t)
                wa=(.34*wave+.55*cos(a*7-3*t+phase)+.3*sin(11*a+9*t))*folds
                bias=(.59*sin(2*a+phase+10*t)+.31*cos(3*a-phase+5*t))*folds
                delta=(0,0,0) if warp is None else warp(a,y,t)
                ring.append((x+(w+wa)*signed(sin(a))+delta[0],y+bias*fw+delta[1],z-(d+wa)*signed(cos(a))+delta[2]))
            rr.append(ring)
        grid(rr,c)
        # Reuse the draped surface for raised applique, seam and piping points.
        def sample(a,y,h=.002):
            i=0
            while i<len(rows)-2 and y>rows[i+1][0]:i+=1
            t=max(0,min(1,(y-rows[i][0])/(rows[i+1][0]-rows[i][0])))
            u=a*n/tau;j=floor(u);u-=j
            first=rr[i][j%n];second=rr[i][(j+1)%n]
            third=rr[i+1][j%n];fourth=rr[i+1][(j+1)%n]
            # Same diagonal as grid(), so even tight binding follows a soft fold.
            q=[first[k]*(1-max(t,u))+fourth[k]*min(t,u)+second[k]*max(0,u-t)+third[k]*max(0,t-u) for k in range(3)]
            return (q[0]+sin(a)*h,q[1],q[2]-cos(a)*h)
        return sample

    def patch(shape,rows,c,n=6,h=.003):
        # Rows describe the lower and upper edges on the tailored surface.
        rr=[]
        for row in rows:
            y,a,b,*rest=row
            yy=rest[0] if rest else y
            rr.append([shape(a+(b-a)*j/n,y+(yy-y)*j/n,h) for j in range(n+1)])
        grid(rr,c,False)

    def welt(shape,points,w,c,h=.004,n=4):
        pipe([shape(a,y,h) for a,y in points],w,c,n)

    def stud(shape,a,y,r,c,h=.006):
        pipe([shape(a,y,h),shape(a,y,h+.0025)],[r,r*.8],c,7)

    def vmark(shape,a,y,scale=1):
        for side in (-1,1):
            q=[(a+side*.132*scale,y+.017*scale),(a,y-.019*scale)]
            welt(shape,q,.004*scale,chalk,.009)
        welt(shape,[(a-.042*scale,y+.018*scale),(a+.01*scale,y+.003*scale),(a+.055*scale,y+.018*scale)],.003*scale,dye,.010)

    def rib(shape,low,hi,col,n=24,lift=.002):
        patch(shape,[(low,-pi,pi),(hi,-pi,pi)],col,n,lift)

    def zipline(shape,rows,a=0,width=.0055):
        pts=[(a,y) for y in rows]
        welt(shape,pts,width,carbon,.003,6)
        welt(shape,pts,.00165,metal,.003+width,4)
        welt(shape,[(a,rows[-1]-.006),(a+.026,rows[-1]-.031)],.004,metal,.011,6)

    # Shared neck and pelvis. Trapezius wedges taper under the collar line.
    body([(.386,.11,.079,.007),(.426,.104,.084,.008),(.466,.075,.068,.005),
          (.5,.061,.061,-.003),(.535,.058,.059,-.011),(.57,.064,.063,-.019)],skin,20)
    joint=12
    hips=body([(-.121,.086,.066,.021),(-.113,.123,.094,.022),(-.084,.158,.117,.019),
               (-.06,.174,.129,.016),(-.022,.18,.134,.015),(.012,.17,.117,.008),
               (.048,.161,.11)],carbon,24,.81,.002)
    rib(hips,.003,.039,rubber)
    for side in (-1,1):
        patch(hips,[(-.088,pi+side*.51,pi+side*.57),(-.04,pi+side*.51,pi+side*.57),
                    (.035,pi+side*.52,pi+side*.58)],rip,2)

    # One pattern for both legs. Knee shaping follows the patella on the thigh
    # with a separate overlapping gusset on the lower leg for the crouch pose.
    for i,side in enumerate((-1,1)):
        joint=6+i
        def bend(a,y,t):
            gather=exp(-((y+.37)/.065)**2)
            return (0,.014*gather*cos(a+side*1.1),.013*cos(a*2)*gather*sin(y*51))
        thigh=body([(-.492,.038,.039,.004),(-.469,.058,.061,.003),(-.445,.068,.071,-.002),
            (-.423,.072,.075,-.005),(-.406,.071,.076,-.003),(-.39,.066,.071,.001),
            (-.374,.069,.081,.003),(-.358,.074,.079,.003),(-.346,.07,.079,-.001),
            (-.318,.075,.085,-.003),(-.276,.077,.09,-.003),(-.248,.08,.089,-.004),
            (-.201,.087,.101,-.004),(-.155,.091,.107,.001),(-.13,.094,.109,.007),
            (-.109,.091,.105,.009),(-.098,.087,.099,.01),(-.078,.088,.096,.011),
            (-.043,.086,.093,.013),(-.01,.079,.085,.012),(.031,.072,.076,.008)],carbon,16,.86,.0035,i*1.4,bend)
        edge=side*pi/2
        welt(thigh,[(edge+.04*side,y) for y in [-.403,-.359,-.31,-.23,-.15,-.086,-.037]],.0019,rip)
        welt(thigh,[(side*a,y) for a,y in [(1.48,-.157),(1.31,-.131),(1.01,-.099),(.87,-.073)]],.004,rubber)
        # Stitched crescent-shaped utility pocket, internal welt and tab.
        patch(thigh,[(-.28,edge-.24,edge+.27),(-.267,edge-.43,edge+.41),(-.229,edge-.44,edge+.43),
                    (-.188,edge-.44,edge+.43),(-.17,edge-.42,edge+.42)],rip,6,.004)
        patch(thigh,[(-.2,edge-.445,edge+.44),(-.192,edge-.44,edge+.44),(-.166,edge-.43,edge+.42)],denim,6,.007)
        welt(thigh,[(edge+t,-.198) for t in [-.43,-.21,0,.22,.42]],.002,rubber,.008)
        stud(thigh,edge,-.186,.004,metal,.01)
        for front in [-1,1]:
            welt(thigh,[(front*.86,-.346),(front*.44,-.333),(0,-.33)],.0018,rip)
        joint=8+i
        calf=body([(-.444,.047,.048,.002),(-.422,.052,.055,.003),(-.408,.052,.053,.006),
             (-.39,.057,.059,.007),(-.367,.054,.052,.007),(-.35,.058,.059,.004),
             (-.334,.054,.057,.005),(-.295,.057,.058,.005),(-.217,.062,.067,.013),
             (-.155,.068,.076,.014),(-.121,.071,.079,.018),(-.083,.071,.077,.015),
             (-.054,.068,.072,.007),(-.034,.071,.077,.005),(-.011,.067,.068,.004),
             (.022,.062,.058,.003),(.044,.038,.041)],carbon,16,.88,.0031,.75+i*1.3,
             lambda a,y,t:(0,.009*sin(a*2+1)*cos(y*21),.004*cos(y*57+a)))
        rib(calf,-.424,-.396,rubber,16)
        welt(calf,[(edge,y) for y in [-.39,-.366,-.348,-.306,-.237,-.16,-.102,-.055]],.0016,rip)
        for y in [-.353,-.34]:
            patch(calf,[(y,edge-.38,edge+.53,y+.006),(y+.003,edge-.38,edge+.53,y+.009)],grey,5,.005)
        # Formed knee panel and a fine rear dart above the shoe.
        welt(calf,[(pi+s*.26,y) for s,y in [(-1,-.191),(-.5,-.209),(0,-.212),(.5,-.21),(1,-.193)]],.0022,denim)
        # Leather low-tops. The broad forefoot, narrow heel and curled toe
        # box have different lasts on the inside and outside of each foot.
        joint=10+i
        def last(a,y,t):
            toe=max(0,cos(a));heel=max(0,-cos(a))
            return (side*(.005*toe-.002*heel)-.012*sin(a)*heel,y*.0+.014*toe**7+.004*heel**4,0)
        body([(-.074,.057,.144,-.057),(-.071,.064,.148,-.056),(-.065,.065,.15,-.056)],rubber,20,.69,warp=last)
        mid=body([(-.066,.065,.15,-.056),(-.059,.067,.151,-.056),(-.048,.066,.151,-.056),
                  (-.04,.066,.15,-.056),(-.036,.063,.147,-.056)],chalk,20,.7,warp=last)
        welt(mid,[(side*t,-.054) for t in [1.27,1.58,1.88,2.2,2.52,2.83,pi]],.002,grey)
        shoe=body([(-.04,.064,.15,-.056),(-.026,.064,.147,-.055),(-.015,.063,.143,-.055),
            (-.005,.062,.132,-.045),(.004,.06,.116,-.03),(.015,.059,.105,-.018),
            (.03,.058,.087,-.006),(.044,.057,.075,.006),(.055,.055,.07,.006),
            (.063,.053,.065,.009)],rubber,20,.7,warp=last)
        for k in (1,-1):
            welt(shoe,[(k*t,y) for t,y in [(.9,-.027),(1.17,-.021),(1.49,-.008),(1.96,.019),(2.38,.039)]],.005,slate)
        for j in range(4):
            y=-.003+j*.011
            welt(shoe,[(-.38,y),(-.19,y+.002),(.01,y+.001),(.21,y+.003),(.39,y+.002)],.0028,chalk,.006,5)
        welt(shoe,[(pi,y) for y in [-.03,-.008,.016,.038,.053]],.007,dye,.003)
        # The palm, webs, knuckles and four fingers share one skin. The
        # distal crease follows the natural arc from index to little finger.
        joint=4+i
        def point(p):
            index=len(v);emit(p,skin);return index
        def face(a,b,c,d,facing=1):
            if side*facing<0:b,d=d,b
            f.extend(((a,b,c),(a,c,d)))
        def bridge(a,b,facing=1,closed=False):
            for k in range(len(a) if closed else len(a)-1):
                j=(k+1)%len(a)
                face(a[k],a[j],b[j],b[k],facing)
        # First and last nodes join the two sides. The final palmar and
        # dorsal rows also meet at the finger webs every four columns.
        roots=[-.342,-.354,-.355,-.349,-.334]
        edgeZ=[-.045,-.022,-.0001,.0209,.0393]
        profiles=[(-.245,.029,.0345,.002),(-.265,.027,.033,.001),
                  (-.28,.024,.0335,-.001),(-.292,.023,.036,-.002),
                  (-.306,.023,.041,-.003),(-.323,.021,.044,-.003),
                  (-.338,.018,.043,-.003),(-.35,.014,.042,-.003)]
        for row,(y,w,d,z) in enumerate(profiles):
            dorsal=[];palm=[]
            for j in range(17):
                seg=min(3,j//4);u=j*.25-seg
                t=2*j/16-1
                breadth=max(0.,1.-t*t)**.41
                ridge=sin(pi*u)
                k=max(0,(row-4)/3)
                drop=roots[seg]*(1-u)+roots[seg+1]*u
                edge=edgeZ[seg]*(1-u)+edgeZ[seg+1]*u
                zz=(z+d*t)*(1-k)+edge*k
                yy=y+(drop+.35)*k
                centre=-.004*cos(pi*t*.85)*sin(pi*row/7)-.006*max(0,-t)*sin(pi*row/7)
                thickness=w*breadth
                extensor=.0021*ridge*exp(-((row-5.9)/1.9)**2)
                pad=.004*exp(-((row-4.6)**2+(t+.67)**2*18)*.37)
                if row==7:
                    centre=.003-.003*t*t
                    thickness=.0118*ridge
                    extensor=pad=0
                dorsal.append(point((side*(centre+thickness+extensor),yy,zz)))
                if j in (0,16) or (row==7 and j%4==0):palm.append(dorsal[-1])
                else:palm.append(point((side*(centre-thickness-pad),yy,zz)))
            if row:
                bridge(back,dorsal);bridge(inside,palm,-1)
            else:
                cap=dorsal+palm[-2:0:-1]
                f.append(tuple(cap[::-1] if side>0 else cap))
            back,inside=dorsal,palm
        for j in range(4):
            q=j*4
            last=back[q:q+5]+inside[q+1:q+4][::-1]
            length=(.074,.081,.076,.061)[j]
            radius=(.0101,.0104,.0097,.0086)[j]
            z=(edgeZ[j]+edgeZ[j+1])*.5
            y=(roots[j]+roots[j+1])*.5
            # Interphalangeal joints widen immediately before the crease.
            # The resting finger cascade curls farther at the little finger.
            curl=(.021,.028,.034,.036)[j]
            for t,r in [(.12,1.04),(.31,.93),(.415,.995),(.485,.91),(.595,.866),
                        (.697,.906),(.762,.817),(.857,.81),(.944,.696),(.989,.451),(1,.17)]:
                x=.003+.003*t-curl*t*t
                dy=y-length*t+.37*curl*t*t*t
                dz=z+(j-1.5)*.0034*t-.0029*t*t
                angle=.06+(curl/.032)*(.19*t+.95*t*t)
                ring=[]
                for k in range(8):
                    a=k*tau/8
                    wide=sin(a)*radius*r
                    if t>.755 and k==2:wide*=.92
                    ring.append(point((side*(x+cos(angle)*wide),dy-sin(angle)*wide,dz-cos(a)*radius*r)))
                bridge(last,ring,closed=True);last=ring
            f.append(tuple(last if side>0 else last[::-1]))
        # Thenar pad, bent thumb and softly rounded distal pad.
        pipe([(-side*.008,-.292,-.017),(-side*.011,-.303,-.026),(-side*.013,-.314,-.034),
              (-side*.017,-.326,-.042),(-side*.021,-.336,-.048),(-side*.024,-.343,-.052),
              (-side*.027,-.35,-.054),(-side*.031,-.357,-.054),(-side*.034,-.363,-.053),
              (-side*.036,-.367,-.051),(-side*.037,-.369,-.05)],
             [.017,.021,.02,.016,.0135,.014,.0125,.012,.011,.008,.003],skin,10)

    def torso(style):
        # Pectoral and shoulder volumes sit forward of the upper spine. The
        # hem is gathered under the belt on racewear and bloused on the bomber.
        def drape(a,y,t):
            pocket=exp(-((y-.1)/.083)**2)
            chest=exp(-((y-.34)/.069)**2)
            top=exp(-((y-.436)/.05)**2)
            front=max(0,cos(a))
            # Compression radiates out from the side seams and gathers
            # around the zip. Change the drape with each fabric weight.
            tension=sin(3*a+26*y+.52)*.008+sin(6*a-19*y)*.005
            pinch=exp(-((y-.169)/.123)**2)
            gather=(.007,.0055,.009)[style]*sin(76*y-3*cos(a)+1.9*sin(3*a+.41))*pinch
            pleat=.0042*sin(8*a+7*y+.56)*exp(-((y-.239)/.141)**2)
            pleat+=.0028*sin(12*a+y*13)*exp(-((y-.363)/.08)**2)
            fold=(gather+pleat)*(1-.67*max(0,cos(a))**12)
            if style==1:fold+=.024*sin(2*a)**2*exp(-((y+.094)/.061)**2)
            return (.003*sin(3*a+.42)*chest+sin(a)*fold,
                   .012*abs(sin(a))*sin(2*a+36*y)*pocket+.008*top*cos(a),
                   -.012*(.2+sin(a*2)**2)*chest*front+.005*top+front*tension*pocket-cos(a)*fold)
        fullness=(0,.006,.018)[style]
        base=[(-.031,.164,.113,.002),(-.018,.169,.119,.005),(.005,.171,.121,.006),
              (.026,.172,.122,.004),(.037,.177,.126,.001),(.045,.18,.129),
              (.059,.177,.124,.001),(.075,.173,.119),(.09,.176,.126),
              (.104,.173,.123,.002),(.121,.166,.116),(.153,.169,.118,-.002),
              (.197,.173,.119,-.003),(.233,.181,.124,-.006),(.269,.187,.125,-.006),
              (.304,.196,.13,-.005),(.333,.209,.132,-.004),(.363,.216,.129,-.003),
              (.387,.224,.124,-.002),(.412,.226,.109,.002),(.432,.212,.099,.005),
              (.448,.182,.089,.005),(.466,.137,.08,.004),(.483,.087,.067,-.001)]
        if style==1:base=[(-.099,.226,.182,.005),(-.091,.225,.18,.004),(-.064,.22,.17,.003),
                         (-.024,.208,.152,.005),(.042,.193,.133,.003),(.095,.179,.124)]+base[10:]
        if style==2:base=base[2:]
        rr=[]
        for (y,w,d,*z) in base:
            k=fullness*exp(-((y-.16)/.175)**2)
            if style!=1:
                hem=.019*exp(-((y-.011)/.043)**2)
                w+=hem;d+=hem*.91
            rr.append((y,w+k,d+.79*k,z[0] if z else 0))
        return body(rr,dye,26,.87,.0027 if style==0 else .0037,.51+style*.67,drape)

    def sleeves(style):
        nonlocal joint
        for i,s in enumerate((-1,1)):
            edge=s*pi/2
            joint=2+i
            def drape(a,y,t):
                fold=exp(-((y+.271)/.083)**2)
                return (-s*max(0,y)*.43,
                    .011*fold*sin(a*2+y*32)+.005*cos(a*2.3+y*8),.003*cos(4*a+y*9))
            upper=[(-.369,.037,.042,.002),(-.351,.052,.057,.004),(-.325,.058,.064,.004),
                   (-.303,.064,.069,.002),(-.286,.059,.066,.004),(-.269,.064,.071,-.001),
                   (-.254,.059,.066,.001),(-.23,.061,.068),(-.21,.063,.074,.003),
                   (-.157,.066,.078,.003),(-.114,.069,.079,.001),(-.083,.073,.082,.001),
                   (-.054,.076,.083,.002),(-.023,.078,.087,.003),(.003,.075,.083,.002),
                   (.023,.066,.077,.003),(.04,.056,.067,.003),(.051,.04,.046,.002),(.056,.018,.027)]
            if style==1:upper=[(-.245,.065,.07),(-.232,.072,.078),(-.211,.073,.077),
                               (-.198,.071,.078),(-.179,.074,.079)]+upper[9:]
            if style==2:upper=[(y,w+.008,d+.006,*z) for y,w,d,*z in upper]
            shellColor=(lambda row,j:carbon if upper[row][0]<-.236 else dye) if style==0 else dye
            sleeve=body(upper,shellColor,14,.93,.0026+i*.0003,1.1*i,drape)
            if style==0:
                rib(sleeve,-.255,-.23,carbon,14,.006)
                rib(sleeve,-.127,-.109,chalk,14)
                rib(sleeve,-.151,-.132,carbon,14)
                # Raglan panel and woven sleeve badge.
                patch(sleeve,[(-.311,edge-.46,edge+.39),(-.265,edge-.51,edge+.47),
                              (-.218,edge-.41,edge+.45),(-.153,edge-.33,edge+.38)],carbon,5)
                patch(sleeve,[(-.091,edge-.48,edge+.48),(-.059,edge-.48,edge+.48),(-.032,edge-.42,edge+.42)],rip,5)
                for y,c in [(-.078,gold),(-.052,chalk)]:
                    welt(sleeve,[(edge-.32,y),(edge,y+.004),(edge+.32,y+.007)],.003,c,.007)
            elif style==1:
                rib(sleeve,-.241,-.211,chalk,14,.004)
                rib(sleeve,-.218,-.203,dye,14,.006)
                stud(sleeve,edge,-.227,.005,denim,.007)
            else:
                welt(sleeve,[(edge,y) for y in [-.278,-.189,-.105,-.052,.008,.034]],.002,slate)
                if i==0:
                    patch(sleeve,[(-.183,edge-.43,edge+.37),(-.153,edge-.51,edge+.47),
                                  (-.103,edge-.55,edge+.48),(-.058,edge-.52,edge+.42)],rip,6,.006)
                    welt(sleeve,[(edge+.24,y) for y in [-.17,-.124,-.088,-.062]],.0025,metal,.011)
                    welt(sleeve,[(edge+.24,-.073),(edge+.27,-.129)],.006,gold,.016)
            joint=4+i
            if style==1:
                # The elbow rises into the empty cuff. Extensor and flexor
                # bellies taper towards a narrow wrist, with a raised ulna.
                fore=body([(-.287,.023,.032,.002),(-.265,.027,.034,.001),(-.239,.028,.033),
                     (-.209,.031,.036),(-.163,.038,.041,.002),(-.135,.044,.047,.004),
                     (-.102,.05,.053,.004),(-.074,.052,.058,.006),(-.045,.05,.053,.004),
                     (-.009,.046,.051,.003),(.017,.045,.05,.002),(.055,.047,.049),
                     (.095,.049,.051),(.134,.047,.052)],skin,14,.94,.001,1.23+i)
            else:
                rows=[(-.281,.033,.038),(-.273,.038,.041),(-.25,.039,.044),
                      (-.239,.044,.05),(-.221,.052,.055),(-.205,.047,.052),
                      (-.19,.055,.06),(-.177,.051,.058),(-.146,.057,.066,.001),
                      (-.104,.061,.067,.003),(-.069,.065,.071,.004),(-.047,.061,.068,.006),
                      (-.025,.066,.071,.003),(-.012,.063,.067),(.008,.062,.069),
                      (.027,.056,.063),(.05,.042,.045)]
                if style==2:rows=[(y,w+.005,d+.006,*z) for y,w,d,*z in rows]
                fore=body(rows,carbon if style==0 else dye,14,.9,.0027,i+.5,
                          lambda a,y,t:(0,.009*sin(a*2+y*23)*sin(pi*t),.003*sin(y*19+3*a)))
                rib(fore,-.278,-.239,rubber,14)
                if style==0:
                    patch(fore,[(-.213,edge-.22,edge+.25),(-.182,edge-.38,edge+.36),
                                (-.131,edge-.53,edge+.43),(-.07,edge-.46,edge+.44),
                                (-.027,edge-.33,edge+.38)],dye,5)
                    welt(fore,[(edge-.54,y) for y in [-.189,-.141,-.105,-.067,-.036]],.002,chalk,.005)
                    rib(fore,-.262,-.257,metal,14,.004)
                else:
                    for y in [-.237,-.224]:
                        rib(fore,y,y+.004,carbon,14,.004)
            if i==0:
                # Buckled field watch, polished bezel and luminous face.
                rib(fore,-.272,-.25,denim,14,.005)
                pipe([fore(edge,-.26,h) for h in [.004,.009,.012]],[.018,.018,.016],metal,12)
                pipe([fore(edge,-.26,h) for h in [.011,.014]],[.014,.013],rubber,12)
                welt(fore,[(edge-.17,-.256),(edge,-.26),(edge+.21,-.254)],.0012,chalk,.015)

    # Grand Prix technical jacket. Shoulder yoke, high collar, enamel
    # sponsor bars and a double contrast stripe that continues along the back.
    slot=10;joint=0
    jacket=torso(0)
    rib(jacket,-.028,.002,carbon,26,.007)
    rib(jacket,.001,.021,carbon,26,.007)
    rib(jacket,.002,.006,chalk,26,.009)
    collar=body([(.436,.11,.094,.006),(.464,.102,.091,.006),(.478,.095,.082,.003),
                 (.497,.091,.081,.004),(.504,.091,.082,.005),(.509,.085,.078,.005)],carbon,22,.87)
    rib(collar,.497,.503,chalk,22)
    for s in [-1,1]:
        mid=s*pi/2
        inserts=[(.037,.185),(.045,.204),(.059,.232),(.075,.25),(.09,.287),(.104,.321),
                 (.121,.378),(.153,.392),(.197,.432),(.233,.476),(.269,.505),(.304,.467),(.333,.401),(.363,.347)]
        patch(jacket,[(y,mid-w,mid+w) for y,w in inserts],carbon,7,.003)
        welt(jacket,[(s*a,y) for a,y in [(.69,.075),(.764,.095),(.83,.122),(.909,.151),(.965,.175)]],.006,carbon)
        welt(jacket,[(s*a,y) for a,y in [(.69,.075),(.764,.095),(.83,.122),(.909,.151),(.965,.175)]],.0015,grey,.009)
        welt(jacket,[(s*.951,.173),(s*.877,.148)],.0032,metal,.011)
        for base in [0,pi]:
            # Adjacent seam rows use the same angular knots to hug the chest.
            q=[(.045,.391),(.32,.394),(.62,.389),(.89,.374),(1.09,.364),(1.32,.342)]
            for dy,w,c in [(0,.007,chalk),(-.014,.0025,carbon)]:
                welt(jacket,[(base+s*a,y+dy) for a,y in q],w,c,.003,6)
    for a in [0,pi]:
        patch(jacket,[(.403,a-1.14,a+1.14),(.432,a-1.28,a+1.28),(.448,a-1.11,a+1.11),
                       (.467,a-.92,a+.92)],carbon,16,.006)
    zipline(jacket,[-.021,.026,.043,.058,.075,.09,.104,.121,.152,.197,.233,.27,.309,.339,.36,.388,.412,.432,.448])
    zipline(collar,[.449,.465,.481,.493,.507],0,.005)
    patch(jacket,[(.296,.261,.637),(.323,.257,.663),(.357,.249,.66)],carbon,5,.005)
    vmark(jacket,.449,.326,.89)
    for k in range(3):
        delta=-.63+k*.098
        welt(jacket,[(delta,.311),(delta+.066,.343)],.0058,chalk,.006,5)
    for y in [.29,.281]:
        welt(jacket,[(-.637,y),(-.492,y),(-.298,y)],.002,carbon)
    patch(jacket,[(.164,pi-.224,pi+.224),(.234,pi-.43,pi+.43),
                  (.31,pi-.6,pi+.6),(.36,pi-.78,pi+.78)],carbon,14,.009)
    for s in [-1,1]:
        welt(jacket,[(pi+s*.412,.336),(pi+s*.26,.282),(pi+s*.12,.236),(pi,.208)],.009,chalk,.011,6)
        welt(jacket,[(pi+s*.18,.336),(pi+s*.09,.304),(pi,.271)],.008,dye,.012,6)
    # Double-needle princess seams and rear action panel.
    for s in (-1,1):
        for a in (0,pi):
            seam=[(a+s*k,y) for k,y in [(.73,.042),(.783,.094),(.881,.15),(.956,.198),
                  (1.025,.23),(1.076,.271),(1.142,.303),(1.236,.341)]]
            welt(jacket,seam,.0022,slate,.005)
        welt(jacket,[(s*k,y) for k,y in [(.35,.403),(.52,.415),(.76,.424),(.972,.431),(1.267,.44)]],.0024,rip,.009)
    binder=[(a,.159+.012*abs(a-pi)) for a in (pi-.74,pi-.49,pi-.24,pi,pi+.24,pi+.49,pi+.74)]
    welt(jacket,binder,.0031,carbon,.005)
    sleeves(0)
    # Portside. Open, long linen overshirt, folded revere collar, placket,
    # ivory henley underneath. Sleeves roll above the elbow on this pattern.
    slot=11;joint=0
    shirt=torso(1)
    yoke=[(-.096,-.35,.37),(-.061,-.33,.35),(-.022,-.31,.33),
          (.042,-.23,.26),(.096,-.192,.232),(.121,-.185,.219),(.155,-.17,.21),
          (.197,-.18,.209),(.234,-.192,.223),(.27,-.209,.239),(.304,-.223,.245),
          (.333,-.254,.269),(.362,-.275,.296),(.387,-.313,.319),
          (.412,-.356,.36),(.432,-.39,.39),(.448,-.47,.47),(.465,-.65,.65)]
    patch(shirt,yoke,chalk,8,.006)
    # A turn-under hem, rear yoke and reinforced breast pocket.
    rib(shirt,-.096,-.087,dye,26,.003)
    welt(shirt,[(pi+.16*i,.341+.006*cos(i*.56)) for i in range(-8,9)],.0015,dye,.005)
    collar=body([(.428,.118,.088,.003),(.463,.099,.083),(.478,.088,.076),
                 (.485,.079,.071),(.49,.074,.068)],chalk,22,.87)
    rib(collar,.479,.484,grey,22)
    patch(shirt,[(.349,-.039,.039),(.398,-.047,.047),(.438,-.067,.067),(.451,-.084,.084)],grey,4,.013)
    for y in [.364,.388,.412,.434]:
        stud(shirt,0,y,.0042,denim,.015)
    for s in [-1,1]:
        placket=[(r[1] if s<0 else r[2],r[0]) for r in yoke]
        welt(shirt,placket,.0045,denim,.003)
        welt(shirt,[(a+.042*s,y) for a,y in placket],.0037,dye,.005)
        # Layered lapel leaves. The outer edge lifts away from the breast.
        lapel=[(.319,.25,.272),(.354,.262,.44),(.396,.314,.544),
               (.411,.351,.63),(.417,.389,.57),(.423,.4,.625),
               (.441,.395,.732),(.46,.55,.862),(.472,.662,.87)]
        lapel=[(y,a,b) if s==1 else (y,-b,-a) for y,a,b in lapel]
        patch(shirt,lapel,dye,5,.013)
        welt(shirt,[(r[2] if s>0 else r[1],r[0]) for r in lapel],.0022,slate,.014)
        welt(shirt,[(s*1.49,y) for y in [-.088,-.062,-.021,.042,.096,.147,.201,.26,.325]],.0014,slate,.002)
    patch(shirt,[(.214,.503,.707),(.233,.335,.89),(.268,.327,.88),(.308,.319,.866),
                 (.321,.311,.864)],dye,9,.007)
    welt(shirt,[(.31,.321),(.455,.321),(.618,.322),(.758,.323),(.866,.325)],.0037,denim,.007)
    welt(shirt,[(.55,.32),(.556,.294)],.005,chalk,.011)
    welt(shirt,[(.321,.318),(.33,.269),(.343,.236),(.505,.218),(.699,.218),(.882,.234),(.874,.266),(.86,.318)],.00185,denim,.009)
    for a,y in [(.39,-.057),(.344,.032),(.307,.13),(.294,.212),(.318,.293)]:
        stud(shirt,a,y,.006,chalk,.009)
    welt(shirt,[(pi+.18*i,.361-.019*cos(i*.27)) for i in range(-7,8)],.0025,denim,.004)
    patch(shirt,[(.275,pi-.04,pi+.04),(.344,pi-.044,pi+.044)],dye,2,.005)
    sleeves(1)

    # South Quay. Relaxed commuter bomber with rib cuffs, gathered hood
    # and adjustable webbing. Padded sling follows the chest into the axilla.
    slot=12;joint=0
    bomber=torso(2)
    rib(bomber,.009,.033,carbon,26,.006)
    rib(bomber,.021,.024,grey,26,.009)
    zipline(bomber,[.01,.03,.046,.059,.075,.09,.105,.12,.153,.197,.233,.269,.304,.333,.363,.387,.412,.432,.448],0,.004)
    hood=body([(.347,.065,.049,.098),(.36,.081,.056,.098),(.398,.114,.069,.093),(.423,.136,.081,.081),
               (.444,.146,.099,.065),(.467,.148,.106,.056),(.485,.138,.105,.051),(.507,.124,.092,.055),
               (.52,.116,.079,.067),(.53,.094,.064,.073),(.532,.062,.051,.07)],rip,22,.88,.006)
    welt(hood,[(pi,.351),(pi,.381),(pi,.421),(pi,.441),(pi,.461),(pi,.488),(pi,.518)],.002,carbon,.003)
    neck=body([(.417,.121,.094,-.008),(.442,.13,.102,-.005),(.463,.126,.1,-.008),
               (.483,.111,.092,-.005),(.497,.108,.092,-.003),(.502,.092,.08)],carbon,22,.91,.003)
    rib(neck,.486,.494,rip,22)
    for s in [-1,1]:
        welt(bomber,[(s*a,y) for a,y in [(.59,.071),(.68,.094),(.758,.119),(.84,.147),(.97,.171)]],.007,rip,.005)
        stud(neck,s*.34,.459,.006,metal,.008)
        cord=[neck(s*.34,.459,.009),bomber(s*.243,.414,.008),bomber(s*.224,.386,.008),
              bomber(s*.215,.35,.009),bomber(s*.218,.321+s*.009,.006)]
        pipe(cord,.0034,chalk)
        pipe([cord[-1],bomber(s*.226,.301+s*.009,.007)],.0045,metal)
    strap=[(.114,-1.69,-1.41),(.13,-1.51,-1.16),(.169,-1.09,-.77),
            (.214,-.702,-.42),(.267,-.36,-.049),(.322,-.047,.246),
            (.367,.169,.442),(.411,.393,.669),(.441,.539,.833),(.462,.74,1.17)]
    patch(bomber,strap,carbon,5,.024)
    for k in [1,2]:
        welt(bomber,[(r[k],r[0]) for r in strap],.0023,slate,.025)
    patch(bomber,[(y,pi-b,pi-a) for y,a,b in strap],carbon,5,.016)
    for k in [1,2]:
        welt(bomber,[(pi-r[k],r[0]) for r in strap],.002,slate,.018)
    welt(bomber,[(pi+.468,.282),(pi+.264,.259),(pi+.148,.244)],.004,gold,.021)
    # Bellows profile, zip track and brass cinch.
    bag=[(.13,-.884,-.762,.146),(.142,-.95,.057,.201),(.175,-1.01,.13,.234),
         (.205,-1.08,.172,.273),(.23,-1.08,.166,.303),(.253,-.993,.119,.324),(.26,-.841,.013,.319)]
    patch(bomber,bag,rubber,10,.037)
    patch(bomber,bag[1:6],rip,10,.044)
    teeth=[(-.97+i*.115,.221+i*.0069) for i in range(10)]
    welt(bomber,teeth,.0045,carbon,.046)
    welt(bomber,teeth,.0017,metal,.05)
    welt(bomber,[(-.205,.266),(-.156,.243)],.0045,gold,.052)
    patch(bomber,[(.175,-.77,-.581,.186),(.201,-.782,-.591,.212)],chalk,3,.05)
    for y in (.362,.381):
        a=.16+(y-.362)*5
        welt(bomber,[(a,y),(a+.13,y-.001),(a+.27,y-.003)],.0039,metal,.029)
    # Bound gusset and zip, with a stitched pocket on the sling.
    seam=[(-.879,.204),(-.762,.212),(-.625,.22),(-.487,.23),(-.36,.238),(-.22,.246),(-.097,.256),(.04,.262)]
    welt(bomber,seam,.0022,slate,.049)
    for s in (-1,1):
        for origin in (0,pi):
            seam=[(origin+s*a,y) for a,y in [(1.23,.061),(1.319,.105),(1.326,.161),(1.289,.215),
                    (1.164,.268),(1.026,.304),(.947,.335),(.796,.361),(.696,.405)]]
            welt(bomber,seam,.0024,slate,.005)
        welt(hood,[(pi+s*a,y) for a,y in [(.196,.385),(.298,.419),(.523,.454),(.717,.486),(.818,.516)]],.0019,slate,.005)
    sleeves(2)

_tailor_vesper()
del _tailor_vesper
