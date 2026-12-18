// Standalone capability probe. Never loaded into Chrome or the system graphics stack.
#include <cstdint>
#include <d3d12.h>
#include <dxgi1_6.h>
#include <filesystem>
#include <iostream>
#include <sl.h>
#include <sl_dlss_g.h>
#include <sl_helpers.h>
#include <sl_reflex.h>
#include <windows.h>
#include <wrl.h>
using Microsoft::WRL::ComPtr;
int main()
{
    wchar_t exe[32768]{};
    GetModuleFileNameW(nullptr, exe, 32768);
    auto folder = std::filesystem::path(exe).parent_path();
    const wchar_t *dir = folder.c_str();
    const sl::Feature plugins[] = {sl::kFeatureDLSS, sl::kFeatureDLSS_G, sl::kFeatureDLSS_RR,
                                   sl::kFeaturePCL,  sl::kFeatureReflex, sl::kFeatureDLSS_NR};
    sl::Preferences p{};
    p.flags = sl::PreferenceFlags::eUseManualHooking | sl::PreferenceFlags::eDisableCLStateTracking;
    p.showConsole = false;
    p.pathsToPlugins = &dir;
    p.numPathsToPlugins = 1;
    p.featuresToLoad = plugins;
    p.numFeaturesToLoad = UINT(std::size(plugins));
    p.projectId = "7ff21099-4486-475c-92d0-40f00451a208";
    p.engineVersion = "0.6.6";
    p.renderAPI = sl::RenderAPI::eD3D12;
    auto r = slInit(p, sl::kSDKVersion);
    std::cout << "slInit " << sl::getResultAsStr(r) << "\n";
    if (r != sl::Result::eOk)
        return 1;
    struct Shutdown
    {
        ~Shutdown()
        {
            slShutdown();
        }
    };
    ComPtr<IDXGIFactory6> fac;
    ComPtr<IDXGIAdapter1> adapter;
    ComPtr<ID3D12Device> dev;
    Shutdown release;
    if (FAILED(CreateDXGIFactory2(0, IID_PPV_ARGS(&fac))))
        return 2;
    DXGI_ADAPTER_DESC1 desc{};
    for (UINT i = 0;; ++i)
    {
        if (FAILED(fac->EnumAdapterByGpuPreference(i, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE, IID_PPV_ARGS(&adapter))))
            return 3;
        adapter->GetDesc1(&desc);
        if (desc.VendorId == 0x10de)
            break;
    }
    sl::AdapterInfo a{};
    a.deviceLUID = reinterpret_cast<uint8_t *>(&desc.AdapterLuid);
    a.deviceLUIDSizeInBytes = sizeof(LUID);
    if (FAILED(D3D12CreateDevice(adapter.Get(), D3D_FEATURE_LEVEL_12_0, IID_PPV_ARGS(&dev))))
        return 4;
    r = slSetD3DDevice(dev.Get());
    std::cout << "slSetD3DDevice " << sl::getResultAsStr(r) << "\n";
    if (r != sl::Result::eOk)
        return 5;
    for (auto f : plugins)
    {
        auto result = slIsFeatureSupported(f, a);
        std::cout << sl::getFeatureAsStr(f) << " " << sl::getResultAsStr(result) << "\n";
    }
    sl::ReflexState state{};
    r = slReflexGetState(state);
    std::cout << "Reflex GetState " << sl::getResultAsStr(r) << " latencyAvailable=" << state.lowLatencyAvailable
              << " reportAvailable=" << state.latencyReportAvailable << "\n";
    sl::DLSSGState fg{};
    sl::DLSSGOptions options{};
    sl::ViewportHandle viewport(0);
    r = slDLSSGGetState(viewport, fg, &options);
    std::cout << "FG GetState " << sl::getResultAsStr(r) << " maxGenerated=" << fg.numFramesToGenerateMax
              << " dynamicMFG="
              << (fg.bIsDynamicMFGSupported == sl::Boolean::eTrue
                      ? "yes"
                      : (fg.bIsDynamicMFGSupported == sl::Boolean::eFalse ? "no" : "unknown"))
              << "\n";
    return 0;
}
