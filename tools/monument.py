"""Static Huang Xing study. Sculpted sections in metres before scaling to 5.7 m.
Only the anatomical head is derived from MakeHuman CC0. No resident rig or photographs shipped.
"""
from people import np, json, struct, V, get, faces, out
from math import sin, cos, pi
points, tris, rgb = [], [], []
def vertex(x,y,z,patina=1):
    points.append([x,y,z])
    oxid=.5+.28*sin(32*x+11*z)*cos(22*y+41*z)+.17*sin(121*x-55*y+7*z)*cos(151*z+16*x)
    # Darker cast bronze in the recesses, polished cloth ridges and cool oxidation.
    patina*=.80+.047*sin(x*172+y*212+z*343)+.032*cos(z*191-219*x)
    rgb.append([patina*(.145-.057*oxid),patina*(.075+.021*oxid),patina*(.041+.027*oxid)])
def loft(rows,fold=0,tint=1,n=28,cut=0):
    # y centre-x centre-z lateral and sagittal radii
    start=len(points)
    for j,(y,x,z,w,d) in enumerate(rows):
        for k in range(n):
            a=2*pi*k/n
            r=1+fold*(.66*sin(7*a+4*y)+.34*sin(12*a-11*y))
            angle=a if a<pi else a-2*pi
            seam=np.exp(-angle*angle/.009)
            hem=np.exp(-angle*angle/.13)*max(0,1.016-y)
            vertex(x+w*r*sin(a), y+hem*cut*2.1, z+d*r*cos(a)-seam*cut*max(0,(1.12-y)*5),
                   tint*r*(1-min(.68,seam*cut*max(0,1.25-y)*28)))
            if j:
                u=start+j*n+k; v=start+j*n+(k+1)%n
                tris.extend([(u-n,v-n,v),(u-n,v,u)])
    for offset,reverse in [(start,False),(len(points)-n,True)]:
        for i in range(1,n-1):
            tri=[offset,offset+i,offset+i+1]
            tris.append(tri if reverse else tri[::-1])
def strip(rows,tint=1.1):
    # Front-facing bevelled band between two polylines.
    k=len(points)
    for j,(x,y,z,u,v,w) in enumerate(rows):
        vertex(x,y,z,tint*.84);vertex((x+u)/2,(y+v)/2,(z+w)/2+.006,tint);vertex(u,v,w,tint*.88)
        if j:
            for i in [k+3*j,k+3*j+1]:
                tris.extend([(i-3,i-2,i),(i-2,i+1,i)])
def detail(x,y,z,w,h,d,tint=1,n=16):
    loft([(y+sin(a)*h,x,z,max(.0001,cos(a)*w),max(.0001,cos(a)*d)) for a in np.linspace(-pi/2,pi/2,9)],0,tint,n)
# Tailored trousers, cuff breaks and welted shoes, offset stance.
for side in [-1,1]:
    s=side; x=.164*s; z=.035 if s<0 else -.035
    for top in [False,True]:
        profile=[(.001,.089,.157,.063),(.016,.092,.159,.063),(.026,.09,.157,.063)] if not top else [(.023,.091,.154,.063),(.059,.087,.141,.058),(.077,.081,.127,.041),(.12,.072,.088,.014),(.155,.064,.075,0)]
        loft([(h,x+s*q*.26,z+q,w,d) for h,w,d,q in profile],.012,.78 if not top else .94)
    loft([(h,u*s,z*(1-h),r,d) for h,u,r,d in [
        (.075,.165,.098,.107),(.093,.164,.1,.109),(.129,.165,.093,.094),(.148,.16,.094,.096),
        (.19,.163,.091,.091),(.312,.155,.096,.1),(.419,.151,.106,.106),(.475,.149,.105,.11),
        (.52,.142,.113,.118),(.672,.135,.122,.13),(.86,.121,.13,.132),(.984,.104,.131,.128)]],.059,.81)
    strip([(s*(.164-h*.036)-.005,h,z*(1-h)+d,s*(.164-h*.036)+.005,h,z*(1-h)+d) for h,d in [(.102,.112),(.144,.104),(.24,.099),(.46,.115),(.6,.13),(.83,.141)]],.96)
