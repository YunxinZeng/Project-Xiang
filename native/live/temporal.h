#pragma once
#include "xiang_backend.h"
struct Pose {
    // Three column-major column vectors correspond to DirectX row-major row vectors.
    float projection[16],view[16],world[16],verticalFov,sun[3];
    int mode=0;
    unsigned sequence=0;
    bool playing=false,fg=false,rr=false;
};
struct FrameGuides {
    Pose pose,previous;
    float jx,jy,nearZ,farZ;
    unsigned width,height,W,H;
    bool reset;
};
XIANG_API unsigned XiangFGOpen(ID3D12GraphicsCommandList*,const FrameGuides*);
XIANG_API unsigned XiangFGRun(ID3D12GraphicsCommandList*,const FrameGuides*,ID3D12Resource*,ID3D12Resource*,ID3D12Resource*,ID3D12Resource*);
XIANG_API void XiangFGClose();
XIANG_API void XiangRRClose();
XIANG_API unsigned XiangRROpen(ID3D12GraphicsCommandList*,const FrameGuides*);
XIANG_API unsigned XiangRRRun(ID3D12GraphicsCommandList*,FrameGuides*,ID3D12Resource**,ID3D12Resource*,ID3D12Resource*,ID3D12Resource*);
