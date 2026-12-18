// Primary visibility is the game's rasterized G-buffer. Trace secondary paths in world space.
cbuffer Frame:register(b0) {
  row_major float4x4 camera;
  float4 lens; // inverse focal scale, jitter
  float3 sun; float gain;
  uint w,h,W,H;
  uint seed,mode,cell,gammaFlag;
};
Texture2D<float4> frame:register(t0);
Texture2D<float4> hdr:register(t1);
StructuredBuffer<float4> vertices:register(t2);
RaytracingAccelerationStructure city:register(t3);
RWTexture2D<float4> radiance:register(u0);
RWTexture2D<float4> diffuse:register(u1);
RWTexture2D<float4> specular:register(u2);
RWTexture2D<float4> normals:register(u3);
RWTexture2D<float> distanceOut:register(u4);
RWStructuredBuffer<float4> moving:register(u5);
float3 read(uint2 p){
  float3 x=saturate(frame[p].xyz*gain);
  return gammaFlag?max(0,lerp(x*12.92,1.055*pow(max(x,0),1./2.4)-.055,step(.0031308,x))):x;
}
float depthZ(uint2 p){return exp2(12*read(p+uint2(W,H)).z)-1;}
float3 atPixel(uint2 p,float z){
  float2 uv=(float2(p)+.5-lens.zw)/float2(w,h);
  return mul(float4((uv*2-1)*float2(1,-1)*lens.xy*z,-z,1),camera).xyz;
}
float3 baseColor(uint2 p){
  float3 c=read(uint2(p.x+(p.y/(h/2))*w,H+h+p.y%(h/2)));
  return c*c;
}
void emitTriangle(uint start, float3 a,float3 b,float3 c,float3 color){
  if(max(length(a-b),length(a-c))>1.15||length(a-camera[3].xyz)>65)a=b=c=0;
  moving[start+0]=float4(a,color.x);
  moving[start+1]=float4(b,color.y);
  moving[start+2]=float4(c,color.z);
}
// Reconstruct a conservative near-field layer from current visibility for skinned and moving objects.
[numthreads(8,8,1)]
void mesh(uint3 idx:SV_DispatchThreadID){
  uint2 p=idx.xy*cell;
  if(p.x>=w||p.y>=h)return;
  uint2 b=min(p+cell,uint2(w,h)-1);
  uint2 u=uint2(b.x,p.y),v=uint2(p.x,b.y);
  float3 A=atPixel(p,depthZ(p)),B=atPixel(u,depthZ(u)),C=atPixel(b,depthZ(b)),D=atPixel(v,depthZ(v));
  float3 base=baseColor(p);
  uint i=(idx.x+idx.y*((w+cell-1)/cell))*6;
  emitTriangle(i,A,B,C,base);
  emitTriangle(i+3,A,C,D,base);
}
uint hash(uint n){n=(n^(n>>16))*0x7feb352d;n=(n^(n>>15))*0x846ca68b;return n^(n>>16);}
float rnd(inout uint s){s=hash(s+0x9e3779b9);return (s>>8)*5.96046448e-8;}
float3 cosineSample(float3 n,inout uint s){
  float r=sqrt(rnd(s)),phi=6.2831853*rnd(s);
  float3 u=normalize(cross(abs(n.y)<.9?float3(0,1,0):float3(1,0,0),n));
  return (cos(phi)*u+sin(phi)*cross(n,u))*r+n*sqrt(max(0,1-r*r));
}
float3 environment(float3 d){
  float day=smoothstep(-.14,.22,sun.y);
  return lerp(float3(.025,.041,.085),lerp(float3(.62,.59,.55),float3(.25,.44,.73),saturate(d.y)),day);
}
struct Hit {float3 n; float3 albedo;float t;};
Hit cast(float3 origin,float3 dir,float farZ){
  RayDesc ray;ray.Origin=origin;ray.Direction=dir;ray.TMin=.055;ray.TMax=farZ;
  RayQuery<RAY_FLAG_FORCE_OPAQUE|RAY_FLAG_SKIP_PROCEDURAL_PRIMITIVES> q;
  q.TraceRayInline(city,RAY_FLAG_NONE,255,ray);
  while(q.Proceed()){}
  Hit hit=(Hit)0;
  if(q.CommittedStatus()==COMMITTED_TRIANGLE_HIT){
    uint i=q.CommittedPrimitiveIndex()*3;
    bool local=q.CommittedInstanceID()==1;
    float4 a=local?moving[i]:vertices[i],b=local?moving[i+1]:vertices[i+1],c=local?moving[i+2]:vertices[i+2];
    hit.t=q.CommittedRayT();
    hit.n=normalize(cross(b.xyz-a.xyz,c.xyz-a.xyz));
    if(dot(dir,hit.n)>0)hit.n=-hit.n;
    hit.albedo=float3(a.w,b.w,c.w);
  }
  return hit;
}
float3 direct(float3 pos,float3 n){
  float facing=saturate(dot(n,sun))*smoothstep(-.04,.18,sun.y);
  if(facing<.001)return 0;
  return cast(pos+n*.06,sun,390).t>0?0:float3(1.75,1.46,1.2)*facing;
}
// Cosine-weighted hemisphere sampling cancels the Lambertian cosine/pdf factor.
float3 path(float3 pos,float3 n,inout uint rng){
  float3 throughput=1,result=0;
  [loop]for(uint b=0;b<3;b++){
    float3 d=cosineSample(n,rng);
    Hit hit=cast(pos,d,210);
    if(hit.t==0){result+=throughput*environment(d);break;}
    n=hit.n;
    pos+=d*hit.t+n*.055;
    throughput*=hit.albedo;
    result+=throughput*direct(pos,n);
    if(b>0){
      float survive=clamp(max(throughput.x,max(throughput.y,throughput.z)),.2,.95);
      if(rnd(rng)>survive)break;
      throughput/=survive;
    }
  }
  return result;
}
[numthreads(8,8,1)]
void shade(uint3 idx:SV_DispatchThreadID){
  uint2 p=idx.xy;
  if(p.x>=w||p.y>=h)return;
  float3 base=baseColor(p);
  uint2 uv=uint2(W,0)+uint2(ceil(float2(p)*float2(W,H)/float2(w,h)));
  float3 info=read(uv);
  uint material=uint(round(info.x*511));
  float metallic=(material&7)/7.;
  float rough=clamp(((material>>3)&15)/15.,.07,1.);
  float2 o=info.yz*2-1;
  float3 n=float3(o,1-abs(o.x)-abs(o.y));
  if(n.z<0)n.xy=(1-abs(n.yx))*float2(n.x<0?-1:1,n.y<0?-1:1);
  n=normalize(n);
  float z=depthZ(p);
  float3 color=hdr[p].rgb;
  if(z<=.05||z>530||any(isnan(n))||(p.x<8&&p.y==0)){
    radiance[p]=float4(color,1);normals[p]=float4(0,1,0,1);specular[p]=0;diffuse[p]=0;distanceOut[p]=0;return;
  }
  float3 pos=atPixel(p,z);
  float3 eye=normalize(camera[3].xyz-pos);
  if(dot(n,eye)<0)n=-n;
  float3 albedo=base*(1-metallic);
  float3 f0=lerp(float3(.04,.04,.04),base,metallic);
  float3 f=f0+(1-f0)*pow(1-saturate(dot(n,eye)),5)*(1-rough);
  normals[p]=float4(n,rough);
  diffuse[p]=float4(albedo,1);
  specular[p]=float4(f,1);
  pos+=n*max(.055,z*.0012);
  float3 reflectDir=reflect(-eye,n);
  Hit r=cast(pos,reflectDir,260);
  float3 reflection=r.t>0?r.albedo*(direct(pos+reflectDir*r.t,r.n)+environment(r.n)*.53):environment(reflectDir);
  distanceOut[p]=r.t;
  float3 lighting=reflection*f*(1-rough)*(1-rough);
  uint rng=hash(p.x+p.y*w+seed*295075153u);
  float3 visibility=direct(pos,n);
  float shadeFactor=saturate(dot(n,sun))*smoothstep(0,.2,sun.y)*(visibility.x==0?.29:0);
  float3 lit=color*(1-shadeFactor)+lighting*.72;
  if(mode==2){
    float3 indirect=path(pos,n,rng);
    lit+=albedo*indirect*.36;
  }
  radiance[p]=float4(max(lit,0),1);
}