# Jacket skirt, waist, shoulder line, stiff collar, tie, lapels and pockets.
loft([(.723,0,0,.267,.169),(.74,0,0,.274,.172),(.845,0,0,.269,.169),(1.018,0,0,.249,.158),(1.157,0,0,.233,.146),(1.297,0,.003,.24,.159),(1.395,0,0,.259,.147),(1.458,0,-.003,.269,.123),(1.48,0,-.002,.232,.111),(1.506,0,0,.127,.093),(1.538,0,.006,.088,.085)],.018,1.04,116,.068)
# Recessed fly and a pressed front crease with returns at both ends.
loft([(.725,0,-.025,.104,.104),(.84,0,-.02,.15,.142),(.97,0,-.005,.186,.145),(1.06,0,-.01,.193,.155)],.012,.55)
strip([(.009,.912,.146,.015,.91,.147),(.009,1.026,.161,.015,1.027,.161),(.009,1.217,.166,.015,1.211,.167)],.88)
loft([(1.415,0,.014,.087,.093),(1.524,0,.014,.093,.089),(1.552,0,.014,.086,.08),(1.59,0,0,.078,.067)],0,.94)
for s in (-1,1):
    strip([(0,1.202,.165,.016*s,1.225,.166),(.042*s,1.33,.171,.129*s,1.376,.141),(.084*s,1.46,.131,.16*s,1.432,.115),(.072*s,1.48,.115,.129*s,1.476,.11),(.083*s,1.526,.092,.098*s,1.518,.09)],1.23)
    strip([(s*.012,1.509,.127,s*.076,1.462,.131),(0,1.534,.114,s*.078,1.545,.08)],1.26)
    strip([(s*.143,.933,.152,s*.226,.898,.1),(s*.144,.944,.157,s*.23,.91,.102),(s*.145,1.015,.154,s*.229,.979,.1),(s*.15,1.021,.148,s*.229,.988,.094)],1.2)
strip([(-.008,1.223,.173,.008,1.223,.173),(-.04,1.329,.181,.04,1.329,.181),(-.017,1.454,.162,.017,1.454,.162),(-.031,1.5,.147,.031,1.5,.147),(-.022,1.514,.142,.022,1.514,.142)],.52)
strip([(.137,1.355,.15,.214,1.345,.099),(.135,1.37,.15,.212,1.36,.099)])
for h in [1.066,1.196]:
    detail(.015,h,.161,.016,.016,.009,.74)
    detail(.015,h,.167,.012,.012,.006,1.28)
# Relaxed left arm and bent right arm.
loft([(.835,.312,.055,.068,.079),(.855,.309,.052,.065,.075),(1.06,.294,.001,.065,.085),(1.128,.295,-.022,.071,.093),(1.352,.261,0,.074,.102),(1.429,.243,0,.057,.09),(1.465,.222,0,.034,.048)],.031)
drape=len(points)
loft([(1.006,-.284,.042,.092,.098),(1.12,-.295,-.01,.085,.097),(1.373,-.257,-.008,.079,.103),(1.455,-.234,0,.05,.08),(1.468,-.215,0,.032,.05)],.03)
loft([(1.015,-.268,.089,.072,.099),(1.056,-.252,.144,.084,.133),(1.122,-.268,.113,.075,.104),(1.165,-.284,.057,.061,.064)],.038)
detail(.311,.807,.052,.044,.081,.049)
detail(-.217,1.029,.224,.072,.064,.056)
for j in range(4):
    detail(.282+j*.018,.767+abs(j-1)*.005,.088-j*.009,.013,.048,.024,.96)
    detail(-.24+j*.022,1.011+(j-1)*.009,.267-abs(1-j)*.005,.015,.032,.022,.98)
detail(.277,.81,.103,.022,.041,.02)
detail(-.178,1.058,.262,.033,.02,.024)
# Greatcoat folded over the right forearm, two independently fluted hanging layers.
loft([(.367,-.289,.046,.089,.108),(.389,-.289,.044,.094,.122),(.575,-.278,.038,.092,.129),(.867,-.303,.04,.107,.138),(1.02,-.305,.061,.112,.148),(1.129,-.28,.095,.087,.139),(1.165,-.268,.098,.057,.099)],.14,.87,48)
loft([(.72,-.366,.074,.077,.113),(.744,-.361,.078,.09,.129),(.93,-.338,.089,.097,.149),(1.069,-.322,.103,.092,.147),(1.134,-.296,.107,.087,.137),(1.178,-.292,.1,.053,.099),(1.19,-.281,.095,.036,.069)],.084,.99,40)
strip([(-.442,.697,.16,-.392,.689,.196),(-.408,.924,.213,-.349,.92,.247),(-.345,1.088,.257,-.286,1.053,.254),(-.284,1.154,.22,-.216,1.107,.237),(-.23,1.139,.187,-.207,1.103,.206)],1.12)
# The reference has a low elbow. Lower the crook with the cloth over it,
# retaining the full shoulder height and keeping the coat off the shoes.
for k in range(drape,len(points)):
    x,y,z=points[k]
    if x>=0: continue
    bend=max(0,min(1,(y-.46)/.48,(1.44-y)/.34))
    points[k]=(x-.014*bend, y-.132*bend, z-.018*bend)
