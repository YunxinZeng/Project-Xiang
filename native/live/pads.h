#pragma once
#include <Xinput.h>
#pragma comment(lib,"xinput.lib")
// XInput is queried in the process that owns the foreground HWND. Only send changes.
// Inactive slots are checked at a much lower frequency to avoid device enumeration stalls.
struct Pads {
    ULONGLONG until[4]{};
    void silence(unsigned i){
        if(!until[i])return;
        until[i]=0;
        XINPUT_VIBRATION off{};
        if(!overrideTest)XInputSetState(i,&off);
        else reply("haptic ",i," 0 0 0");
    }
    ~Pads(){for(unsigned i=0;i<4;++i)silence(i);}
    void rumble(std::istringstream& line,bool test){
        unsigned i,low,high,ms;
        if(!(line>>i>>low>>high>>ms)||i>=4||low>65535||high>65535||ms>400)return;
        if(!ms||(!low&&!high)){silence(i);return;}
        if(!connected[i]||!foreground||(test&&!overrideTest))return;
        XINPUT_VIBRATION v{WORD(low),WORD(high)};
        if(overrideTest)reply("haptic ",i," ",low," ",high," ",ms);
        else if(XInputSetState(i,&v)!=ERROR_SUCCESS)return;
        until[i]=GetTickCount64()+ms;
    }
    bool connected[4]{},foreground=false,initial=true,overrideTest=false;
    DWORD packet[4]{};
    ULONGLONG nextScan[4]{},lastPoll=0;
    XINPUT_STATE scripted{};
    bool inserted=false,focused=true;
    void poll(HWND hwnd,bool test) {
        auto t=GetTickCount64();
        bool focus=test?focused:(GetForegroundWindow()==hwnd&&!IsIconic(hwnd));
        if(!initial&&focus==foreground&&t-lastPoll<5)return;
        lastPoll=t;
        bool dirty=initial||focus!=foreground;
        bool refocus=dirty;
        foreground=focus;
        for(unsigned i=0;i<4;++i){
            if(!focus||t>=until[i])silence(i);
            if(!connected[i]&&!refocus&&t<nextScan[i]&&!overrideTest) continue;
            XINPUT_STATE s{};
            bool found=false;
            if(overrideTest){
                found=inserted&&i==0;
                if(found)s=scripted;
            } else if(focus||initial)found=XInputGetState(i,&s)==ERROR_SUCCESS;
            if(found!=connected[i]||refocus||packet[i]!=s.dwPacketNumber){
                if(found!=connected[i])reply("device ",overrideTest?"script":"XInput"," slot=",i," connected=",found);
                connected[i]=found;packet[i]=s.dwPacketNumber;dirty=true;
                states[i]=s.Gamepad;
            }
            if(!found){silence(i);nextScan[i]=t+650+i*45;}
        }
        initial=false;
        if(!dirty)return;
        std::ostringstream p;p<<"pads "<<int(focus)<<" [";
        bool comma=false;
        for(int i=0;i<4;++i)if(connected[i]&&focus){
            auto& g=states[i];if(comma)p<<',';comma=true;
            p<<'['<<i<<','<<g.wButtons<<','<<int(g.bLeftTrigger)<<','<<int(g.bRightTrigger)
             <<','<<g.sThumbLX<<','<<g.sThumbLY<<','<<g.sThumbRX<<','<<g.sThumbRY<<']';
        }
        p<<']';reply(p.str());
    }
    XINPUT_GAMEPAD states[4]{};
    void script(std::istringstream& in) {
        int plugged,focus,buttons,lt,rt,lx,ly,rx,ry;
        if(!(in>>plugged>>focus>>buttons>>lt>>rt>>lx>>ly>>rx>>ry))return;
        overrideTest=true;inserted=plugged!=0;focused=focus!=0;
        ++scripted.dwPacketNumber;
        scripted.Gamepad={WORD(buttons),BYTE(lt),BYTE(rt),SHORT(lx),SHORT(ly),SHORT(rx),SHORT(ry)};
        initial=true;
    }
};
