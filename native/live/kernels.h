#pragma once
#include <d3dcompiler.h>
static const char code[] = R"CS(
Texture2D<float4> surface:register(t0);
Texture2D<float4> scene:register(t1);
Texture2D<float4> neural:register(t2);
RWTexture2D<float4> color:register(u0);
RWTexture2D<float> depth:register(u1);
RWTexture2D<float2> motion:register(u2);
cbuffer setup:register(b0){
   uint width,height,W,H;
   float nearZ,farZ,exposure,mixNR;
   float gain,gammaFlag,hideHUD;
};
float3 gamma(float3 x){return max(0,lerp(x*12.92,1.055*pow(max(x,0),1./2.4)-.055,step(.0031308,x)));}
float3 toLinear(float3 x){return lerp(x/12.92,pow((x+.055)/1.055,2.4),step(.04045,x));}
float3 fetch(int2 pos){float3 x=saturate(surface[pos].xyz*gain);return gammaFlag>0?gamma(x):x;}
[numthreads(8,8,1)]
void split(uint3 id:SV_DispatchThreadID){
  if(id.x>=width||id.y>=height)return;
  uint2 p=id.xy;
  float3 x=fetch(p+uint2(0,H));
  color[p]=float4(min(x/max(.004,1.-x),250),1);
  float3 aux=fetch(p+uint2(W,H));
  float2 a=aux.xy-.5;
  float2 mv=sign(a)*(exp2(abs(a)*24.)-1.);
  motion[p]=abs(mv.x)>float(width)||abs(mv.y)>float(height)?float2(0,0):mv;
  float z=exp2(12.*aux.z)-1.;
  depth[p]=z>0?saturate(farZ/(farZ-nearZ)*(1.-nearZ/z)):1;
}
[numthreads(8,8,1)]
void film(uint3 id:SV_DispatchThreadID){
  if(id.x>=W||id.y>=H)return;
  float3 x=max(0,scene[id.xy].rgb)*exposure/.6;
  x=mul(float3x3(.59719,.35458,.04823,.076,.90834,.01566,.0284,.13383,.83777),x);
  x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);
  float3 f=mul(float3x3(1.60475,-.53108,-.07367,-.10208,1.10813,-.00605,-.00327,-.07276,1.07602),x);
  color[id.xy]=float4(gamma(saturate(f)),1);
}
[numthreads(8,8,1)]
void composite(uint3 id:SV_DispatchThreadID){
  if(id.x>=W||id.y>=H)return;
  int2 p=id.xy;
  float3 c=scene[p].rgb;
  if(mixNR>0) {
    float mask=fetch(p+int2(W,0)).r;
    if(width<W){uint type=uint(round(mask*511.))>>7;mask=type==3?1.:type==2?.4:type==1?.16:0.;}
    float edge=length(scene[min(p+int2(1,0),int2(W-1,H-1))].rgb-scene[max(p-int2(1,0),0)].rgb)
               + length(scene[min(p+int2(0,1),int2(W-1,H-1))].rgb-scene[max(p-int2(0,1),0)].rgb);
    float protect=1-smoothstep(.12,.63,edge);
    float3 delta=clamp(neural[p].rgb-c,-.22,.22);
    c+=mixNR*saturate(mask*1.8)*protect*delta;
  }
  float4 hud=hideHUD>0?float4(0,0,0,0):surface[p];
  float3 blended=toLinear(saturate(c))*(1-saturate(hud.a))+hud.rgb*gain;
  color[p]=float4(gamma(saturate(blended)),1);
}
)CS";
struct Params {UINT w,h,W,H;float nearZ,farZ,exposure,blend,gain,gamma,hideHUD;};
struct Compute {
  ComPtr<ID3D12RootSignature> root;
  ComPtr<ID3D12DescriptorHeap> heap;
  ComPtr<ID3D12PipelineState> pso[5];
  UINT step;
  void init(Lab& l) {
    D3D12_DESCRIPTOR_RANGE ranges[2]={{D3D12_DESCRIPTOR_RANGE_TYPE_SRV,3,0,0,0},{D3D12_DESCRIPTOR_RANGE_TYPE_UAV,3,0,0,3}};
    D3D12_ROOT_PARAMETER params[2]{};
    params[0].ParameterType=D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
    params[0].DescriptorTable={2,ranges};
    params[1].ParameterType=D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
    params[1].Constants={0,0,11};
    D3D12_ROOT_SIGNATURE_DESC signature{2,params,0,nullptr,D3D12_ROOT_SIGNATURE_FLAG_NONE};
    ComPtr<ID3DBlob> blob,errors;
    ok(D3D12SerializeRootSignature(&signature,D3D_ROOT_SIGNATURE_VERSION_1,&blob,&errors));
    ok(l.device->CreateRootSignature(0,blob->GetBufferPointer(),blob->GetBufferSize(),IID_PPV_ARGS(&root)));
    const char* names[]={"split","film","composite","composite","composite"};
    for(int i=0;i<5;i++) {
        auto result=D3DCompile(code,sizeof(code)-1,"xiang",nullptr,nullptr,names[i],"cs_5_1",D3DCOMPILE_OPTIMIZATION_LEVEL3,0,&blob,&errors);
        if(errors) std::cerr<<static_cast<char*>(errors->GetBufferPointer())<<std::endl;
        ok(result);
        D3D12_COMPUTE_PIPELINE_STATE_DESC d{};
        d.pRootSignature=root.Get();
        d.CS={blob->GetBufferPointer(),blob->GetBufferSize()};
        ok(l.device->CreateComputePipelineState(&d,IID_PPV_ARGS(&pso[i])));
    }
    D3D12_DESCRIPTOR_HEAP_DESC h{D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV,30,D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE,0};
    ok(l.device->CreateDescriptorHeap(&h,IID_PPV_ARGS(&heap)));
    step=l.device->GetDescriptorHandleIncrementSize(h.Type);
  }
  void draw(Lab& l,int index,const Params &p,ID3D12Resource *shared, ID3D12Resource* in, ID3D12Resource* nr,
            ID3D12Resource* out,ID3D12Resource* depth=nullptr,ID3D12Resource* mv=nullptr) {
    auto cpu=heap->GetCPUDescriptorHandleForHeapStart();cpu.ptr+=6ull*step*index;
    auto gpu=heap->GetGPUDescriptorHandleForHeapStart();gpu.ptr+=6ull*step*index;
    for (auto src:{shared,in?in:shared,nr?nr:shared}) {
        l.device->CreateShaderResourceView(src,nullptr,cpu);cpu.ptr+=step;
    }
    for(auto dst:{out,depth,mv}){
        D3D12_UNORDERED_ACCESS_VIEW_DESC d{};d.Format=DXGI_FORMAT_R32_FLOAT;d.ViewDimension=D3D12_UAV_DIMENSION_TEXTURE2D;
        l.device->CreateUnorderedAccessView(dst,nullptr,dst?nullptr:&d,cpu);cpu.ptr+=step;
    }
    ID3D12DescriptorHeap* heaps[]={heap.Get()};
    l.cmd->SetDescriptorHeaps(1,heaps);l.cmd->SetComputeRootSignature(root.Get());
    l.cmd->SetPipelineState(pso[index].Get());
    l.cmd->SetComputeRootDescriptorTable(0,gpu);
    l.cmd->SetComputeRoot32BitConstants(1,11,&p,0);
    l.cmd->Dispatch(((index?p.W:p.w)+7)/8,((index?p.H:p.h)+7)/8,1);
  }
};