# Reshape the jaw, brow, cheeks, side part and nape of a CC0 anatomical head.
v=np.asarray(V).copy()
for line in get('targets/macrodetails/asian-male-young.target').splitlines():
    a=line.split()
    if len(a)==4 and a[0].isdigit(): v[int(a[0])]+=np.array(a[1:],float)
body=np.unique(faces['body'])
v[:,1]-=v[body,1].min()
v*=1.78/v[body,1].max()
lookup={}
for group in ['body','helper-l-eye','helper-r-eye']:
    for tri in faces[group]:
        if v[list(tri),1].min()<1.493: continue
        for i in tri:
            if i in lookup: continue
            lookup[i]=len(points)
            x,y,z=v[i]; d=y-1.6625
            x*=1.16+.09*np.exp(-((d+.085)/.035)**2)
            z-=.033
            y+=.008+.008*z
            t=1.03
            if d>.051+.095*x-.04*(z<.038)-.094*(z<-.037):
                y+=.023+.003*sin(x*166+z*43)
                x*=1.069;z*=1.076;t=.71
            if group!='body' and np.hypot(abs(x)-.036,d)<.008:t=.56
            if z>.076 and .008<d<.032 and .009<abs(x)<.077:z+=.005
            # A shallow swept moustache sits on the upper lip, rather than a projecting bar.
            if z>.104:
                lip=np.exp(-((d+.060-abs(x)*.14)/.005)**2-(x/.031)**6)
                t*=1-.62*lip
                z+=.002*lip
                if .006<d<.023 and abs(x)<.073:
                    t*=1-.33*np.exp(-((abs(x)-.037)/.022)**2)
            y=1.505+(y-1.505)*1.075
            vertex(x,y,z,t)
        tris.append([lookup[i] for i in tri])
for s in [-1,1]:
    strip([(s*.009,1.693,.122,s*.069,1.7,.112),(s*.011,1.702,.126,s*.057,1.709,.118)],.57)
loft([(1.531,0,.098,.015,.018),(1.543,0,.102,.036,.031),(1.564,0,.109,.045,.029),(1.589,0,.124,.03,.014)],.1,.66)
p=np.array(points)
p*=5.7/p[:,1].max()
i=np.asarray(tris)
norm=np.zeros_like(p)
f=np.cross(p[i[:,1]]-p[i[:,0]],p[i[:,2]]-p[i[:,0]])
for k in range(3):np.add.at(norm,i[:,k],f)
norm/=np.maximum(1e-10,np.linalg.norm(norm,axis=1,keepdims=True))
raw=bytearray()
doc=dict(asset=dict(version='2.0',generator='Project Xiang / Huang Xing'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name='HuangXing',mesh=0)],accessors=[],bufferViews=[])
for idx,a in enumerate([p,norm,rgb,i.flatten()]):
    arr=np.asarray(a,dtype='<f4' if idx!=3 else '<u2')
    data=arr.tobytes()
    doc['bufferViews'].append(dict(buffer=0,byteLength=len(data),byteOffset=len(raw)))
    raw.extend(data+bytes(-len(data)%4))
    doc['accessors'].append(dict(bufferView=idx,componentType=5126 if idx!=3 else 5123,count=len(a),type='VEC3' if idx!=3 else 'SCALAR'))
doc['accessors'][0].update(min=p.min(0).tolist(),max=p.max(0).tolist())
doc['meshes']=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,COLOR_0=2),indices=3,material=0)])]
doc['materials']=[dict(doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=.62,roughnessFactor=.78))]
doc['buffers']=[dict(byteLength=len(raw))]
s=json.dumps(doc,separators=(',',':')).encode()
s+=b' '*(-len(s)%4)
assert len(p)<65536 and np.isfinite(norm).all()
(out/'huangxing.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(s)+len(raw),len(s),0x4e4f534a)+s+struct.pack('<II',len(raw),0x004e4942)+raw)
print(len(p),len(i),p.min(0),p.max(0))
