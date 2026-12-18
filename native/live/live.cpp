#include "device.h"
#include "evaluate.inl"
#include "neural.h"
#include "proof.inl"
#include "kernels.h"
#include "window.h"
#include "pads.h"
#include "temporal.h"
#include "latency.h"
#include <chrono>
#include <timeapi.h>
#include <thread>
#pragma comment(lib,"winmm.lib")
struct Timing { Timing(){timeBeginPeriod(1);} ~Timing(){timeEndPeriod(1);} };
XIANG_API void XiangReleaseSR(void*);
using namespace std::chrono;
constexpr auto Read=D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE,Write=D3D12_RESOURCE_STATE_UNORDERED_ACCESS;
struct Meta {
    int index{},mode{};
    bool reset{},nr{};
    float x{},y{},structure{},tone{},blend{};
};
#include "transport.h"
struct Display{
    Lab l;PlayerWindow win;
    Compute cs;
    Resource color,depth,motion,aa,view,nr,timer,header;
    std::unique_ptr<Texture> screen;
    ComPtr<ID3D12QueryHeap> stamps;
    UINT64 freq{};
    Params p{};
    Latency latency;
    Transport light;
    bool rrReady=false,rrFailed=false,rrActive=false,canTrace=false;
    unsigned traced=0,rebuilt=0;
    Pose poses[256]{},previous{};
    bool fgReady=false,fgError=false,playingLast=false;
    unsigned generated=0;
    Resource fgInput,fgRaw;
    std::unique_ptr<Texture> middle;
    void pose(std::istringstream& in){
        Pose c{};int play,fg,rr;
        if(!(in>>c.sequence>>play>>fg>>c.mode>>rr>>c.verticalFov))return;
        for(auto a:{c.projection,c.view,c.world})for(int i=0;i<16;i++)if(!(in>>a[i])||!std::isfinite(a[i]))return;
        for(auto& v:c.sun)if(!(in>>v))return;
        c.playing=play;c.fg=fg;c.rr=rr;poses[c.sequence%256]=c;
        latency.mark(c.sequence,sl::PCLMarker::eSimulationEnd);
        latency.mark(c.sequence,sl::PCLMarker::eRenderSubmitStart);
    }
    HANDLE producer{};
    bool neuralPossible=false,neuralReady=false,active=false,debug=false;
    int prev=-1,mode=-1,frame=0,resets=0,measure=0;
    std::string save;
    std::ofstream csv,shown,reports;
    bool fgCap=false,rrCap=false;
    void reportLatency(){
        if(!latency.ready||!reports.is_open()||!latency.frames||latency.frames%24!=0)return;
        sl::ReflexState state{};
        if(slReflexGetState(state)!=sl::Result::eOk||!state.latencyReportAvailable)return;
        for(auto& r:state.frameReport){
            if(r.frameID==0||!r.simStartTime)continue;
            reports<<frame<<","<<r.frameID<<","<<r.inputSampleTime<<","<<r.simStartTime<<","<<r.simEndTime
            <<","<<r.renderSubmitStartTime<<","<<r.renderSubmitEndTime<<","<<r.presentStartTime<<","<<r.presentEndTime
            <<","<<r.gpuRenderStartTime<<","<<r.gpuRenderEndTime<<","<<r.gpuActiveRenderTimeUs<<"\n";
        }
    }
    steady_clock::time_point start,then;
    double fps=0;
    Resource make(UINT w,UINT h,DXGI_FORMAT format=DXGI_FORMAT_R16G16B16A16_FLOAT) {
        return resource(l,D3D12_HEAP_TYPE_DEFAULT,w,h,format,Write,true);
    }
    void open(DWORD pid,UINT w,UINT h,const std::wstring& run) {
        if(!w||!h||w>3840||h>2160) throw std::runtime_error("invalid resolution");
        producer=OpenProcess(PROCESS_DUP_HANDLE,FALSE,pid);
        if(!producer)throw std::runtime_error("missing parent");
        latency.init();l.init();latency.device(l);
        auto supported=[&](const char* key){int value=0;return XiangCapability1(l.session,key,&value)==0&&value==1;};
        fgCap=supported("FrameGeneration.Available")&&!supported("FrameGeneration.NeedsUpdatedDriver");
        rrCap=supported("SuperSamplingDenoising.Available");
        D3D12_FEATURE_DATA_D3D12_OPTIONS5 dxr{};
        canTrace=SUCCEEDED(l.device->CheckFeatureSupport(D3D12_FEATURE_D3D12_OPTIONS5,&dxr,sizeof(dxr)))&&dxr.RaytracingTier>=D3D12_RAYTRACING_TIER_1_1;cs.init(l);p.W=w;p.H=h;
        win.open(l,w,h,run);
        aa=make(w,h);view=make(w,h);nr=make(w,h);
        screen=std::make_unique<Texture>(l,w,h,DXGI_FORMAT_R8G8B8A8_UNORM,4,true);
        D3D12_QUERY_HEAP_DESC q{D3D12_QUERY_HEAP_TYPE_TIMESTAMP,8,0};
        ok(l.device->CreateQueryHeap(&q,IID_PPV_ARGS(&stamps)));
        timer=resource(l,D3D12_HEAP_TYPE_READBACK,64,1,DXGI_FORMAT_UNKNOWN,D3D12_RESOURCE_STATE_COPY_DEST);
        header=resource(l,D3D12_HEAP_TYPE_READBACK,256,1,DXGI_FORMAT_UNKNOWN,D3D12_RESOURCE_STATE_COPY_DEST);
        ok(l.queue->GetTimestampFrequency(&freq));
        wchar_t exe[32768]{};GetModuleFileNameW(nullptr,exe,32768);
        neuralPossible=fs::exists(fs::path(exe).parent_path()/L"nvngx_dlssnr.dll");
        debug=run!=L"play";
        if(debug){reports.open("latency.csv");reports<<"sampleFrame,id,input,simStart,simEnd,submitStart,submitEnd,presentStart,presentEnd,gpuStart,gpuEnd,activeUs\n";
        csv.open("timing.csv");csv<<"frame,id,mode,neural,reset,intervalMs,srMs,nrMs,passesMs,processMiB,structure,tone,blend,rayMs,fgMs,rays,rr,generated,reflex,reflexId\n";}
        if(debug&&win.show){
            shown.open("display.csv");shown<<"frame,repeat,lastSubmit,presented,refresh,syncRefresh,syncQpc,qpcHz,statsResult,submitResult\n";
        }
        start=then=steady_clock::now();reply("ready");
    }
    ~Display(){XiangRRClose();XiangFGClose();latency.close();if(neuralReady)XiangNRClose();if(producer)CloseHandle(producer);}
    // Only 5 metadata pixels reach the CPU. No scene color, depth, motion or UI readback during play.
    bool meta(Resource& src, Meta& m){
        D3D12_TEXTURE_COPY_LOCATION host{},image{};
        host.pResource=header.Get();host.Type=D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
        host.PlacedFootprint.Footprint={DXGI_FORMAT_R16G16B16A16_FLOAT,5,1,1,256};
        image.pResource=src.Get();image.Type=D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
        D3D12_BOX b{p.W,0,0,p.W+5,1,1};
        transition(l,src.Get(),D3D12_RESOURCE_STATE_COMMON,D3D12_RESOURCE_STATE_COPY_SOURCE);
        l.cmd->CopyTextureRegion(&host,0,0,0,&image,&b);
        transition(l,src.Get(),D3D12_RESOURCE_STATE_COPY_SOURCE,D3D12_RESOURCE_STATE_COMMON);
        l.flush();
        void* bytes;ok(header->Map(0,nullptr,&bytes));float z[20];
        for(int i=0;i<20;i++)z[i]=DirectX::PackedVector::XMConvertHalfToFloat(static_cast<uint16_t*>(bytes)[i]);
        D3D12_RANGE empty{};header->Unmap(0,&empty);
        if(z[0]<.01f||z[1]<.001f||z[2]<.05f)return false;
        p.gamma=(z[1]/z[0]<.36f)?1.f:0.f;
        p.gain=(p.gamma?.21223f:.5f)/z[0];
        auto get=[&](int i){auto v=z[i]*p.gain;return p.gamma?(v<.0031308f?12.92f*v:1.055f*powf(v,1.f/2.4f)-.055f):v;};
        if(!frame)reply("header ",z[0]," ",z[1]," ",z[2]," gain=",p.gain," gamma=",p.gamma," check=",get(2));
        if(std::abs(get(2)-.75f)>.025f)return false;
        m.index=std::clamp(int(std::round(get(4)*255)),0,255);m.x=get(5)-.5f;m.y=get(6)-.5f;m.reset=get(8)>.5f;
        m.mode=int(std::round(2*get(9)));m.nr=get(10)>.5f;
        m.structure=std::clamp(get(12),0.f,1.f);m.tone=std::clamp(get(13),0.f,1.f);m.blend=std::clamp(get(14),0.f,1.f);
        p.nearZ=std::clamp(get(16)*4,.01f,5.f);p.farZ=std::clamp(get(17)*4000,10.f,4000.f);
        p.exposure=std::clamp(get(18)*4,.1f,4.f);
        return m.mode>=0&&m.mode<=2&&m.index>=0&&m.index<=255;
    }
    void configure(const Meta& m){
        if(mode!=m.mode){
            l.flush();if(fgReady){XiangFGClose();fgReady=false;}XiangReleaseSR(l.session);
            mode=m.mode;
            p.w=mode==1?(p.W*2+1)/3:p.W;p.h=mode==1?(p.H*2+1)/3:p.H;
            color=make(p.w,p.h);depth=make(p.w,p.h,DXGI_FORMAT_R32_FLOAT);motion=make(p.w,p.h,DXGI_FORMAT_R16G16_FLOAT);
            if(mode){ngx("DLSS Create",XiangCreate1(l.session,l.cmd.Get(),p.w,p.h,p.W,p.H));l.flush();}
            reply("source ",p.w,"x",p.h," to ",p.W,"x",p.H," mode=",mode);
        }
        if(m.nr&&neuralPossible&&!neuralReady){
            auto status=XiangNRCreate(l.cmd.Get(),p.W,p.H);l.flush();
            neuralReady=!status&&GetModuleHandleW(L"nvngx_dlssnr.dll");
            if(!neuralReady){XiangNRClose();neuralPossible=false;}
            reply("NR create=",status," loaded=",neuralReady);
        }
        active=m.nr&&neuralPossible&&neuralReady;
        p.blend=active?m.blend:0;
    }
    void submit(UINT64 handle){
        HANDLE h{};
        if(!DuplicateHandle(producer,reinterpret_cast<HANDLE>(handle),GetCurrentProcess(),&h,0,FALSE,DUPLICATE_SAME_ACCESS))
            throw std::runtime_error("shared handle expired");
        Resource src;
        auto hr=l.device->OpenSharedHandle(h,IID_PPV_ARGS(&src));CloseHandle(h);ok(hr);
        auto d=src->GetDesc();
        if(d.Width!=2*p.W||d.Height!=2*p.H||d.Format!=DXGI_FORMAT_R16G16B16A16_FLOAT)throw std::runtime_error("surface mismatch");
        Meta m;
        if(!meta(src,m)){reply("done");return;}
        const bool same=prev==m.index&&frame;
        const bool reset=m.reset||mode!=m.mode||prev<0||(m.nr&&neuralPossible)!=active||((prev+1)%256!=m.index&&!same);
        auto mark=[&](UINT k){l.cmd->EndQuery(stamps.Get(),D3D12_QUERY_TYPE_TIMESTAMP,k);};
        if(!same) configure(m);
        auto &camera=poses[m.index];
        bool request=fgCap&&camera.playing&&camera.fg&&camera.verticalFov>0&&!fgError&&!same&&latency.enabled;
        FrameGuides guides{camera,previous,m.x,m.y,p.nearZ,p.farZ,p.w,p.h,p.W,p.H,reset};
        if(request&&!fgReady){
            fgInput=make(p.W,p.H,DXGI_FORMAT_R8G8B8A8_UNORM);
            fgRaw=make(p.W,p.H,DXGI_FORMAT_R8G8B8A8_UNORM);
            middle=std::make_unique<Texture>(l,p.W,p.H,DXGI_FORMAT_R8G8B8A8_UNORM,4,true);
            auto result=XiangFGOpen(l.cmd.Get(),&guides);l.flush();fgReady=result==0;
            fgError=!fgReady;reply("FG create=",result," loaded=",GetModuleHandleW(L"nvngx_dlssg.dll")!=nullptr);
        }
        bool useRays=canTrace&&mode==1&&camera.mode>0&&camera.verticalFov>0;
        if(useRays&&!light.ready)light.init(l,p.w,p.h);
        if(rrCap&&useRays&&camera.rr&&!rrFailed&&!rrReady){
            auto r=XiangRROpen(l.cmd.Get(),&guides);l.flush();
            rrReady=r==0;rrFailed=!rrReady;
            reply("RR create=",r," loaded=",GetModuleHandleW(L"nvngx_dlssd.dll")!=nullptr);
        }
        bool showMid=false;
        mark(0);transition(l,src.Get(),D3D12_RESOURCE_STATE_COMMON,Read);
        if(!same) {
            resets+=reset;prev=m.index;
            cs.draw(l,0,p,src.Get(),nullptr,nullptr,color.Get(),depth.Get(),motion.Get());
            for(auto t:{color.Get(),depth.Get(),motion.Get()})transition(l,t,Write,Read);
            mark(1);
            auto input=color.Get();
            if(useRays){light.draw(l,guides,p,src.Get(),input);input=light.out[0].Get();++traced;}
            mark(6);
            const bool rrWasActive=rrActive;
            rrActive=useRays&&camera.rr&&rrReady&&!rrFailed;
            if(rrActive){
                ID3D12Resource* guidesIn[5];for(int i=0;i<5;++i)guidesIn[i]=light.out[i].Get();
                auto r=XiangRRRun(l.cmd.Get(),&guides,guidesIn,depth.Get(),motion.Get(),aa.Get());
                if(r){reply("RR evaluate failed ",r);rrActive=false;rrFailed=true;}
                else ++rebuilt;
            }
            if(mode){
                if(!rrActive){
                    XiangFrame1 in{sizeof(XiangFrame1),l.cmd.Get(),input,depth.Get(),motion.Get(),aa.Get(),m.x,m.y,UINT(reset||rrWasActive)};
                    ngx("DLSS",XiangEvaluate1(l.session,&in));
                }
                transition(l,aa.Get(),Write,Read);
            }
            if(useRays)light.reset(l);
            mark(2);
            cs.draw(l,1,p,src.Get(),mode?aa.Get():color.Get(),nullptr,view.Get());
            transition(l,view.Get(),Write,Read);
            mark(3);
            if(active){
                auto status=XiangNREval(l.cmd.Get(),view.Get(),depth.Get(),motion.Get(),nr.Get(),reset,m.structure,m.tone,0u);
                if(status){neuralPossible=active=false;p.blend=0;reply("NR evaluation failed ",status);}
                if(active)transition(l,nr.Get(),Write,Read);
            }
            mark(4);
            if(request&&fgReady){
                guides.reset |= !playingLast;
                auto plain=p;plain.hideHUD=1;
                cs.draw(l,3,plain,src.Get(),view.Get(),active?nr.Get():view.Get(),fgInput.Get());
                transition(l,fgInput.Get(),Write,Read);
                auto r=XiangFGRun(l.cmd.Get(),&guides,fgInput.Get(),depth.Get(),motion.Get(),fgRaw.Get());
                if(r){fgError=true;reply("FG evaluate failed ",r);}
                else if(!guides.reset){
                    transition(l,fgRaw.Get(),Write,Read);
                    auto hud=p;hud.blend=0;
                    cs.draw(l,4,hud,src.Get(),fgRaw.Get(),fgRaw.Get(),middle->data.Get());
                    transition(l,fgRaw.Get(),Read,Write);
                    showMid=true;
                }
                transition(l,fgInput.Get(),Read,Write);
            }
            mark(7);
            previous=camera;playingLast=request&&fgReady;
            for(auto t:{color.Get(),depth.Get(),motion.Get()})transition(l,t,Read,Write);
            if(mode)transition(l,aa.Get(),Read,Write);
        } else {
            for(UINT i=1;i<5;i++)mark(i);
            mark(6);mark(7);
            transition(l,view.Get(),Write,Read);
            if(active)transition(l,nr.Get(),Write,Read);
        }
        cs.draw(l,2,p,src.Get(),view.Get(),active?nr.Get():view.Get(),screen->data.Get());
        transition(l,view.Get(),Read,Write);if(active)transition(l,nr.Get(),Read,Write);
        transition(l,src.Get(),Read,D3D12_RESOURCE_STATE_COMMON);
        mark(5);l.cmd->ResolveQueryData(stamps.Get(),D3D12_QUERY_TYPE_TIMESTAMP,0,8,timer.Get(),0);
        if(!same)latency.mark(camera.sequence,sl::PCLMarker::eRenderSubmitEnd);
        if(!same)latency.mark(camera.sequence,sl::PCLMarker::ePresentStart);
        if(showMid){win.present(l,middle->data.Get(),1);++generated;}
        win.present(l,screen->data.Get(),showMid?1:0);
        if(!same)latency.mark(camera.sequence,sl::PCLMarker::ePresentEnd);
        if(!same)reportLatency();
        if(shown.is_open()){
            DXGI_FRAME_STATISTICS stats{};UINT submitted=0;
            auto sampled=win.chain->GetFrameStatistics(&stats);
            auto lastResult=win.chain->GetLastPresentCount(&submitted);
            LARGE_INTEGER hz{};QueryPerformanceFrequency(&hz);
            shown<<(frame+!same)<<","<<same<<","<<submitted<<","<<stats.PresentCount<<","<<stats.PresentRefreshCount
                 <<","<<stats.SyncRefreshCount<<","<<stats.SyncQPCTime.QuadPart<<","<<hz.QuadPart<<","<<sampled<<","<<lastResult<<"\n";
        }
        if(!save.empty()&&debug){
            if(showMid){middle->save(l,save+"-mid.rgba");l.flush();}
            screen->save(l,save+".rgba");l.flush();
            if(active&&(save=="driving"||save=="walk"||save=="avatar")){
                transition(l,src.Get(),D3D12_RESOURCE_STATE_COMMON,Read);
                transition(l,view.Get(),Write,Read);
                auto plain=p;plain.blend=0;
                cs.draw(l,2,plain,src.Get(),view.Get(),view.Get(),screen->data.Get());
                transition(l,view.Get(),Read,Write);
                transition(l,src.Get(),Read,D3D12_RESOURCE_STATE_COMMON);
                screen->save(l,save+"-base.rgba");l.flush();
            }
            reply("saved ",save);save.clear();
        }
        if(same){reply("done");return;}
        ++frame; ++measure;
        auto now=steady_clock::now();
        const auto elapsed=duration<double>(now-start).count(),interval=duration<double,std::milli>(now-then).count();
        then=now;if(elapsed>=1){fps=measure/elapsed;start=now;measure=0;}
        void* map;ok(timer->Map(0,nullptr,&map));auto t=static_cast<UINT64*>(map);
        const double rayMs=useRays?(t[6]-t[1])*1000./freq:0, fgMs=showMid?(t[7]-t[4])*1000./freq:0;
        const double sr=(t[2]-t[6])*1000./freq, neural=(t[4]-t[3])*1000./freq, passes=(t[5]-t[0])*1000./freq;
        D3D12_RANGE empty{};timer->Unmap(0,&empty);
        if(debug){
            DXGI_QUERY_VIDEO_MEMORY_INFO v{};l.gpu->QueryVideoMemoryInfo(0,DXGI_MEMORY_SEGMENT_GROUP_LOCAL,&v);
            csv<<frame<<","<<m.index<<","<<mode<<","<<active<<","<<reset<<","<<interval<<","<<sr<<","<<neural<<","<<passes<<","<<v.CurrentUsage/1048576.<<","<<m.structure<<","<<m.tone<<","<<m.blend<<","<<rayMs<<","<<fgMs<<","<<(useRays?camera.mode:0)<<","<<rrActive<<","<<showMid<<","<<latency.enabled<<","<<latency.ids[camera.sequence%256]<<"\n";
            if(frame%25==0)csv.flush();
        }
        reply("done ",frame," ",mode," ",mode?sr:0," ",active?neural:0," ",resets," ",fps," ",neuralPossible," ",active," ",latency.ready," ",latency.enabled," ",latency.sleeps," ",latency.frames," ",latency.errors," ",generated," ",fgError," ",showMid," ",canTrace," ",useRays?camera.mode:0," ",traced," ",rrActive," ",rrFailed," ",rebuilt," ",rayMs," ",fgMs," ",fgCap," ",rrCap);
    }
};
int wmain(int n,wchar_t** args) try{
    if(n==5&&std::wstring(args[1])==L"--proof"){Lab l;l.init();test(l,args[2],std::stof(args[3]),std::stof(args[4]));return 0;}
    if(n!=5)return 2;
    Timing timing; Display display;
    display.open(std::stoul(args[1]),std::stoul(args[2]),std::stoul(args[3]),args[4]);
    HANDLE pipe=GetStdHandle(STD_INPUT_HANDLE);
    std::string pending; Pads pads;
    // Never wait for a swap-chain fence before sampling a short button press.
    // jthread stops and joins before the window or the pipe state is destroyed.
    std::mutex padMutex;
    const HWND padWindow=display.win.hwnd;
    const bool scripted=display.debug;
    std::jthread input([&](std::stop_token stop){
        while(!stop.stop_requested()){
            {
                const std::lock_guard<std::mutex> lock(padMutex);
                pads.poll(padWindow,scripted);
            }
            Sleep(5);
        }
    });
    while(true){
        MSG msg;
        while(PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)){
            if(display.latency.pingMessage&&msg.message==display.latency.pingMessage)display.latency.ping=true;
            TranslateMessage(&msg); DispatchMessageW(&msg);
        }
        display.win.sendLook();
        DWORD waiting{};
        if(!PeekNamedPipe(pipe,nullptr,0,nullptr,&waiting,nullptr))break;
        if(!waiting){MsgWaitForMultipleObjects(0,nullptr,FALSE,1,QS_ALLINPUT);continue;}
        char buf[4096];DWORD bytes;
        if(!ReadFile(pipe,buf,std::min<DWORD>(sizeof(buf),waiting),&bytes,nullptr)||!bytes)break;
        pending.append(buf,bytes);
        while(true){
            auto end=pending.find('\n');if(end==std::string::npos)break;
            std::istringstream line(pending.substr(0,end));pending.erase(0,end+1);
            std::string kind;line>>kind;
            if(kind=="frame"){UINT64 value;if(line>>value)display.submit(value);}
            else if(kind=="pose")display.pose(line);
            else if(kind=="begin"){unsigned id,on;if(line>>id>>on){display.latency.begin(id,on!=0);reply("awake ",id);}}
            else if(kind=="rumble"){
                const std::lock_guard<std::mutex> lock(padMutex);
                pads.rumble(line,scripted);
            }
            else if(kind=="testpad"&&display.debug){
                const std::lock_guard<std::mutex> lock(padMutex);
                pads.script(line);
                pads.poll(padWindow,scripted);
            }
            else if(kind=="testkey"&&display.debug){
                unsigned key=0,down=0;
                if(line>>key>>down && key<=255) SendMessageW(display.win.hwnd,down?WM_KEYDOWN:WM_KEYUP,key,0);
            }
            else if(kind=="capture"||kind=="release")display.win.lock(kind=="capture");
            else if(kind=="testlook"&&display.debug){line>>display.win.dx>>display.win.dy;}
            else if(kind=="testblur"&&display.debug)SendMessageW(display.win.hwnd,WM_KILLFOCUS,0,0);
            else if(kind=="activate"){
                ShowWindow(display.win.hwnd,SW_RESTORE);SetForegroundWindow(display.win.hwnd);
            }
            else if(kind=="fullscreen")display.win.fullscreen();
            else if(kind=="snap"&&display.debug){std::string name;line>>name;if(name.size()<48&&name.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789_-")==std::string::npos)display.save=name;}
        }
        if(pending.size()>4096)break;
    }
    return 0;
}catch(const std::exception&e){std::cerr<<e.what()<<std::endl;return 1;}
