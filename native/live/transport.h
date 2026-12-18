#pragma once
struct Transport {
    static constexpr auto accel=D3D12_RESOURCE_STATE_RAYTRACING_ACCELERATION_STRUCTURE;
    static constexpr auto asBuild=D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BUILD_FLAG_PREFER_FAST_BUILD;
    struct AS {Resource scratch,result;};
    AS fixed,local,world;
    Resource vertices,moving,instances,out[5];
    ComPtr<ID3D12Device5> dev;
    ComPtr<ID3D12GraphicsCommandList4> cmd;
    ComPtr<ID3D12DescriptorHeap> heap;
    ComPtr<ID3D12RootSignature> root;
    ComPtr<ID3D12PipelineState> mesh,shade;
    UINT stride=0,cols=0,rows=0,width=0,height=0;
    static constexpr UINT cell=8;
    bool ready=false;
    static std::vector<char> file(const wchar_t* name){
        wchar_t path[32768]{};GetModuleFileNameW(nullptr,path,32768);
        std::ifstream f(fs::path(path).parent_path()/name,std::ios::binary|std::ios::ate);
        auto n=f.tellg();if(n<=0||n>128*1024*1024)throw std::runtime_error("Invalid DXR asset");
        std::vector<char> data((size_t)n);f.seekg(0);f.read(data.data(),n);
        if(!f)throw std::runtime_error("DXR read");
        return data;
    }
    void barrier(ID3D12Resource *p){
        D3D12_RESOURCE_BARRIER b{};b.Type=D3D12_RESOURCE_BARRIER_TYPE_UAV;b.UAV.pResource=p;cmd->ResourceBarrier(1,&b);
    }
    Resource upload(Lab& l,const void* data,size_t bytes){
        auto buf=resource(l,D3D12_HEAP_TYPE_UPLOAD,bytes,1,DXGI_FORMAT_UNKNOWN,D3D12_RESOURCE_STATE_GENERIC_READ);
        void* p{};D3D12_RANGE empty{};ok(buf->Map(0,&empty,&p));memcpy(p,data,bytes);buf->Unmap(0,nullptr);
        return buf;
    }
    void build(Lab& l,AS& a, ID3D12Resource* src, UINT count, bool top=false){
        D3D12_RAYTRACING_GEOMETRY_DESC geo{};
        D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_DESC desc{};
        auto& in=desc.Inputs;
        in.DescsLayout=D3D12_ELEMENTS_LAYOUT_ARRAY;in.Flags=asBuild;
        if(top){
            in.Type=D3D12_RAYTRACING_ACCELERATION_STRUCTURE_TYPE_TOP_LEVEL;
            in.NumDescs=count;in.InstanceDescs=src->GetGPUVirtualAddress();
        }else{
            in.Type=D3D12_RAYTRACING_ACCELERATION_STRUCTURE_TYPE_BOTTOM_LEVEL;
            in.NumDescs=1;in.pGeometryDescs=&geo;
            geo.Type=D3D12_RAYTRACING_GEOMETRY_TYPE_TRIANGLES;
            geo.Flags=D3D12_RAYTRACING_GEOMETRY_FLAG_OPAQUE;
            auto& tr=geo.Triangles;tr.VertexFormat=DXGI_FORMAT_R32G32B32_FLOAT;
            tr.VertexCount=count;tr.VertexBuffer={src->GetGPUVirtualAddress(),16};
        }
        if(!a.result){
            D3D12_RAYTRACING_ACCELERATION_STRUCTURE_PREBUILD_INFO info{};
            dev->GetRaytracingAccelerationStructurePrebuildInfo(&in,&info);
            if(!info.ResultDataMaxSizeInBytes)throw std::runtime_error("DXR AS size");
            a.result=resource(l,D3D12_HEAP_TYPE_DEFAULT,info.ResultDataMaxSizeInBytes,1,DXGI_FORMAT_UNKNOWN,accel,true);
            a.scratch=resource(l,D3D12_HEAP_TYPE_DEFAULT,info.ScratchDataSizeInBytes,1,DXGI_FORMAT_UNKNOWN,Write,true);
        }
        desc.DestAccelerationStructureData=a.result->GetGPUVirtualAddress();
        desc.ScratchAccelerationStructureData=a.scratch->GetGPUVirtualAddress();
        cmd->BuildRaytracingAccelerationStructure(&desc,0,nullptr);barrier(a.result.Get());
    }
    void init(Lab& l,UINT w,UINT h){
        ok(l.device.As(&dev));ok(l.cmd.As(&cmd));width=w;height=h;
        D3D12_DESCRIPTOR_RANGE table[2]={{D3D12_DESCRIPTOR_RANGE_TYPE_SRV,2,0,0,0},{D3D12_DESCRIPTOR_RANGE_TYPE_UAV,5,0,0,2}};
        D3D12_ROOT_PARAMETER slots[5]{};
        slots[0].ParameterType=D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;slots[0].DescriptorTable={2,table};
        slots[1].ParameterType=D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;slots[1].Constants={0,0,32};
        slots[2].ParameterType=slots[3].ParameterType=D3D12_ROOT_PARAMETER_TYPE_SRV;
        slots[2].Descriptor={2,0};slots[3].Descriptor={3,0};
        slots[4].ParameterType=D3D12_ROOT_PARAMETER_TYPE_UAV;slots[4].Descriptor={5,0};
        D3D12_ROOT_SIGNATURE_DESC desc{5,slots,0,nullptr,D3D12_ROOT_SIGNATURE_FLAG_NONE};
        ComPtr<ID3DBlob> blob,errors;
        ok(D3D12SerializeRootSignature(&desc,D3D_ROOT_SIGNATURE_VERSION_1,&blob,&errors));
        ok(dev->CreateRootSignature(0,blob->GetBufferPointer(),blob->GetBufferSize(),IID_PPV_ARGS(&root)));
        auto pso=[&](const wchar_t* name,auto& handle){
            auto bytes=file(name);D3D12_COMPUTE_PIPELINE_STATE_DESC d{};
            d.pRootSignature=root.Get();d.CS={bytes.data(),bytes.size()};
            ok(dev->CreateComputePipelineState(&d,IID_PPV_ARGS(&handle)));
        };
        pso(L"mesh.dxil",mesh);pso(L"shade.dxil",shade);
        D3D12_DESCRIPTOR_HEAP_DESC d{D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV,7,D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE,0};
        ok(dev->CreateDescriptorHeap(&d,IID_PPV_ARGS(&heap)));stride=dev->GetDescriptorHandleIncrementSize(d.Type);
        auto cpu=heap->GetCPUDescriptorHandleForHeapStart();cpu.ptr+=stride*2;
        for(int i=0;i<5;i++){
            out[i]=resource(l,D3D12_HEAP_TYPE_DEFAULT,w,h,i==4?DXGI_FORMAT_R32_FLOAT:DXGI_FORMAT_R16G16B16A16_FLOAT,Write,true);
            dev->CreateUnorderedAccessView(out[i].Get(),nullptr,nullptr,cpu);cpu.ptr+=stride;
        }
        cols=(w+cell-1)/cell;rows=(h+cell-1)/cell;
        moving=resource(l,D3D12_HEAP_TYPE_DEFAULT,cols*rows*6ull*16,1,DXGI_FORMAT_UNKNOWN,Write,true);
        auto data=file(L"city.tri");
        if(data.size()%48)throw std::runtime_error("Bad city triangles");
        auto source=upload(l,data.data(),data.size());
        vertices=resource(l,D3D12_HEAP_TYPE_DEFAULT,data.size(),1,DXGI_FORMAT_UNKNOWN,D3D12_RESOURCE_STATE_COPY_DEST);
        cmd->CopyBufferRegion(vertices.Get(),0,source.Get(),0,data.size());
        transition(l,vertices.Get(),D3D12_RESOURCE_STATE_COPY_DEST,Read);
        build(l,fixed,vertices.Get(),UINT(data.size()/16));
        l.flush();fixed.scratch.Reset();
        ready=true;reply("DXR BVH triangles=",data.size()/48," nearCapacity=",cols*rows*2," size=",w,"x",h);
    }
    void draw(Lab& l,const FrameGuides& g,const Params& p,ID3D12Resource* surface,ID3D12Resource* color){
        struct Data {float world[16],lens[4],sun[3],gain;UINT w,h,W,H,seed,mode,step,gamma;} data{};
        static_assert(sizeof(data)==128);
        memcpy(data.world,g.pose.world,64);memcpy(data.sun,g.pose.sun,12);
        data.lens[0]=1.f/g.pose.projection[0];data.lens[1]=1.f/g.pose.projection[5];
        data.lens[2]=g.jx;data.lens[3]=g.jy;data.gain=p.gain;
        data.w=p.w;data.h=p.h;data.W=p.W;data.H=p.H;data.seed=g.pose.sequence;
        data.mode=g.pose.mode;data.step=cell;data.gamma=p.gamma>0;
        auto c=heap->GetCPUDescriptorHandleForHeapStart();
        dev->CreateShaderResourceView(surface,nullptr,c);c.ptr+=stride;dev->CreateShaderResourceView(color,nullptr,c);
        auto bind=[&](){
            ID3D12DescriptorHeap* heaps[]={heap.Get()};cmd->SetDescriptorHeaps(1,heaps);
            cmd->SetComputeRootSignature(root.Get());cmd->SetComputeRootDescriptorTable(0,heap->GetGPUDescriptorHandleForHeapStart());
            cmd->SetComputeRoot32BitConstants(1,32,&data,0);
            cmd->SetComputeRootShaderResourceView(2,vertices->GetGPUVirtualAddress());
            cmd->SetComputeRootUnorderedAccessView(4,moving->GetGPUVirtualAddress());
        };
        bind();cmd->SetPipelineState(mesh.Get());cmd->Dispatch((cols+7)/8,(rows+7)/8,1);
        transition(l,moving.Get(),Write,Read);
        build(l,local,moving.Get(),cols*rows*6);
        if(!instances){
            D3D12_RAYTRACING_INSTANCE_DESC desc[2]{};
            for(int i=0;i<2;i++){
                auto& a=desc[i];a.Transform[0][0]=a.Transform[1][1]=a.Transform[2][2]=1;
                a.InstanceID=i;a.InstanceMask=255;
                a.AccelerationStructure=(i?local:fixed).result->GetGPUVirtualAddress();
            }
            instances=upload(l,desc,sizeof(desc));
        }
        build(l,world,instances.Get(),2,true);
        transition(l,moving.Get(),Read,Write);
        bind();cmd->SetComputeRootShaderResourceView(3,world.result->GetGPUVirtualAddress());
        cmd->SetPipelineState(shade.Get());cmd->Dispatch((width+7)/8,(height+7)/8,1);
        for(auto& a:out)transition(l,a.Get(),Write,Read);
    }
    void reset(Lab& l){for(auto& a:out)transition(l,a.Get(),Read,Write);}
};
