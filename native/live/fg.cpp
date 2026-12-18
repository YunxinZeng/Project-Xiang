#include "temporal.h"
#include <DirectXMath.h>
#include <nvsdk_ngx_helpers_dlssg_d3d.h>
using namespace DirectX;
static NVSDK_NGX_Parameter* params=nullptr;
static NVSDK_NGX_Handle* handle=nullptr;
XIANG_API void XiangFGClose(){
    if(handle)NVSDK_NGX_D3D12_ReleaseFeature(handle);
    if(params)NVSDK_NGX_D3D12_DestroyParameters(params);
    params=nullptr;handle=nullptr;
}
XIANG_API unsigned XiangFGOpen(ID3D12GraphicsCommandList* list,const FrameGuides* f){
    XiangFGClose();
    auto r=NVSDK_NGX_D3D12_GetCapabilityParameters(&params);
    if(NVSDK_NGX_FAILED(r))return r;
    NVSDK_NGX_DLSSG_Create_Params args{};
    args.Width=f->W;args.Height=f->H;
    args.NativeBackbufferFormat=DXGI_FORMAT_R8G8B8A8_UNORM;
    args.RenderWidth=f->width;args.RenderHeight=f->height;
    r=NGX_D3D12_CREATE_DLSSG(list,1,1,&handle,params,&args);
    return NVSDK_NGX_FAILED(r)?unsigned(r):0;
}
XIANG_API unsigned XiangFGRun(ID3D12GraphicsCommandList* list,const FrameGuides* f,
    ID3D12Resource* color,ID3D12Resource* depth,ID3D12Resource* motion,ID3D12Resource* out){
    NVSDK_NGX_D3D12_DLSSG_Eval_Params e{};
    e.pBackbuffer=color;e.pDepth=depth;e.pMVecs=motion;e.pOutputInterpFrame=out;
    NVSDK_NGX_DLSSG_Opt_Eval_Params p{};
    auto read=[](const float* m){XMFLOAT4X4 a;memcpy(&a,m,64);return XMLoadFloat4x4(&a);};
    auto store=[](float m[4][4],FXMMATRIX a){XMFLOAT4X4 q;XMStoreFloat4x4(&q,a);memcpy(m,&q,64);};
    auto& c=f->pose;
    auto& old=f->reset?c:f->previous;
    auto proj=read(c.projection),inv=XMMatrixInverse(nullptr,proj);
    auto prev=inv*read(c.world)*read(old.view)*read(old.projection);
    store(p.cameraViewToClip,proj);store(p.clipToCameraView,inv);
    store(p.clipToLensClip,XMMatrixIdentity());
    store(p.clipToPrevClip,prev);store(p.prevClipToClip,XMMatrixInverse(nullptr,prev));
    for(int i=0;i<3;i++){
        p.cameraPos[i]=c.world[12+i];p.cameraUp[i]=c.world[4+i];
        p.cameraRight[i]=c.world[i];p.cameraFwd[i]=-c.world[8+i];
    }
    p.cameraNear=f->nearZ;p.cameraFar=f->farZ;p.cameraAspectRatio=float(f->W)/f->H;p.cameraFOV=c.verticalFov;
    p.cameraMotionIncluded=true;p.reset=f->reset;p.jitterOffset[0]=f->jx;p.jitterOffset[1]=f->jy;
    p.mvecScale[0]=1.f/f->width;p.mvecScale[1]=1.f/f->height;
    p.mvecsSubrectSize=p.depthSubrectSize={f->width,f->height};
    p.backbufferSubrectSize=p.outputInterpSubrectSize={f->W,f->H};
    auto r=NGX_D3D12_EVALUATE_DLSSG(list,handle,params,&e,&p);
    return NVSDK_NGX_FAILED(r)?unsigned(r):0;
}
