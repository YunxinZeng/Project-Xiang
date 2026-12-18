"""Offline authoring tool. Python 3.11 + numpy. Only fetch CC0 mesh data at a pinned revision."""
import json, struct, urllib.request, zlib
from pathlib import Path
import numpy as np

revision = 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482'
cache = Path('artifacts/human')
cache.mkdir(exist_ok=True, parents=True)
out = Path('public/people')
out.mkdir(exist_ok=True, parents=True)
def get(name):
    dest = cache / Path(name).name
    if not dest.exists():
        url = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/'+revision+'/makehuman/data/'+name
        urllib.request.urlretrieve(url,dest)
    data = dest.read_text(encoding='utf8')
    assert 'CC0' in data
    return data
rig=json.loads(get('rigs/default.mhskel'))
weights=json.loads(get('rigs/default_weights.mhw'))['weights']
bones=list(rig['bones'])
faces={}; V=[]
for l in get('3dobjs/base.obj').splitlines():
    if l.startswith('v '): V.append(list(map(float,l.split()[1:4])))
    if l.startswith('g '): g=l.split()[1]; faces.setdefault(g,[])
    if l.startswith('f '):
        f=[int(s.split('/')[0])-1 for s in l.split()[1:]]
        for t in range(2,len(f)): faces[g].append((f[0],f[t-1],f[t]))
skin = [[] for _ in V]
for name,vals in weights.items():
    for i,w in vals: skin[i].append((w,bones.index(name)))
def portrait(female):
    # Original procedural albedo, in millimetres about the eye joints. Separate UV island for the eyes.
    v,u=(np.mgrid[:512,:512].astype(float)+.5)/512
    x,y=np.abs(u-.5)*190,80-v*320
    a=np.full((512,512,3),255.)
    def blend(rgb,amount):
        a[:]+=(np.asarray(rgb)-a)*np.clip(amount[...,None],0,1)
    def smooth(d,w):
        t=np.clip(.5+d/w,0,1)
        return t*t*(3-2*t)
    def gauss(t):return np.exp(-t*t)
    q=(x-11)/46
    ridge=18+4*np.sin(q*2.95)-2*q
    weight=smooth(x-11,6)*smooth(57-x,9)
    blend([119,92,89],.19*gauss((x-32)/18)*gauss((y-6)/6))
    blend([52,46,46],weight*smooth((2.7 if female else 3.4)-1.46*q-np.abs(y-ridge),2.6))
    blend([250,179,175],.29*gauss((x-44)/20)*gauss((y+21)/11))
    # Soft occlusion at the nostrils, lower eyelid crease and the philtrum.
    blend([104,68,63],.37*gauss((x-11)/4.3)*gauss((y+(41 if female else 44))/2.1))
    blend([175,109,106],.24*gauss((x-31)/15)*gauss((y+6.6+.012*(x-31)**2)/2.2))
    blend([191,126,112],.25*gauss((x-4)/2)*gauss((y+55)/8))
    blend([253,216,190],.17*gauss((x-1)/5)*gauss((y+25)/16))
    if not female:
        beard=smooth(-y-49,11)*smooth(109+y,16)*smooth(x-24+np.maximum(0,-y-76),6)
        blend([139,135,142],beard*(.1+.044*np.cos(7*x+5*y)))
    f=x/(23 if female else 25)
    line=y+(61.9 if female else 69.6)-2.3*f*f
    extent=np.maximum(0,1-f*f)
    top=extent*(4.2+1.9*gauss((f-.28)/.15))
    base=extent*6.35
    blend([210,112 if female else 149,151 if female else 166],
          smooth(1-f,.18)*smooth(top-line,2.8)*smooth(line+base,3.2))
    blend([110,62,69],.83*gauss(line/1.05)*smooth(1-f,.22))
    dx,dy=(u-.5)*48,(.84-v)*116
    r=np.hypot(dx,dy)
    blend([238,232,219],(v>.675).astype(float))
    blend([36,27,26],smooth(6.1-r,.52))
    blend([114,76,51],smooth(5.45-r,.82)*(.54+.23*np.cos(29*np.arctan2(dy,dx)+r)))
    blend([22,18,22],smooth(3.06-r,.42))
    blend([254,254,241],smooth(.94-np.hypot(dx+1.91,dy-1.89),.42))
    def chunk(kind,raw):
        return struct.pack('>I',len(raw))+kind+raw+struct.pack('>I',zlib.crc32(kind+raw))
    image=b''.join(bytes([0])+line.tobytes() for line in a.round().astype('uint8'))
    return (bytes.fromhex('89504e470d0a1a0a')+chunk(b'IHDR',struct.pack('>IIBBBBB',512,512,8,2,0,0,0))+
            chunk(b'IDAT',zlib.compress(image,9))+chunk(b'IEND',b''))

