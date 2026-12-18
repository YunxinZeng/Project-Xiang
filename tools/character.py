"""Xiang player art. Original lofted head, hand-authored strand paths, outfits and footwear.
CC0 hand topology, rig and landmarks from people.py. Unit is the metre, +Z is forward.
"""
import numpy as np
from math import sin,cos,pi,exp
V=np.array
def unit(v):return v/max(np.linalg.norm(v),1e-8)
def rgb(s):return (V(list(bytes.fromhex(s)))/255)**2.2
def fashion(d,h,bones,base,faces,skin):
    n=int(d['id'][2:])-1
    f=n%2
    cut=n//2
    hair=rgb(['242039','11203e','3d2835','7d3641','d9dcea','493772','133944','922743','584443','c0d6f1'][n])
    high=rgb(['765274','3a87a7','996777','eb9368','ffffff','cb92ee','56cdb0','ff8964','bd9478','fcffff'][n])
    accent=rgb(d['color'])
    dark=rgb('191c30')
    shell=rgb(['30334b','f5f4eb','30384f','42293b','eef0f3','342942','173538','211b32','eaded0','f6f6ff'][n])
    pants=rgb(d['trousers'])
    trim=rgb('ffce7d' if cut in [1,3] else 'bacadd')
    ivory=rgb('fff6ef')
    skinTone=rgb('ffdaca' if f else 'f3c2ad')
    P=[];I=[];J=[];W=[];C=[];UV=[];A=[]
    def vertex(point,bone,col,uv=None,cloth=0):
        if isinstance(bone,str):bone=[(1,bones.index(bone))]
        mix=sorted(bone,reverse=True)[:4]
        w=sum(t[0] for t in mix)
        J.append([i for _,i in mix]+[0]*(4-len(mix)))
        W.append([v/w for v,_ in mix]+[0]*(4-len(mix)))
        P.append(point);C.append(np.maximum(0,col));UV.append(uv if uv is not None else [.006,.006]);A.append(cloth)
        return len(P)-1
    def bridge(a,b,count):
        for i in range(count):
            j=(i+1)%count
            I.extend([(a+i,a+j,b+i),(a+j,b+j,b+i)])
    def loft(rows,clr,bone,segments=24,coat=0):
        prev=None
        for j,(y,x,z,rx,rz,*etc) in enumerate(rows):
            start=len(P)
            for k in range(segments):
                t=2*pi*k/segments
                vertex([x+rx*sin(t),y,z+rz*cos(t)],bone if not callable(bone) else bone(j),clr*(etc[0] if etc else 1),cloth=coat)
            if prev is not None:bridge(prev,start,segments)
            prev=start
    def tube(pts,width,clr,bone,depth=1,steps=10,axis=(0,0,1),stripe=None,coat=0):
        path=V(pts)
        for j,c in enumerate(path):
            center=len(P)
            t=unit(path[min(j+1,len(pts)-1)]-path[max(0,j-1)])
            u=np.cross(t,axis)
            if np.linalg.norm(u)<.035:u=np.cross(t,[1,0,0])
            u=unit(u);v=np.cross(u,t)
            r=width[j] if isinstance(width,list) else width
            for k in range(steps):
                a=2*pi*k/steps
                col=stripe(j,k,a) if stripe else clr
                vertex(c+r*(u*sin(a)+depth*v*cos(a)),bone if not callable(bone) else bone(j),col,cloth=coat)
            if j:bridge(center-steps,center,steps)
    def orb(c,r,col,bone,steps=14):
        x,y,z=c;rx,ry,rz=r
        loft([(y+ry*sin(t),x,z,rx*cos(t),rz*cos(t)) for t in np.linspace(-pi/2,pi/2,10)],col,bone,steps)
    def pair(a,b,w):return [(1-w,bones.index(a)),(w,bones.index(b))]
    def smooth(pts,res=3):
        a=V(pts);o=[]
        for j in range(len(a)-1):
            p,q,r,s=a[max(0,j-1)],a[j],a[j+1],a[min(len(a)-1,j+2)]
            for t in np.arange(res)/res:
                o.append(.5*(2*q+(-p+r)*t+(2*p-5*q+4*r-s)*t*t+(-p+3*q-3*r+s)*t*t*t))
        return V([*o,a[-1]])
    eye=h['eye.L'][1]+.003
    # Almond eyes and a soft cheek/chin transition. UVs locked to front projection.
    for row,(dy,w,depth,z) in enumerate(smooth([
      [-.104,.001,.002,.096],[-.099,.024,.026,.079],[-.085,.052,.060,.061],
      [-.063,.073,.085,.047],[-.035,.092,.106,.033],[-.007,.098,.115,.024],
      [.017,.1,.118,.023],[.048,.098,.114,.026],[.083,.086,.102,.023],
      [.107,.057,.067,.02],[.119,.019,.022,.02],[.12,0,0,.02]])):
        start=len(P)
        for k in range(60):
            t=2*pi*k/60
            jaw=max(0,min(1,(-dy-.002)/.065))
            x=sin(t)*w*((.976 if f else 1.032)+jaw*[.012,-.032,.022,.025,-.05,-.033,.055,.01,-.033,-.018][n])
            zz=z+depth*cos(t)
            if cos(t)>.01:
                zz+=.012*exp(-(x/.009)**2-((dy+.028)/.017)**2)
                zz+=.0045*exp(-(x/.021)**2-((dy+.054)/.012)**2)
                zz+=.008*exp(-((abs(x)-.049)/.029)**2-(dy/.032)**2)
            uv=[.5+x/.224,(.105-dy)/.224] if cos(t)>-.12 else [.98,.49]
            vertex([x,eye+dy,zz],'head',ivory*(.80 if dy>.021 else 1),uv)
        if row:bridge(start-60,start,60)
    neck=h['neck01'][1]
    loft([(neck-.067,0,0,.082,.063),(neck+.01,0,.016,.047,.049),(eye-.054,0,.039,.045,.052)],skinTone*.8,'neck01')
    for side in [-1,1]:
        orb((side*.094,eye-.021,.029),(.015,.03,.019),skinTone,'head')
        orb((side*.103,eye-.045,.051),(.005,.006,.005),trim,'head')
        if f or cut==1:
            tube([(side*.104,eye-.043,.051),(side*.108,eye-.069,.052),(side*.107,eye-.091,.052)],[.002,.006,.0001],trim,'head',steps=5)
    # Continuous hair cap shaped around the temples, shorter in front.
    for j in range(21):
        start=len(P)
        for k in range(48):
            t=k*2*pi/48; front=max(0,cos(t))
            stop=2.64-1.44*front**.47
            a=stop*(1-j/20)
            shade=.55+.25*sin(13*t+a)+.18*cos(t)+.21*(a<1.4)
            vertex([.116*sin(t)*sin(a),eye+.14*cos(a)+.016,.011+.142*cos(t)*sin(a)],'head',hair*shade)
        if j:bridge(start-48,start,48)
    def strand(pts,axis,color=hair,depth=.47):
        p=smooth(pts,4)
        def bands(j,k,a):
            t=j/(len(p)-1)
            light=exp(-((t-.36-.048*cos(3*a))/.055)**2)
            base=(.63+.22*cos(a)+.14*sin(3*a))*(.95-.34*(t>.73))
            return color*base+high*(.077*max(0,cos(a))**4+.88*light*max(.18,cos(a))+.22*(k==1 and .21<t<.68))
        def hairbone(j):return pair('head','locks',float(np.clip((-p[j,1]-.035)*6,0,1)))
        tube(p[:,:3]+[0,eye,0],p[:,3].tolist(),color,hairbone,depth,10,axis,bands)
    # Fringe: asymmetrical curved locks with pointed ends, colored edge lights and shadow roots.
    split=[-.023,.01,.016,-.025,.012,-.018,.017,.021,-.016,0][n]
    for k in range(-5,6):
        x=k*.017
        curve=[.017,-.022,.029,-.012,-.04,.014,.018,-.019,-.009,.01][n]
        side=-1 if x<split else 1
        s=abs(k)/5
        tip=.018+.013*cos(k*4.21+n)-.031*s**4+(.024 if cut in (1,3) else 0)
        if abs(x)<.016:tip-=.017
        if not f:tip+=.012
        if cut==4 and abs(x)<.04:tip+=.022
        if cut==1 and x*side<.05:tip-=.012
        if .021<abs(x)<.057:tip+=.011
        tip=min(.069-.034*s*s,tip)
        if n in [1,3,6,9] and abs(k)<2:tip-=.009
        if n in [4,7,8]:tip+=.009*sin(2.8*k)
        sweep=x+curve*(1-s)+side*.012
        strand([(split*.7,.146,-.021,.013),
                (x*.49+split*.6-curve*.3,.13,.075,.031),
                (x*.82+curve*.22,.088-.014*s+.13*tip,.132-.033*s*s,.023),
                (x*.42+sweep*.58,.04-.012*s+.56*tip,.15-.04*s*s,.014),
                (sweep,tip,.158-.052*s*s,.0001)],(0,0,1),
               hair*(1+.25*sin(k*6.9+n)),.52)
    for side in [-1,1]:
        for j in range(10):
            a=.77+j*.256
            xx=side*sin(a);zz=cos(a)
            long=[.053,.29,.036,.17,.02,.34,.067,.14,.042,.165][n]
            end=.012+long*(.58+.4*j/9)+.024*sin(n+4*j)
            if j==0:end=.155 if f else .047
            if j>5:end+=.018*cos(5*j+side)
            end=max(.046,end)
            flare=.12+(.037 if f else -.028)+.017*cos(7*j)
            strand([(split,.147,-.019,.014),(xx*.088,.119,zz*.115,.032),
                 (xx*.121,.059,.007+zz*.15,.034),(xx*.123,-.012,.007+zz*.148,.027),
                 (xx*.119,-end*.64,zz*.143-.011,.017),
                 (xx*flare,-end,zz*.162-.025+.012*cos(n+j),.0002)],(xx,0,zz),
                 hair*(.83+.23*sin(4*a+side)),.49)
        if f and cut in (2,3,4) and (cut!=3 or side==1):
            for j in range(6):
                z=-.102-.018*j
                strand([(side*.074,.053,z,.022),(side*.124,.098,z-.023,.04),
                 (side*(.15+j*.004),-.049,z-.056,.033),(side*(.19+j*.006),-.225,z-.021,.025),
                 (side*(.17+.012*j),-.349+j*.012,z-.082,.001)],(side,.1,.45),hair*(.7+.13*j))
            orb((side*.105,eye+.067,-.137),(.034,.028,.052),accent,'head')
        if (side==1 and f) or (side<0 and cut==3):
            for j in range(2):
                tube([(side*.067,eye+.077-j*.014,.134),(side*.099,eye+.051-j*.015,.108)],.004,trim if j else accent,'head',steps=6)
    if not f:
        for side in (-1,1):
            for k in range(7):
                y=.055+k*.013
                strand([(side*.039,y,-.03,.011),(side*.09,y+.012,.01-.018*k,.018),
                    (side*(.123+.014*cos(k)),y-.012,-.01-.014*k,.009),
                    (side*.141,y-.043,-.032-.017*k,.0004)],(side,0,.2),hair*1.14)
    if not f or cut==3:
        for j in range(3):
            strand([(split,.127,0,.014),(.005,.16,.027,.011),(.032+.017*j,.161-j*.009,.036,.009),(.062+j*.016,.14-j*.015,.041,.0001)],(0,0,1))
    def eyewear(side):
        # Hexagonal wire frames follow the curvature of the face. No opaque lens over the iris.
        curve=[(.008,.004,.151),(.017,.018,.155),(.048,.021,.154),(.076,.013,.14),(.069,-.015,.145),(.052,-.023,.151),(.023,-.021,.153),(.008,.004,.151)]
        tube(smooth([(side*x,eye+y,z) for x,y,z in curve],3),.00165,trim,'head',steps=6)
        tube([(0,eye+.002,.154),(side*.01,eye+.004,.152)],.0016,trim,'head',steps=6)
        tube([(side*.074,eye+.005,.139),(side*.105,eye+.003,.035)],.0021,dark,'head',steps=6)
    for side in [-1,1]:
        if n in [2,5]:eyewear(side)
        if n in [0,7]:
            orb((side*.127,eye-.004,.019),(.024,.053,.055),dark,'head')
            orb((side*.14,eye-.004,.019),(.017,.045,.045),accent,'head')
            orb((side*.148,eye-.004,.019),(.013,.034,.034),dark,'head')
            tube([(side*.126,eye+.024,.025),(side*.127,eye+.083,.025),(side*.094,eye+.14,.026),(side*.049,eye+.166,.026),(0,eye+.17,.025)],.012,dark,'head',1.6)
        if n in [3,6]:
            for j in range(4):
                strand([(side*.072,.061,-.083,.023),(side*(.115+j*.004),.083,-.117,.046),
                       (side*(.146+j*.007),.038,-.094,.037),(side*.126,-.013+j*.012,-.065,.001)],(side,0,.45),hair)
    if n in [1,4,8]:
        # Swept side garnish and small contrasting pommel.
        for j in range(3):
            tube([(.098,eye+.022+j*.007,.1),(.122,eye+.047+j*.012,.069),(.132,eye+.058+j*.017,.042)],[.002,.008,.001],accent if j==1 else trim,'head',.55,7)
    hip=h['root'][1]
    chest='spine01'
    def torso(j):
        return ['root','root','spine03','spine02','spine02',chest,chest,chest,chest,chest,chest][j]
    w=.157 if f else .182
    # Panel jacket with a dark insert, contoured yoke, double piping, utility belt and neck clasp.
    jacket=[(hip-.038,0,-.009,w*.99,.125,.68),(hip+.04,0,.001,w*1.02,.137,.87),
         (hip+.079,0,0,w*.94,.119,.8),(hip+.142,0,0,w*.86,.111,1),
         (neck-.252,0,.008,w*.976,.132,.93),(neck-.19,0,.019,w*1.02,.144,1),
         (neck-.139,0,.013,w*1.04,.137,1),(neck-.092,0,.005,w*1.12,.117,.85),
         (neck-.044,0,.005,w*.82,.097,.98),(neck-.022,0,0,.067,.067,1)]
    loft(jacket,shell,torso,36,1)
    for r,(y,_,z,rx,rz,shade) in enumerate(jacket):
        start=len(P)
        for k in range(15):
            theta=(k/7-1)*(.30+.12*cos(r)+.22*(r>6))
            color=trim if k in (0,14) else (accent if k in (1,13) else (ivory if cut==3 else dark))
            if k==7:color=trim*.7
            vertex([sin(theta)*(rx+.004),y,z+cos(theta)*(rz+.005)],torso(r),color*shade)
        if r:
            for j in range(start,start+14):I.extend([(j-15,j-14,j),(j-14,j+1,j)])
    loft([(neck-.053,0,0,.093,.102),(neck-.044,0,0,.094,.104),(neck+.014,0,.01,.075,.081),(neck+.023,0,.012,.076,.08),(neck+.028,0,.01,.052,.06)],dark,chest,30)
    for y,r,col in [(neck+.012,.076,accent),(neck-.034,.093,trim)]:
        loft([(y,0,.008,r,r+.009),(y+.005,0,.008,r,r+.008)],col,chest,30)
    tube([(0,neck-.043,.114),(0,neck-.077,.138),(0,neck-.131,.167)],[.002,.021,.0001],accent,chest,.26,6)
    for side in (-1,1):
        pts=[(side*.115,neck-.04,.066),(side*.094,neck-.09,.118),(side*.079,neck-.15,.143),(side*.058,neck-.21,.166),(side*.047,neck-.249,.146)]
        tube(smooth(pts),np.interp(np.arange(13),[0,3,6,9,12],[.018,.034,.026,.016,.0001]).tolist(),accent if cut in (0,3) else dark,chest,.32)
        tube([(x+side*.012,y,z+.009) for x,y,z in pts],.0031,trim,chest,steps=6)
        tube([(side*.116,neck-.047,.064),(side*.134,neck-.041,.008),(side*.107,neck-.071,-.082),
              (side*.072,neck-.142,-.128),(0,neck-.224,-.143)],.014,dark,chest,.65,8,(side,.3,.1))
        for j in range(3):
            tube([(side*(.081+.011*j),neck-.177,.145-j*.005),(side*(.074+.011*j),neck-.193,.153-j*.005)],.0033,trim if j!=2 else accent,chest,steps=6)
    for j in range(2):
        tube([(-.039+j*.031,neck-.162,-.138),(-.017+j*.031,neck-.134,-.141),(.02+j*.031,neck-.173,-.142)],
            .006,accent,chest,steps=6)
    # Piped asymmetric sash, toggle clips, ceramic badge, shoulder guard and double wrap.
    for side in (-1,1):
        for j in range(2):
            tube([(side*(.028+.011*j),neck-.27,.145),(side*(.009+.011*j),neck-.294,.145)],.003,trim,chest,steps=6)
        tube([(side*.031,hip+.108,.119),(side*.108,hip+.17,.091)],.006,dark,'spine03',steps=8)
        tube([(side*.103,hip+.171,.096),(side*.094,hip+.159,.109)],.004,trim,'spine03',steps=6)
    for j in range(3):
        ring=smooth([(.053,neck-.044-j*.011,.11),(.031,neck-.076-j*.014,.139),(0,neck-.088-j*.013,.15),(-.028,neck-.077-j*.012,.14),(-.052,neck-.049-j*.009,.116)])
        tube(ring,.0017,trim if j!=1 else dark,chest,steps=6)
    orb((0,neck-.102,.158),(.011,.014,.006),trim,chest)
    orb((0,neck-.103,.163),(.007,.009,.005),accent,chest)
    for side in (-1,1):
        tube([(side*.094,neck-.153,-.127),(side*.046,neck-.219,-.145),(0,neck-.251,-.147)],.003,accent,chest,steps=6)
        tube([(side*.048,neck-.209,-.153),(side*.078,neck-.168,-.148),(side*.096,neck-.16,-.14)],.004,trim,chest,steps=6)
    if cut in [1,3] or n==1:
        for j in range(4):
            y=neck-.038+j*.014
            loft([(y,0,.006,.112-j*.005,.111-j*.001),(y+.018,0,.006,.11-j*.004,.11-j*.002)],accent*(.45+.16*j),chest,32)
        for j in range(2):
            tube([(-.055,neck,-.095),(-.127,neck-.097,-.124-j*.016),(-.118+j*.04,neck-.225,-.161-j*.02),(-.145+j*.083,neck-.319,-.162-j*.022)],
                [.034,.046,.034,.009],accent*(.83-.24*j),chest,.14,10)
    if n in [0,2,6,8]:
        sash=V([[-.12,neck-.035,.089],[-.086,neck-.096,.128],[.013,neck-.209,.175],[.097,neck-.303,.121],[.149,hip+.11,.057]])
        tube(sash,.025,dark,chest,.33)
        tube(sash+[.009,0,.008],.0025,accent,chest,steps=6)
        tube(sash+[-.009,0,.008],.0018,trim,chest,steps=6)
        tube([(.056,neck-.223,.169),(.026,neck-.25,.168)],.009,trim,chest,steps=8)
    if n in [1,5,7,9]:
        for side in [-1,1]:
            tube([(0,neck-.075,.129),(.066*side,neck-.056,.131),(.071*side,neck-.095,.134),(.002,neck-.086,.141)],[.009,.038,.028,.008],accent,chest,.46)
            tube([(.011*side,neck-.08,.139),(.028*side,neck-.149,.173),(.073*side,neck-.256,.154)],[.019,.014,.007],accent,chest,.24)
        orb((0,neck-.082,.16),(.019,.022,.009),trim,chest)
        orb((0,neck-.081,.169),(.012,.017,.01),dark,chest)
    # Belt and outerwear hem are independent silhouettes, not a painted skin.
    for dy,sz,col in [(.041,.047,dark),(.042,.006,accent),(.084,.005,trim)]:
        loft([(hip+dy,0,0,w*1.048,.143),(hip+dy+sz,0,0,w*1.049,.144)],col,'root',36)
    for j in [-1,1]:
        tube([(j*.036,hip+.044,.15),(j*.036,hip+.085,.15)],.006,trim,'root',steps=6)
        tube([(-.042,hip+.064+j*.019,.15),(.042,hip+.064+j*.019,.15)],.004,trim,'root',steps=6)
    for r in [0,1]:
        line=[]
        for j in range(18):
            t=.16+j*.07
            line.append([-.185*sin(t),hip+.065-(.074+r*.025)*sin(j*pi/17),.153*cos(t)])
        tube(line,.003,trim,'root',steps=6)
    loft([(hip-.071,0,0,.101,.082),(hip-.044,0,0,.163,.123),(hip+.046,0,0,.165,.13)],pants,'root',28)
    if cut in [1,2,4] or n==1:
        bottom=[.161,.22,.148,0,.281][cut]
        for side in [-1,1]:
            for j,t in enumerate(np.linspace(.018 if f and cut in [0,1,2] else .54,pi,19)):
                top=len(P)
                for k in range(7):
                    l=k/6
                    r=.179+l*.061+(.013*sin(t*18)*l)
                    x=side*r*sin(t)
                    z=(.151+l*.085)*cos(t)-l*.04
                    y=hip+.056-l*(bottom+.041*cos(t*2.2))
                    col=accent if j in (0,18) or k==6 else shell*(.62+.23*cos(18*t))
                    vertex([x,y,z],pair('root','upperleg01.L' if side>0 else 'upperleg01.R',.78*l),col)
                if j:
                    for k in range(top,top+6):
                        for a,b,c in [(k-7,k,k+1),(k-7,k+1,k-6)]:
                            I.append((a,b,c) if side<0 else (a,c,b))
    for side,key in [(1,'.L'),(-1,'.R')]:
        upper,lower='upperarm01'+key,'lowerarm01'+key
        a,b,c=h[upper],h[lower],h['wrist'+key]
        path=[a+(a-b)*.18,a,a+.31*(b-a),a+.76*(b-a),b,b+.21*(c-b),b+.57*(c-b),b+.84*(c-b),c]
        sleeve=[.028,.079,.074,.062,.057,.067,.059,.049,.034]
        sleeve=V(sleeve)*([1.08,.99,.97,1.12,1.02][cut])*(.92 if f else 1)
        arm=lambda j:upper if j<4 else pair(upper,lower,.45) if j==4 else lower
        def detail(j,k,t):
            main=(accent if j==5 and cut==3 else dark if j in [6,7,8] else shell)
            if k==3:return trim
            if k==4:return accent
            return main*(.81 if j in [1,3,4,7] else 1)
        tube(path,sleeve.tolist(),shell,arm,steps=16,stripe=detail)
        orb(a,V([.078,.072,.079])*(.91 if f else 1),shell,upper)
        if (side==1 and cut in (0,3)) or (not f and cut==2):
            tube([a-.095*(b-a),a+.078*(b-a),a+.32*(b-a),a+.38*(b-a)],[.073,.086,.084,.077],dark,upper,steps=16)
            tube([a+.105*(b-a),a+.142*(b-a)],.087,accent,upper,steps=16)
        orb(c,[.04,.047,.045],dark,lower)
        for r,sz,col in [(.4,.081,dark),(.45,.08,trim),(.495,.078,accent)]:
            tube([a+r*(b-a),a+(r+.041)*(b-a)],sz*(.91 if f else 1),col,upper,steps=16)
        for r,col in [(.73,accent),(.78,ivory),(.83,dark)]:
            tube([b+r*(c-b),b+(r+.065)*(c-b)],(.056 if f else .061) if r<.78 else .054,col,lower,steps=16)
        # Keep the detailed weighted hands and individual finger bones.
        hands={}
        for tri in faces['body']:
            if not all(side*base[index,0]>abs(c[0])-.052 and base[index,1]<c[1]+.07 and base[index,2]>c[2]-.056 for index in tri):continue
            for v in tri:
                if v not in hands:
                    hands[v]=vertex(base[v],skin[v] or [(1,bones.index('wrist'+key))],skinTone if base[v,2]>c[2]+.093 else dark)
            I.append(tuple(hands[k] for k in tri))
        upper,lower,foot='upperleg01'+key,'lowerleg01'+key,'foot'+key
        a,b,c=h[upper],h[lower],h[foot]
        def limb(j):
            return upper if j<4 else pair(upper,lower,.5) if j==4 else lower
        path=[a+(a-b)*.12,a,a+.38*(b-a),a+.8*(b-a),b,b+.23*(c-b),b+.42*(c-b),b+.75*(c-b),c]
        width=[.083,.102,.095,.071,.067,.072,.069,.05,.044]
        if cut in [0,3] and not f:width=[.083,.111,.11,.091,.085,.089,.087,.077,.061]
        def legmat(j,k,t):
            if j in (6,7,8):return dark
            if k==(4 if side>0 else 12):return accent*.72
            return pants*(.78 if j in (0,3,4) else 1)
        tube(path,(V(width)*(.862 if f else .97)).tolist(),pants,limb,1.09,16,stripe=legmat)
        if side==1 or cut==3:
            loc=a+.361*(b-a)+[side*.079,0,0]
            xx,yy,zz=loc
            loft([(yy-.089,xx,zz,.031,.05),(yy-.081,xx,zz,.045,.063),(yy+.061,xx,zz,.044,.063),(yy+.067,xx,zz,.039,.059)],dark,upper,14)
            tube([(xx+side*.043,yy+.031,zz-.042),(xx+side*.043,yy+.031,zz+.041)],.006,accent,upper,steps=6,axis=(1,0,0))
        tube([a+.46*(b-a),a+.55*(b-a)],(.09 if f else .107),dark,upper,1.06,16)
        for r,col in [(.44,trim),(.49,accent)]:
            tube([b+r*(c-b),b+(r+.04)*(c-b)],.071,col,lower,1,16)
        x,y,z=c
        for r,col in [(.64,accent),(.71,trim),(.76,dark)]:
            tube([b+r*(c-b),b+(r+.05)*(c-b)],.064,col,lower,1,16)
        for j in [-1,1]:
            tube([(x+j*.061,.033,z-.032),(x+j*.064,.038,z+.021),(x+j*.057,.04,z+.136)],.007,accent,foot,steps=6,axis=(1,0,0))
        for band,col in [([(0,.061,.124),(.037,.069,.134),(.051,.065,.129)],ivory),
            ([(.047,.064,.13),(.069,.064,.129),(.087,.059,.095),(.119,.056,.068),(.149,.055,.06)],dark)]:
            loft([(yy,x,z+.047*(1 if yy<.078 else .31),rx,rz) for yy,rx,rz in band],col,foot,22)
        for k in range(3):
            tube([(x-.041,.089+.006*k,z+.106-k*.019),(x+.041,.089+.006*k,z+.106-k*.019)],.005,accent if k==1 else ivory,foot,steps=6)
    assert len(P)<65535
    return V(P),V(I),V(J),V(W),V(C),V(UV),V(A)
