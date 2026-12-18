#pragma once
#include <d3d12.h>
#include <stdint.h>
#ifdef XIANG_EXPORT
#define XIANG_API extern "C" __declspec(dllexport)
#else
#define XIANG_API extern "C" __declspec(dllimport)
#endif
// ABI 1. Caller owns device, textures, list, barriers, queue, fence and temporal state.
// Begin and end exactly one session per device. Flush before closing or changing resolution.
struct XiangFrame1
{
    uint32_t bytes;
    ID3D12GraphicsCommandList *list;
    ID3D12Resource *linearHDR, *depth, *backwardPixelMotion, *outputHDR;
    float jitterX, jitterY;
    uint32_t reset;
};
XIANG_API uint32_t XiangVersion();
XIANG_API uint32_t XiangStart1(ID3D12Device *, const wchar_t *libraryDir, const wchar_t *cacheDir, void **session);
XIANG_API uint32_t XiangCapability1(void *, const char *key, int *value);
XIANG_API uint32_t XiangCreate1(void *, ID3D12GraphicsCommandList *, uint32_t w, uint32_t h, uint32_t W, uint32_t H);
XIANG_API uint32_t XiangEvaluate1(void *, const XiangFrame1 *);
XIANG_API void XiangClose1(void *);
