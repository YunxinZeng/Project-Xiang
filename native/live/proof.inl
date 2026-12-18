void test(Lab& lab, const fs::path& dir,float structure,float tone) {
  UINT w=1280,h=720,W=1920,H=1080;
  auto r=XiangNRCreate(lab.cmd.Get(),W,H); lab.flush();
  std::cout<<"NR.Create=0x"<<std::hex<<r<<std::dec<<" module="<<(GetModuleHandleW(L"nvngx_dlssnr.dll")!=nullptr)<<std::endl;
  ngx("NR create",r);
  Texture c(lab,W,H,DXGI_FORMAT_R16G16B16A16_FLOAT,8), d(lab,w,h,DXGI_FORMAT_R32_FLOAT,4), m(lab,w,h,DXGI_FORMAT_R16G16_FLOAT,4),out(lab,W,H,DXGI_FORMAT_R16G16B16A16_FLOAT,8,true);
  for(int i=0;i<3;i++){
    auto file=dir/std::to_string(i);
    auto load=[&](Texture& tex, std::string ext){
        auto p=file;p+=ext;
        std::vector<char> bytes(tex.h*tex.stride);
        if(!std::ifstream(p,std::ios::binary).read(bytes.data(),bytes.size())) throw std::runtime_error("missing NR proof input");
        tex.upload(lab,bytes.data());
    };
    load(c,".rgb");load(d,".depth");load(m,".mv");
    auto result=XiangNREval(lab.cmd.Get(),c.data.Get(),d.data.Get(),m.data.Get(),out.data.Get(),i==0,structure,tone,0u);
    std::cout<<"NR.Eval["<<i<<"]=0x"<<std::hex<<result<<std::dec<<std::endl;
    ngx("NR evaluate",result);
    for(auto tex : {&c,&d,&m})transition(lab,tex->data.Get(),D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE,D3D12_RESOURCE_STATE_COPY_DEST);
    file+=L".result";out.save(lab,file);
  }
  lab.flush();XiangNRClose();
}