def make(female,design=None):
    gender='female' if female else 'male'
    v=np.array(V)
    for line in get('targets/macrodetails/asian-'+gender+'-young.target').splitlines():
        a=line.split()
        if len(a)==4 and a[0].isdigit(): v[int(a[0])]+=np.array(a[1:],float)
    body=np.unique(faces['body'])
    v[:,1]-=v[body,1].min()
    v*= (1.69 if female else 1.78)/v[body,1].max()
    joint=lambda n:v[rig['joints'][rig['bones'][n]['head']]].mean(0)
    heads={k:joint(k) for k in bones}
    neck=joint('neck01')[1]
    eye=joint('eye.L')
    root=joint('root')[1]
    if design:
        if 'locks' not in bones:
            bones.append('locks')
            rig['bones']['locks']={'head':rig['bones']['head']['head'],'parent':'head'}
        heads['locks']=heads['head']+[0,.05,-.026]
        from character import fashion
        return exportMesh(gender,design,heads,*fashion(design,heads,bones,v,faces,skin))
    groups=['body','helper-l-eye','helper-r-eye','helper-l-eyelashes-1','helper-r-eyelashes-1']
    tri=np.array(sum([faces[k] for k in groups],[]))
    indices,idx=np.unique(tri.reshape(-1),return_inverse=True)
    P=v[indices].copy()
    I=idx.reshape(-1,3)
    J=np.zeros((len(P),4),np.uint16); W=np.zeros_like(J,dtype=float)
    colors=[]
    garment=[]
    eyes=set(np.array(faces['helper-r-eye']+faces['helper-l-eye']).flatten().tolist())
    # Tailored jacket, trousers and footwear. Use the mesh topology itself to avoid garment intersections.
    for i,original in enumerate(indices):
        x,y,z=P[i]; ax=abs(x)
        factors=sorted(skin[original],reverse=True)[:4] or [(1,bones.index('head'))]
        for j,(w,b) in enumerate(factors): W[i,j]=w;J[i,j]=b
        W[i]/=W[i].sum()
        jointName=bones[J[i,0]]
        arm=any(s in jointName for s in ['arm','wrist','finger','metacarpal','thumb'])
        col='e6ac89' if not female else 'f1ba9d'
        if original in eyes:
            col='ffffff'
            P[i,2]+=.001
        elif original not in body: col='302220'
        elif y>eye[1]+.041-.065*(z<eye[2]-.04)-.07*(z<eye[2]-.115)-.01*np.sin(47*x) and y>neck:
            col='2c2426' if female else '201e21'
            sweep=np.sin(118*x+46*z+15*y)
            P[i]+=(P[i]-[0,eye[1],eye[2]-.082])*((.19 if female else .12)+.024*sweep)
            if y>eye[1]+.052:
                P[i,0]+=.012*np.clip((y-eye[1]-.052)/.05,0,1)
                P[i,1]+=.011*(1-np.exp(-((x+.021+z*.08)/.009)**2))
            crown=np.clip((y-eye[1]-.018)/.066,0,1)
            P[i,1]+=crown*(.004*np.cos(185*x+49*z)+.009*np.exp(-((x+.028)/.045)**2))
            P[i,2]+=crown*.012*np.sin(18*x+1.3)
            if sweep>.35: col='392c29' if female else '30292a'
            if female and z<eye[2]-.14: P[i,1]-=.088
        elif (y>neck and ax<.09) or y>neck+.023:
            pass
        elif arm and (ax>abs(joint('wrist.L')[0])-.012 or 'wrist' in jointName or 'finger' in jointName):pass
        elif y<.116:
            col='e8e4de' if y<.034 else '24262a'
            P[i,0]*=1.04; P[i,2]*=1.095
            P[i,1]=max(.006,y-.005)
        elif y<root+.058 and not arm:
            col='242d3b' if y>root+.02 else '344154'
            P[i,0]*=1.065
            # Radial trouser ease around each leg, with compression around the knee and cuff.
            wrinkle=np.exp(-((y-.45)/.074)**2)+.8*np.exp(-((y-.17)/.066)**2)
            fold=.007*wrinkle*np.sin(y*110+x*21+z*37)
            P[i,2]*=1.28+fold*13
            P[i,0]+=(x-np.sign(x)*.104)*(.19+fold*17)
            if y>root-.1 and z>.045:P[i,2]=max(P[i,2],.118-.26*ax)
        else:
            col='d36b39' if not female else '488c91'
            if arm:
                if ax>abs(joint('wrist.L')[0])-.06:col='222f41'
                else:
                    P[i,2]=z*1.055+.005*np.sin(99*y+28*x+z*25)
                    P[i,0]+=.012*np.sign(x)*np.cos(5*y)
            else:
                P[i,0]*=1.11
                P[i,2]*=1.24
                P[i,2]+=.006*np.sin(51*y+20*ax)*np.exp(-((y-root-.15)/.19)**2)
                if z>.05 and y<neck-.08: P[i,2]=max(P[i,2],.13-.72*ax**2+.007*np.sin(70*y+24*ax))
                if y<root+.095 or (z>0 and ax<.009):col='26354a'
                elif z>0 and ax<.045 and y>neck-.14+ax*2:col='f4f1eb'
                elif z<0 and abs(y-neck+.269+.09*ax)<.011:col='dad8ce'
                elif z<0 and y>neck-.262 and ax>.118:col='223344'
                elif z>0 and abs(y-root-.19-ax*.28)<.012 and ax>.06:col='36404a'
                elif z<0 and abs(y-root-.13)<.012:col='2c3a48'
        rgb=(np.array(list(bytes.fromhex(col)))/255)**2.2
        shade=0.
        if col in ('d36b39','488c91'):
            shade=1+.08*np.sin(52*y+x*11)*np.cos(z*35)
            if z<0:shade*=1-.26*np.exp(-((neck-y-.165)/.125)**2)*np.exp(-(ax/.145)**2)
            if arm:shade*=.9+.09*np.sin(y*98+42*z+9*x)
            rgb*=shade
        garment.append(shade)
        colors.append(rgb)
    # Relax the coat over the torso, keeping the sleeve and neck seams anchored.
    fit=(P[:,1]>root+.08)&(P[:,1]<neck-.065)&(np.abs(P[:,0])<.195)&(P[:,2]>.05)
    ends=np.concatenate((I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]))
    src,dst=ends.T
    for _ in range(10):
        avg=np.bincount(src,weights=P[dst,2],minlength=len(P))/np.maximum(1,np.bincount(src,minlength=len(P)))
        P[fit,2]+=(avg[fit]-P[fit,2])*.47
    # Rolled collar and folded hood, skinned to the upper spine. A closed strip returns into the lining.
    rings=[(.066,.073,.006,.005,.0,.0),(.076,.086,.031,.007,.0,.0),
           (.094,.101,.028,.031,.04,.86),(.116,.127,-.014,.092,.092,.96),
           (.131,.131,-.032,.118,.147,.79),(.123,.109,-.05,.113,.165,.64),
           (.101,.092,-.054,.079,.14,.0),(.067,.072,-.036,.015,.02,.0)]
    base=len(P); cols=48
    hood=[]; stitch=[]
    for row,(rx,rz,dy,back,drop,shade) in enumerate(rings):
        for i in range(cols):
            a=2*np.pi*i/cols
            x,z=np.sin(a),np.cos(a)
            w=(1-z)/2
            fold=.005*np.sin(5*a+.32*row)*w
            hood.append([(rx+fold)*x,neck+dy-drop*w**3-.067*max(z,0)**4+fold,
                         .013+(rz+fold)*z-back*w**2+(.023 if female else 0)*w])
            garment.append(shade)
            colors.append(np.array([.021,.032,.048]) if not shade else
                          (np.array(list(bytes.fromhex('488c91' if female else 'd36b39')))/255)**2.2*shade)
            j=base+row*cols+i
            k=base+row*cols+(i+1)%cols
            if row:stitch.extend([(j-cols,j,k-cols),(k-cols,j,k)])
    P=np.vstack((P,hood))
    I=np.vstack((I,stitch))
    J=np.vstack((J,np.tile([bones.index('spine01'),0,0,0],(len(hood),1))))
    W=np.vstack((W,np.tile([1,0,0,0],(len(hood),1))))
    uv=np.zeros((len(P),2))
    uv[:,1]=.647
    front=(P[:,1]>eye[1]-.115)&(P[:,2]>eye[2]-.071)
    uv[front,0]=np.clip(.5+P[front,0]/.19,.002,.998)
    uv[front,1]=np.clip((eye[1]+.08-P[front,1])/.32,.002,.647)
    pupil=np.where(np.isin(indices,list(eyes)))[0]
    uv[pupil,0]=.5+(np.abs(P[pupil,0])-eye[0])/.048
    uv[pupil,1]=.84+(eye[1]-P[pupil,1])/.116
    return exportMesh(gender,design,heads,P,I,J,W,colors,uv,garment)
