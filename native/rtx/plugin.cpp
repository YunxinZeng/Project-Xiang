#include "xiang_backend.h"
#include <cmath>
#include <new>
#include <nvsdk_ngx_helpers_d3d.h>
#include <wrl.h>
struct Context
{
    Microsoft::WRL::ComPtr<ID3D12Device> dev;
    NVSDK_NGX_Parameter *params{};
    NVSDK_NGX_Handle *feature{};
    uint32_t w{}, h{}, W{}, H{};
};
XIANG_API uint32_t XiangVersion()
{
    return 1;
}
XIANG_API void XiangReleaseSR(void* opaque){
    auto* s=static_cast<Context*>(opaque);
    if(s&&s->feature) {
        NVSDK_NGX_D3D12_ReleaseFeature(s->feature);
        s->feature=nullptr;
    }
}
XIANG_API void XiangClose1(void *opaque)
{
    auto *s = static_cast<Context *>(opaque);
    if (!s)
        return;
    if (s->feature)
        NVSDK_NGX_D3D12_ReleaseFeature(s->feature);
    if (s->params)
        NVSDK_NGX_D3D12_DestroyParameters(s->params);
    NVSDK_NGX_D3D12_Shutdown1(s->dev.Get());
    delete s;
}
XIANG_API uint32_t XiangStart1(ID3D12Device *dev, const wchar_t *path, const wchar_t *cache, void **session)
{
    if (!session || !dev || !path || !cache || *session)
        return E_INVALIDARG;
    auto *s = new (std::nothrow) Context{};
    if (!s)
        return E_OUTOFMEMORY;
    s->dev = dev;
    NVSDK_NGX_FeatureCommonInfo info{};
    info.PathListInfo = {&path, 1};
    auto r = NVSDK_NGX_D3D12_Init_with_ProjectID("7ff21099-4486-475c-92d0-40f00451a208", NVSDK_NGX_ENGINE_TYPE_CUSTOM,
                                                 "0.6.6", cache, dev, &info);
    if (NVSDK_NGX_FAILED(r))
    {
        delete s;
        return r;
    }
    r = NVSDK_NGX_D3D12_GetCapabilityParameters(&s->params);
    if (NVSDK_NGX_FAILED(r))
    {
        XiangClose1(s);
        return r;
    }
    *session = s;
    return 0;
}
XIANG_API uint32_t XiangCapability1(void *session, const char *key, int *value)
{
    if (!session || !value || !key)
        return E_INVALIDARG;
    const auto r = static_cast<Context *>(session)->params->Get(key, value);
    return NVSDK_NGX_FAILED(r) ? uint32_t(r) : 0u;
}
XIANG_API uint32_t XiangCreate1(void *session, ID3D12GraphicsCommandList *list, uint32_t w, uint32_t h, uint32_t W,
                                uint32_t H)
{
    auto *s = static_cast<Context *>(session);
    if (!s || !list || s->feature || w > W || h > H || !w || !h)
        return E_INVALIDARG;
    NVSDK_NGX_DLSS_Create_Params create{};
    create.Feature = {w, h, W, H,
                      w == W && h == H ? NVSDK_NGX_PerfQuality_Value_DLAA : NVSDK_NGX_PerfQuality_Value_MaxQuality};
    create.InFeatureCreateFlags = NVSDK_NGX_DLSS_Feature_Flags_IsHDR | NVSDK_NGX_DLSS_Feature_Flags_MVLowRes |
                                  NVSDK_NGX_DLSS_Feature_Flags_AutoExposure;
    auto r = NGX_D3D12_CREATE_DLSS_EXT(list, 1, 1, &s->feature, s->params, &create);
    if (NVSDK_NGX_FAILED(r))
        return r;
    s->w = w;
    s->h = h;
    s->W = W;
    s->H = H;
    return 0;
}
XIANG_API uint32_t XiangEvaluate1(void *session, const XiangFrame1 *f)
{
    auto *s = static_cast<Context *>(session);
    if (!s || !s->feature || !f || f->bytes != sizeof(*f) || !f->list || !std::isfinite(f->jitterX) ||
        !std::isfinite(f->jitterY))
        return E_INVALIDARG;
    auto matches = [](ID3D12Resource *t, UINT w, UINT h, DXGI_FORMAT fmt) {
        if (!t)
            return false;
        auto d = t->GetDesc();
        return d.Dimension == D3D12_RESOURCE_DIMENSION_TEXTURE2D && d.Width == w && d.Height == h && d.Format == fmt &&
               d.SampleDesc.Count == 1;
    };
    if (f->linearHDR == f->outputHDR || !matches(f->linearHDR, s->w, s->h, DXGI_FORMAT_R16G16B16A16_FLOAT) ||
        !matches(f->depth, s->w, s->h, DXGI_FORMAT_R32_FLOAT) ||
        !matches(f->backwardPixelMotion, s->w, s->h, DXGI_FORMAT_R16G16_FLOAT) ||
        !matches(f->outputHDR, s->W, s->H, DXGI_FORMAT_R16G16B16A16_FLOAT))
        return E_INVALIDARG;
    NVSDK_NGX_D3D12_DLSS_Eval_Params e{};
    e.Feature.pInColor = f->linearHDR;
    e.Feature.pInOutput = f->outputHDR;
    e.pInDepth = f->depth;
    e.pInMotionVectors = f->backwardPixelMotion;
    e.InJitterOffsetX = f->jitterX;
    e.InJitterOffsetY = f->jitterY;
    e.InRenderSubrectDimensions = {s->w, s->h};
    e.InMVScaleX = e.InMVScaleY = 1.f;
    e.InReset = f->reset != 0;
    auto r = NGX_D3D12_EVALUATE_DLSS_EXT(f->list, s->feature, s->params, &e);
    return NVSDK_NGX_FAILED(r) ? uint32_t(r) : 0u;
}
