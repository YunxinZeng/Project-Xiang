#pragma once
#include <sl.h>
#include <sl_reflex.h>
#include <sl_pcl.h>
struct Latency {
    bool started=false,ready=false,enabled=false;
    sl::FrameToken* tokens[256]{};
    unsigned ids[256]{},pingMessage=0;
    bool ping=false;
    unsigned sleeps=0,frames=0,errors=0;
    void init(){
        wchar_t exe[32768]{};GetModuleFileNameW(nullptr,exe,32768);
        auto folder=std::filesystem::path(exe).parent_path();
        const wchar_t *dir=folder.c_str();
        const sl::Feature plugins[]={sl::kFeaturePCL,sl::kFeatureReflex};
        sl::Preferences p{};
        p.flags=sl::PreferenceFlags::eUseManualHooking | sl::PreferenceFlags::eDisableCLStateTracking;
        p.showConsole=false;p.pathsToPlugins=&dir;p.numPathsToPlugins=1;
        p.featuresToLoad=plugins;p.numFeaturesToLoad=2;
        p.projectId="7ff21099-4486-475c-92d0-40f00451a208";p.engineVersion="0.6.6";p.renderAPI=sl::RenderAPI::eD3D12;
        started=slInit(p,sl::kSDKVersion)==sl::Result::eOk;
    }
    void device(Lab& l){
        if(!started||slSetD3DDevice(l.device.Get())!=sl::Result::eOk)return;
        auto id=l.device->GetAdapterLuid();
        sl::AdapterInfo a{};a.deviceLUID=(uint8_t*)&id;a.deviceLUIDSizeInBytes=sizeof(id);
        if(slIsFeatureSupported(sl::kFeatureReflex,a)!=sl::Result::eOk||
           slIsFeatureSupported(sl::kFeaturePCL,a)!=sl::Result::eOk)return;
        sl::PCLOptions opts{};opts.idThread=GetCurrentThreadId();
        sl::ReflexState r{};
        ready=slPCLSetOptions(opts)==sl::Result::eOk&&slReflexGetState(r)==sl::Result::eOk&&r.lowLatencyAvailable;
        if(ready)pingMessage=r.statsWindowMessage;
        reply("Reflex available=",ready," reports=",r.latencyReportAvailable);
    }
    void set(bool on){
        if(!ready||enabled==on)return;
        sl::ReflexOptions opts{};opts.mode=on?sl::ReflexMode::eLowLatency:sl::ReflexMode::eOff;
        auto r=slReflexSetOptions(opts);
        enabled=on&&r==sl::Result::eOk;
        if(r!=sl::Result::eOk)ready=false;
        reply("Reflex mode=",enabled," result=",unsigned(r));
    }
    void mark(unsigned n,sl::PCLMarker m){
        auto token=tokens[n%256];
        if(!ready||!token)return;
        if(slPCLSetMarker(m,*token)!=sl::Result::eOk)++errors;
        else if(m==sl::PCLMarker::ePresentEnd)++frames;
    }
    void begin(unsigned n,bool lowLatency){
        set(lowLatency);
        auto& token=tokens[n%256];token=nullptr;
        if(!ready)return;
        if(slGetNewFrameToken(token)!=sl::Result::eOk||!token||slReflexSleep(*token)!=sl::Result::eOk){
            ++errors;set(false);ready=false;token=nullptr;return;
        }
        ids[n%256]=static_cast<unsigned>(*token);
        ++sleeps;mark(n,sl::PCLMarker::eSimulationStart);
        mark(n,sl::PCLMarker::eControllerInputSample);
        if(ping){mark(n,sl::PCLMarker::ePCLatencyPing);ping=false;}
    }
    void close(){
        if(!started)return;
        reply("Reflex sleeps=",sleeps," presents=",frames," errors=",errors);
        set(false);slShutdown();started=false;
    }
};
