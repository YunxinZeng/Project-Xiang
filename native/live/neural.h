#pragma once
#include "xiang_backend.h"
XIANG_API uint32_t XiangNRCreate(ID3D12GraphicsCommandList*,unsigned,unsigned);
XIANG_API void XiangNRClose();
XIANG_API uint32_t XiangNREval(ID3D12GraphicsCommandList*,ID3D12Resource*,ID3D12Resource*,ID3D12Resource*,ID3D12Resource*,unsigned,float,float,unsigned);
