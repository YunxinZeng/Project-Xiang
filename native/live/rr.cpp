#include "temporal.h"
#include <nvsdk_ngx_helpers_dlssd_d3d.h>
static NVSDK_NGX_Parameter *params;
static NVSDK_NGX_Handle *handle;
XIANG_API void XiangRRClose(){
    if(handle)NVSDK_NGX_D3D12_ReleaseFeature(handle);
    if(params)NVSDK_NGX_D3D12_DestroyParameters(params);
    handle=nullptr;params=nullptr;
}
XIANG_API unsigned XiangRROpen(ID3D12GraphicsCommandList* list,const FrameGuides* f){
    XiangRRClose();
    auto r=NVSDK_NGX_D3D12_GetCapabilityParameters(&params);
    if(NVSDK_NGX_FAILED(r))return r;
    NVSDK_NGX_DLSSD_Create_Params p{};
    p.InDenoiseMode=NVSDK_NGX_DLSS_Denoise_Mode_DLUnified;
    p.InRoughnessMode=NVSDK_NGX_DLSS_Roughness_Mode_Packed;
    p.InUseHWDepth=NVSDK_NGX_DLSS_Depth_Type_HW;
    p.InWidth=f->width;p.InHeight=f->height;p.InTargetWidth=f->W;p.InTargetHeight=f->H;
    p.InPerfQualityValue=NVSDK_NGX_PerfQuality_Value_MaxQuality;
    p.InFeatureCreateFlags=NVSDK_NGX_DLSS_Feature_Flags_IsHDR|NVSDK_NGX_DLSS_Feature_Flags_MVLowRes|NVSDK_NGX_DLSS_Feature_Flags_AutoExposure;
    r=NGX_D3D12_CREATE_DLSSD_EXT(list,1,1,&handle,params,&p);
    return NVSDK_NGX_FAILED(r)?unsigned(r):0;
}
XIANG_API unsigned XiangRRRun(ID3D12GraphicsCommandList* list,FrameGuides* f,ID3D12Resource** guides,
    ID3D12Resource* depth,ID3D12Resource* motion,ID3D12Resource* output){
    NVSDK_NGX_D3D12_DLSSD_Eval_Params p{};
    p.pInColor=guides[0];p.pInDiffuseAlbedo=guides[1];p.pInSpecularAlbedo=guides[2];
    p.pInNormals=guides[3];p.pInSpecularHitDistance=guides[4];
    p.pInDepth=depth;p.pInMotionVectors=motion;p.pInOutput=output;
    p.InJitterOffsetX=f->jx;p.InJitterOffsetY=f->jy;p.InMVScaleX=p.InMVScaleY=1;
    p.InRenderSubrectDimensions={f->width,f->height};p.InReset=f->reset;
    p.pInWorldToViewMatrix=f->pose.view;p.pInViewToClipMatrix=f->pose.projection;
    p.InPreExposure=p.InExposureScale=1;
    auto r=NGX_D3D12_EVALUATE_DLSSD_EXT(list,handle,params,&p);
    return NVSDK_NGX_FAILED(r)?unsigned(r):0;
}