def exportMesh(gender,design,heads,P,I,J,W,colors,uv,garment):
    female=gender=='female'
    normal=np.zeros_like(P)
    u=P[I[:,1]]-P[I[:,0]]; w=P[I[:,2]]-P[I[:,0]]
    for k in range(3): np.add.at(normal,I[:,k],np.cross(u,w))
    normal/=np.maximum(1e-9,np.linalg.norm(normal,axis=1,keepdims=True))
    binary=bytearray()
    doc=dict(asset=dict(version='2.0',generator='Xiang / MakeHuman CC0 '+revision),scene=0,scenes=[dict(nodes=[0,1+bones.index('root')])],nodes=[dict(name='Resident',mesh=0,skin=0)],accessors=[],bufferViews=[])
    def add(a,typ='VEC3',short=False):
        d=np.asarray(a,dtype='<u2' if short else '<f4')
        raw=d.tobytes()
        n=len(doc['accessors'])
        doc['bufferViews'].append(dict(buffer=0,byteLength=len(raw),byteOffset=len(binary)))
        binary.extend(raw+b'\0'*(-len(raw)%4))
        doc['accessors'].append(dict(bufferView=len(doc['bufferViews'])-1,componentType=5123 if short else 5126,count=len(d),type=typ))
        if n==0:doc['accessors'][0].update(min=d.min(0).tolist(),max=d.max(0).tolist())
        return n
    ib=[]
    for name in bones:
        b=rig['bones'][name]
        pos=heads[name]
        n=dict(name=name.replace('.','_'),translation=(pos-heads.get(b['parent'],0)).tolist())
        child=[j+1 for j,t in enumerate(bones) if rig['bones'][t]['parent']==name]
        if child:n['children']=child
        doc['nodes'].append(n)
        m=np.eye(4);m[3,:3]=-pos;ib.append(m)
    attr=dict(POSITION=add(P),NORMAL=add(normal),COLOR_0=add(colors),TEXCOORD_0=add(uv,'VEC2'),_CLOTH=add(garment,'SCALAR'),JOINTS_0=add(J,'VEC4',True),WEIGHTS_0=add(W,'VEC4'))
    doc['meshes']=[dict(primitives=[dict(attributes=attr,indices=add(I.reshape(-1),'SCALAR',True),material=0)])]
    png=Path('artifacts/faces/'+design['id']+'.png').read_bytes() if design else portrait(female)
    doc['images']=[dict(bufferView=len(doc['bufferViews']),mimeType='image/png')]
    doc['bufferViews'].append(dict(buffer=0,byteLength=len(png),byteOffset=len(binary)))
    binary.extend(png+b'\0'*(-len(png)%4))
    doc['textures']=[dict(source=0)]
    doc['materials']=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.68))]
    doc['skins']=[dict(inverseBindMatrices=add(ib,'MAT4'),joints=list(range(1,len(bones)+1)))]
    doc['buffers']=[dict(byteLength=len(binary))]
    raw=json.dumps(doc,separators=(',',':')).encode()
    raw+=b' '*(-len(raw)%4)
    data=struct.pack('<4sIIII',b'glTF',2,28+len(raw)+len(binary),len(raw),0x4e4f534a)+raw+struct.pack('<II',len(binary),0x004e4942)+binary
    if design:gender=design['id']
    (out/(gender+'.glb')).write_bytes(data)
    print(gender,len(bones),len(P),len(I),len(data))
if __name__=="__main__":
    make(False)
    make(True)
