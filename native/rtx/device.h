#pragma once
// Project Xiang | Native Windows experiment. No DLL injection or application ID impersonation.
#include "xiang_backend.h"
#include <DirectXPackedVector.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <d3d12.h>
#include <dxgi1_6.h>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <vector>
#include <windows.h>
#include <wrl.h>
using Microsoft::WRL::ComPtr;
namespace fs = std::filesystem;
static void ok(HRESULT r)
{
    if (FAILED(r))
    {
        std::cerr << "HRESULT 0x" << std::hex << r << "\n";
        throw std::runtime_error("D3D12");
    }
}
static void ngx(const char *label, uint32_t v)
{
    if (v != 0)
    {
        std::cerr << label << " failed 0x" << std::hex << v << "\n";
        throw std::runtime_error(label);
    }
}
struct Lab
{
    ComPtr<IDXGIAdapter3> gpu;
    ComPtr<ID3D12Device> device;
    ComPtr<ID3D12CommandQueue> queue;
    ComPtr<ID3D12GraphicsCommandList> cmd;
    ComPtr<ID3D12CommandAllocator> alloc;
    ComPtr<ID3D12Fence> fence;
    HANDLE event = nullptr;
    UINT64 ticket = 0;
    void *session = nullptr;
    void init()
    {
        ComPtr<IDXGIFactory6> factory;
        ok(CreateDXGIFactory2(0, IID_PPV_ARGS(&factory)));
        for (UINT i = 0;; ++i)
        {
            ok(factory->EnumAdapterByGpuPreference(i, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE, IID_PPV_ARGS(&gpu)));
            DXGI_ADAPTER_DESC2 desc{};
            ok(gpu->GetDesc2(&desc));
            if (desc.VendorId != 0x10de)
                continue;
            ok(D3D12CreateDevice(gpu.Get(), D3D_FEATURE_LEVEL_12_0, IID_PPV_ARGS(&device)));
            std::cout << "adapter=" << fs::path(desc.Description).string() << "\n";
            break;
        }
        D3D12_FEATURE_DATA_D3D12_OPTIONS5 dxr{};
        ok(device->CheckFeatureSupport(D3D12_FEATURE_D3D12_OPTIONS5, &dxr, sizeof(dxr)));
        std::cout << "dxrTierEnum=" << dxr.RaytracingTier << "\n";
        D3D12_COMMAND_QUEUE_DESC q{};
        ok(device->CreateCommandQueue(&q, IID_PPV_ARGS(&queue)));
        ok(device->CreateCommandAllocator(q.Type, IID_PPV_ARGS(&alloc)));
        ok(device->CreateCommandList(0, q.Type, alloc.Get(), nullptr, IID_PPV_ARGS(&cmd)));
        ok(device->CreateFence(0, D3D12_FENCE_FLAG_NONE, IID_PPV_ARGS(&fence)));
        event = CreateEventW(nullptr, FALSE, FALSE, nullptr);
        if (!event)
            throw std::runtime_error("Fence event");
        wchar_t exe[32768]{};
        GetModuleFileNameW(nullptr, exe, 32768);
        const auto path = fs::path(exe).parent_path();
        const wchar_t *lib = path.c_str();

        auto cache = path / "ngx-data";
        fs::create_directories(cache);
        if (XiangVersion() != 1)
            throw std::runtime_error("ABI");
        ngx("Initialize", XiangStart1(device.Get(), lib, cache.c_str(), &session));
        for (auto key :
             {"SuperSampling.Available", "SuperSampling.FeatureInitResult", "SuperSamplingDenoising.Available",
              "FrameGeneration.Available", "FrameGeneration.FeatureInitResult", "FrameGeneration.NeedsUpdatedDriver"})
        {
            int value = 0;
            auto status = XiangCapability1(session, key, &value);
            std::cout << key << "=" << (status == 0 ? std::to_string(value) : "unreported") << "\n";
        }
    }
    void flush()
    {
        ok(cmd->Close());
        ID3D12CommandList *lists[] = {cmd.Get()};
        queue->ExecuteCommandLists(1, lists);
        ok(queue->Signal(fence.Get(), ++ticket));
        ok(fence->SetEventOnCompletion(ticket, event));
        if (WaitForSingleObject(event, 30000) != WAIT_OBJECT_0)
            throw std::runtime_error("Fence wait");
        ok(device->GetDeviceRemovedReason());
        ok(alloc->Reset());
        ok(cmd->Reset(alloc.Get(), nullptr));
    }
    ~Lab()
    {
        XiangClose1(session);
        if (event)
            CloseHandle(event);
    }
};
