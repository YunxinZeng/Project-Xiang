// Isolated compatibility check. Use the NGX runtime and the game's own project identifier.
#include "xiang_backend.h"
#include <nvsdk_ngx.h>
#include <cstdio>
static NVSDK_NGX_Parameter *nr;
static NVSDK_NGX_Handle *model;
XIANG_API void XiangNRClose(){
    if(model) NVSDK_NGX_D3D12_ReleaseFeature(model);
    if(nr) NVSDK_NGX_D3D12_DestroyParameters(nr);
    model=nullptr; nr=nullptr;
}
XIANG_API uint32_t XiangNRCreate(ID3D12GraphicsCommandList* list,unsigned w,unsigned h){
    auto r=NVSDK_NGX_D3D12_GetCapabilityParameters(&nr);
    if (NVSDK_NGX_FAILED(r)) return r;
    nr->Set("CreationNodeMask",1u);
    nr->Set("VisibilityNodeMask",1u);
    nr->Set("Width",w); nr->Set("Height",h);
    nr->Set("OutWidth",w); nr->Set("OutHeight",h);
    nr->Set("DLSSNR.Enabled",1u);
    nr->Set("DLSSNR.Width",w);
    nr->Set("DLSSNR.Height",h);
    nr->Set("DLSSNR.Hint.Render.Preset",0u);
    nr->Set("DLSSNR.Intensity",1.f);
    nr->Set("DLSSNR.Style",0u);
    nr->Set("DLSSNR.LocalStructureStrength",1.f);
    nr->Set("DLSSNR.LocalToneStrength",1.f);
    nr->Set("DLSSNR.SkinStructureStrength",1.f);
    nr->Set("DLSSNR.UseAutoMask",1u);
    nr->Set("DLSSNR.UICorrection",0u);
    r=NVSDK_NGX_D3D12_CreateFeature(list,NVSDK_NGX_Feature_Reserved18,nr,&model);
    return NVSDK_NGX_FAILED(r) ? unsigned(r): 0;
}
XIANG_API uint32_t XiangNREval(ID3D12GraphicsCommandList* list,ID3D12Resource *color,ID3D12Resource *depth,
    ID3D12Resource *motion,ID3D12Resource *output,unsigned reset,float structure,float tone,unsigned style){
    if(!model || !nr)return E_FAIL;
    nr->Set("DLSSNR.Color",color);
    nr->Set("DLSSNR.Depth",depth);
    nr->Set("DLSSNR.MVec",motion);
    nr->Set("DLSSNR.Output",output);
    nr->Set("DLSSNR.DepthInverted",0u);
    nr->Set("DLSSNR.Reset",reset);
    auto rect=[&](const char* key,ID3D12Resource* tex){
        const auto d=tex->GetDesc();
        char name[96];
        auto set=[&](const char* suffix,unsigned value){
            sprintf_s(name,"DLSSNR.%sSubrect%s",key,suffix); nr->Set(name,value);
        };
        set("BaseX",0);set("BaseY",0);set("Width",unsigned(d.Width));set("Height",d.Height);
    };
    rect("Color",color);rect("Output",output);rect("MVec",motion);rect("Depth",depth);
    nr->Set("DLSSNR.MVecScaleX",1.f);
    nr->Set("DLSSNR.MVecScaleY",1.f);
    nr->Set("DLSSNR.LocalStructureStrength",structure);
    nr->Set("DLSSNR.SkinStructureStrength",structure);
    nr->Set("DLSSNR.LocalToneStrength",tone);
    nr->Set("DLSSNR.Style",style);
    auto r=NVSDK_NGX_D3D12_EvaluateFeature(list,model,nr,nullptr);
    return NVSDK_NGX_FAILED(r) ? unsigned(r) : 0;
}
