#pragma once
#include <windowsx.h>
#include <mutex>
static std::mutex messages;
template<class... T> void reply(T... words) {
    const std::lock_guard<std::mutex> lock(messages);(std::cout<<...<<words)<<std::endl;
}
struct PlayerWindow {
    HWND hwnd{};
    UINT W{},H{};
    RECT restore{};
    bool borderless=false,show=false;
    ComPtr<IDXGISwapChain3> chain;
    bool raw=false,locked=false,testing=false;
    LONG dx=0,dy=0;
    void clip(){
        RECT r{};
        if(!GetClientRect(hwnd,&r)||r.right<=0||r.bottom<=0)return;
        MapWindowPoints(hwnd,nullptr,reinterpret_cast<POINT*>(&r),2);
        ClipCursor(&r);
    }
    void lock(bool on){
        if(!testing)on=on&&raw&&GetForegroundWindow()==hwnd&&!IsIconic(hwnd);
        if(on==locked)return;
        locked=on;dx=dy=0;
        if(!testing){
            if(on){clip();SetCursor(nullptr);}
            else {ClipCursor(nullptr);SetCursor(LoadCursorW(nullptr,IDC_ARROW));}
        }
        reply("capture ",int(on));
    }
    void sendLook(){
        if(locked&&(dx||dy))reply("look ",dx," ",dy);
        dx=dy=0;
    }
    void fullscreen(){
        if(!borderless){
            GetWindowRect(hwnd,&restore);
            MONITORINFO mi{sizeof(mi)};
            GetMonitorInfoW(MonitorFromWindow(hwnd,MONITOR_DEFAULTTONEAREST),&mi);
            SetWindowLongPtrW(hwnd,GWL_STYLE,WS_POPUP|WS_VISIBLE);
            const auto &r=mi.rcMonitor;
            SetWindowPos(hwnd,HWND_TOP,r.left,r.top,r.right-r.left,r.bottom-r.top,SWP_FRAMECHANGED);
        }else{
            SetWindowLongPtrW(hwnd,GWL_STYLE,WS_OVERLAPPEDWINDOW|WS_VISIBLE);
            SetWindowPos(hwnd,nullptr,restore.left,restore.top,restore.right-restore.left,
                         restore.bottom-restore.top,SWP_FRAMECHANGED|SWP_NOZORDER);
        }
        borderless=!borderless;
    }
    static std::string key(WPARAM w) {
        if ((w>='A'&&w<='Z')||(w>='0'&&w<='9'))return std::string(1,char(w));
        if(w>=VK_F1&&w<=VK_F12)return "F"+std::to_string(w-VK_F1+1);
        switch(w){
        case VK_SHIFT:return "Shift";case VK_CONTROL:return "Control";case VK_MENU:return "Alt";
        case VK_ESCAPE:return "Escape";case VK_RETURN:return "Enter";case VK_BACK:return "Backspace";
        case VK_SPACE:return "Space";case VK_TAB:return "Tab";case VK_LEFT:return "Left";case VK_RIGHT:return "Right";
        case VK_UP:return "Up";case VK_DOWN:return "Down";case VK_DELETE:return "Delete";case VK_HOME:return "Home";
        case VK_END:return "End";case VK_PRIOR:return "PageUp";case VK_NEXT:return "PageDown";
        case VK_OEM_PLUS:return "+";case VK_OEM_MINUS:return "-";case VK_OEM_3:return "\x60";
        default:return "";}
    }
    static LRESULT CALLBACK callback(HWND h,UINT msg,WPARAM wp,LPARAM lp){
        auto self=reinterpret_cast<PlayerWindow*>(GetWindowLongPtrW(h,GWLP_USERDATA));
        if(!self)return DefWindowProcW(h,msg,wp,lp);
        switch(msg){
        case WM_INPUT:{
            if(self->locked&&!self->testing&&GET_RAWINPUT_CODE_WPARAM(wp)==RIM_INPUT){
                RAWINPUT in{};UINT size=sizeof(in);
                if(GetRawInputData(reinterpret_cast<HRAWINPUT>(lp),RID_INPUT,&in,&size,sizeof(RAWINPUTHEADER))==sizeof(in)
                    &&in.header.dwType==RIM_TYPEMOUSE&&!(in.data.mouse.usFlags&MOUSE_MOVE_ABSOLUTE)){
                    self->dx+=in.data.mouse.lLastX;self->dy+=in.data.mouse.lLastY;
                }
            }
            break;
        }
        case WM_SETCURSOR:if(self->locked){SetCursor(nullptr);return TRUE;}break;
        case WM_MOVE:case WM_SIZE:if(self->locked&&!self->testing)self->clip();break;
        case WM_CLOSE:self->lock(false);reply("stop");ShowWindow(h,SW_HIDE);return 0;
        case WM_KILLFOCUS:self->lock(false);reply("input {\"type\":\"blur\"}");break;
        case WM_KEYUP:case WM_KEYDOWN:case WM_SYSKEYDOWN:case WM_SYSKEYUP:{
            bool down=msg==WM_KEYDOWN||msg==WM_SYSKEYDOWN;
            if(wp==VK_F4&&GetKeyState(VK_MENU)<0)break;
            if(wp==VK_F11){if(down&&!(lp&(1<<30)))self->fullscreen();return 0;}
            auto k=key(wp);if(k.empty())break;
            std::string mods;
            for(auto [c,s] : { std::pair{VK_SHIFT,"shift"}, {VK_CONTROL,"control"},{VK_MENU,"alt"} }){
                if(GetKeyState(c)<0)mods+=(mods.empty()?"":std::string(","))+std::string("\"")+s+"\"";
            }
            reply("input {\"type\":\"",down?"keyDown":"keyUp","\",\"keyCode\":\"",k,"\",\"modifiers\":[",mods,"]}");
            return 0;
        }
        case WM_MOUSEMOVE:case WM_LBUTTONDOWN:case WM_LBUTTONUP:case WM_RBUTTONDOWN:case WM_RBUTTONUP:case WM_MOUSEWHEEL:{
            RECT r;GetClientRect(h,&r);if(!r.right||!r.bottom)return 0;
            POINT p{GET_X_LPARAM(lp),GET_Y_LPARAM(lp)};
            bool wheel=msg==WM_MOUSEWHEEL,move=msg==WM_MOUSEMOVE,press=msg==WM_LBUTTONDOWN||msg==WM_RBUTTONDOWN;
            if(self->locked&&move)return 0;
            if(self->locked)p={r.right/2,r.bottom/2};
            else if(wheel)ScreenToClient(h,&p);
            else if(!move){if(press)SetCapture(h);else ReleaseCapture();}
            auto button=(msg==WM_RBUTTONUP||msg==WM_RBUTTONDOWN||wp&MK_RBUTTON)?"right":"left";
            reply("input {\"type\":\"",wheel?"mouseWheel":move?"mouseMove":press?"mouseDown":"mouseUp",
            "\",\"button\":\"",button,"\",\"x\":",MulDiv(p.x,self->W,r.right),",\"y\":",MulDiv(p.y,self->H,r.bottom),
            ",\"deltaY\":",wheel?GET_WHEEL_DELTA_WPARAM(wp):0,",\"clickCount\":1,\"modifiers\":",move&&(wp&MK_LBUTTON)?"[\"leftButtonDown\"]":"[]","}");
            return 0;
        }}
        return DefWindowProcW(h,msg,wp,lp);
    }
    void open(Lab& l,UINT w, UINT h,const std::wstring& mode){
        W=w;H=h;show=mode!=L"hidden";
        SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        auto instance=GetModuleHandleW(nullptr);
        WNDCLASSW wc{};wc.lpfnWndProc=callback;wc.hInstance=instance;wc.lpszClassName=L"XiangLiveWindow";
        wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
        if(!RegisterClassW(&wc))throw std::runtime_error("window class");
        RECT work{}; SystemParametersInfoW(SPI_GETWORKAREA,0,&work,0);
        auto k=std::min({1.,double(work.right-work.left-40)/W,double(work.bottom-work.top-90)/H});
        RECT b{0,0,LONG(W*k),LONG(H*k)};
        AdjustWindowRect(&b,WS_OVERLAPPEDWINDOW,FALSE);
        hwnd=CreateWindowW(wc.lpszClassName,L"数字长沙   /   PROJECT XIANG     •     RTX     |     F11 全屏",WS_OVERLAPPEDWINDOW,
            work.left+(work.right-work.left-b.right+b.left)/2,work.top+(work.bottom-work.top-b.bottom+b.top)/2,
            b.right-b.left,b.bottom-b.top,nullptr,nullptr,instance,nullptr);
        if(!hwnd)throw std::runtime_error("window");
        SetWindowLongPtrW(hwnd,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(this));
        testing=mode!=L"play";
        if(!testing){
            RAWINPUTDEVICE dev{1,2,0,hwnd};
            raw=RegisterRawInputDevices(&dev,1,sizeof(dev))!=FALSE;
        }
        ComPtr<IDXGIFactory4> factory;ok(CreateDXGIFactory2(0,IID_PPV_ARGS(&factory)));
        DXGI_SWAP_CHAIN_DESC1 d{};d.Width=W;d.Height=H;d.SampleDesc.Count=1;
        d.Format=DXGI_FORMAT_R8G8B8A8_UNORM; d.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;
        d.BufferCount=3;d.SwapEffect=DXGI_SWAP_EFFECT_FLIP_DISCARD;
        ComPtr<IDXGISwapChain1> swap;
        ok(factory->CreateSwapChainForHwnd(l.queue.Get(),hwnd,&d,nullptr,nullptr,&swap));
        ok(swap.As(&chain));factory->MakeWindowAssociation(hwnd,DXGI_MWA_NO_ALT_ENTER);
        if(show){ShowWindow(hwnd,SW_SHOWNOACTIVATE); ShowWindow(hwnd,mode==L"check"?SW_SHOWNOACTIVATE:SW_SHOW);if(!IsWindowVisible(hwnd)) throw std::runtime_error("Unable to show window");}
    }
    void present(Lab& l,ID3D12Resource* resolved, UINT interval=0){
        Resource back;ok(chain->GetBuffer(chain->GetCurrentBackBufferIndex(),IID_PPV_ARGS(&back)));
        transition(l,resolved,D3D12_RESOURCE_STATE_UNORDERED_ACCESS,D3D12_RESOURCE_STATE_COPY_SOURCE);
        transition(l,back.Get(),D3D12_RESOURCE_STATE_PRESENT,D3D12_RESOURCE_STATE_COPY_DEST);
        l.cmd->CopyResource(back.Get(),resolved);
        transition(l,back.Get(),D3D12_RESOURCE_STATE_COPY_DEST,D3D12_RESOURCE_STATE_PRESENT);
        transition(l,resolved,D3D12_RESOURCE_STATE_COPY_SOURCE,D3D12_RESOURCE_STATE_UNORDERED_ACCESS);
        l.flush();ok(chain->Present(interval,0));
    }
    ~PlayerWindow(){lock(false);chain.Reset();if(hwnd)DestroyWindow(hwnd);}
};
