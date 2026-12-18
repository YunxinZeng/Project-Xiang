// FP16 linear world color, TSL NDC velocity and view-space distance. UI is deliberately absent.
using Resource = ComPtr<ID3D12Resource>;
static Resource resource(Lab &l, D3D12_HEAP_TYPE heap, UINT64 w, UINT h, DXGI_FORMAT fmt, D3D12_RESOURCE_STATES state,
                         bool uav = false)
{
    D3D12_HEAP_PROPERTIES hp{};
    hp.Type = heap;
    hp.CreationNodeMask = hp.VisibleNodeMask = 1;
    D3D12_RESOURCE_DESC d{};
    d.Width = w;
    d.Height = h;
    d.MipLevels = d.DepthOrArraySize = 1;
    d.Format = fmt;
    d.SampleDesc.Count = 1;
    d.Dimension = fmt == DXGI_FORMAT_UNKNOWN ? D3D12_RESOURCE_DIMENSION_BUFFER : D3D12_RESOURCE_DIMENSION_TEXTURE2D;
    if (fmt == DXGI_FORMAT_UNKNOWN)
        d.Layout = D3D12_TEXTURE_LAYOUT_ROW_MAJOR;
    if (uav)
        d.Flags = D3D12_RESOURCE_FLAG_ALLOW_UNORDERED_ACCESS;
    Resource result;
    ok(l.device->CreateCommittedResource(&hp, D3D12_HEAP_FLAG_NONE, &d, state, nullptr, IID_PPV_ARGS(&result)));
    return result;
}
static void transition(Lab &l, ID3D12Resource *tex, D3D12_RESOURCE_STATES before, D3D12_RESOURCE_STATES after)
{
    D3D12_RESOURCE_BARRIER b{};
    b.Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
    b.Transition = {tex, D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES, before, after};
    l.cmd->ResourceBarrier(1, &b);
}
struct Texture
{
    Resource data, buffer;
    D3D12_TEXTURE_COPY_LOCATION host{}, image{};
    UINT h;
    size_t stride;
    UINT64 bytes{};
    Texture(Lab &l, UINT w, UINT height, DXGI_FORMAT fmt, size_t bpp, bool out = false)
        : h(height), stride(size_t(w) * bpp)
    {
        data = resource(l, D3D12_HEAP_TYPE_DEFAULT, w, h, fmt,
                        out ? D3D12_RESOURCE_STATE_UNORDERED_ACCESS : D3D12_RESOURCE_STATE_COPY_DEST, out);
        auto d = data->GetDesc();
        l.device->GetCopyableFootprints(&d, 0, 1, 0, &host.PlacedFootprint, nullptr, nullptr, &bytes);
        buffer = resource(l, out ? D3D12_HEAP_TYPE_READBACK : D3D12_HEAP_TYPE_UPLOAD, bytes, 1, DXGI_FORMAT_UNKNOWN,
                          out ? D3D12_RESOURCE_STATE_COPY_DEST : D3D12_RESOURCE_STATE_GENERIC_READ);
        host.pResource = buffer.Get();
        host.Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
        image.pResource = data.Get();
        image.Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
    }
    void upload(Lab &l, const void *src)
    {
        void *mapping = nullptr;
        D3D12_RANGE empty{};
        ok(buffer->Map(0, &empty, &mapping));
        for (UINT y = 0; y < h; y++)
            memcpy(static_cast<char *>(mapping) + y * size_t(host.PlacedFootprint.Footprint.RowPitch),
                   static_cast<const char *>(src) + y * stride, stride);
        buffer->Unmap(0, nullptr);
        l.cmd->CopyTextureRegion(&image, 0, 0, 0, &host, nullptr);
        transition(l, data.Get(), D3D12_RESOURCE_STATE_COPY_DEST, D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
    }
    void save(Lab &l, const fs::path &path)
    {
        transition(l, data.Get(), D3D12_RESOURCE_STATE_UNORDERED_ACCESS, D3D12_RESOURCE_STATE_COPY_SOURCE);
        l.cmd->CopyTextureRegion(&host, 0, 0, 0, &image, nullptr);
        transition(l, data.Get(), D3D12_RESOURCE_STATE_COPY_SOURCE, D3D12_RESOURCE_STATE_UNORDERED_ACCESS);
        l.flush();
        void *mapped = nullptr;
        ok(buffer->Map(0, nullptr, &mapped));
        std::ofstream file(path, std::ios::binary);
        for (UINT y = 0; y < h; y++)
            file.write(static_cast<const char *>(mapped) + y * size_t(host.PlacedFootprint.Footprint.RowPitch), stride);
        D3D12_RANGE none{};
        buffer->Unmap(0, &none);
        if (!file)
            throw std::runtime_error("readback write");
    }
};
#include "present.inl"
static void evaluate(Lab &l, const fs::path &dir, const std::string &mode)
{
    std::ifstream seq(dir / "sequence.txt");
    UINT w, h, W, H, count;
    if (!(seq >> w >> h >> W >> H >> count) || !w || !h || W < w || H < h || W > 8192 || H > 4320 || !count ||
        count > 256)
        throw std::runtime_error("bad sequence");
    const bool dlaa = w == W && h == H;
    ngx("Create DLSS", XiangCreate1(l.session, l.cmd.Get(), w, h, W, H));
    l.flush();
    std::cout << (dlaa ? "DLAA" : "DLSS SR") << " " << w << "x" << h << " -> " << W << "x" << H << "\n";
    PresentSurface swap;
    if (mode == "--probe-swap" || mode == "--preview")
        swap.open(l, W, H, mode == "--preview");
    Texture color(l, w, h, DXGI_FORMAT_R16G16B16A16_FLOAT, 8), depth(l, w, h, DXGI_FORMAT_R32_FLOAT, 4),
        motion(l, w, h, DXGI_FORMAT_R16G16_FLOAT, 4), target(l, W, H, DXGI_FORMAT_R16G16B16A16_FLOAT, 8, true);
    D3D12_QUERY_HEAP_DESC desc{D3D12_QUERY_HEAP_TYPE_TIMESTAMP, 2, 0};
    ComPtr<ID3D12QueryHeap> stamps;
    ok(l.device->CreateQueryHeap(&desc, IID_PPV_ARGS(&stamps)));
    UINT64 freq = 0;
    ok(l.queue->GetTimestampFrequency(&freq));
    auto timer = resource(l, D3D12_HEAP_TYPE_READBACK, 16, 1, DXGI_FORMAT_UNKNOWN, D3D12_RESOURCE_STATE_COPY_DEST);
    size_t n = size_t(w) * h;
    std::vector<uint16_t> src(n * 4), guide(n * 4), mv(n * 2);
    std::vector<float> z(n);
    using DirectX::PackedVector::XMConvertFloatToHalf;
    using DirectX::PackedVector::XMConvertHalfToFloat;
    std::ofstream report(dir / "evaluation.csv");
    report << "index,reset,evalGpuMs,localProcessMiB,invalidMotionPixels\n";
    for (UINT f = 0; f < count; f++)
    {
        float nearZ, farZ, jx, jy;
        int reset;
        if (!(seq >> nearZ >> farZ >> jx >> jy >> reset) || !(farZ > nearZ && nearZ > 0))
            throw std::runtime_error("invalid camera");
        const auto name = std::to_string(f);
        auto read = [&](const char *ext, std::vector<uint16_t> &dst) {
            auto path = dir / (name + ext);
            if (fs::file_size(path) != n * 8 ||
                !std::ifstream(path, std::ios::binary).read(reinterpret_cast<char *>(dst.data()), n * 8))
                throw std::runtime_error("short packet");
        };
        read(".hdr", src);
        read(".motion", guide);
        size_t invalid = 0;
        for (size_t i = 0; i < n; i++)
        {
            float d = XMConvertHalfToFloat(guide[i * 4 + 2]);
            z[i] = std::isfinite(d) && d > 0 ? std::clamp((farZ / (farZ - nearZ)) * (1.f - nearZ / d), 0.f, 1.f) : 1.f;
            float x = XMConvertHalfToFloat(guide[i * 4]), y = XMConvertHalfToFloat(guide[i * 4 + 1]);
            if (!std::isfinite(x) || !std::isfinite(y) || fabs(x) > 2.f || fabs(y) > 2.f)
            {
                x = y = 0;
                invalid++;
            }
            mv[2 * i] = XMConvertFloatToHalf(-.5f * w * x);
            mv[2 * i + 1] = XMConvertFloatToHalf(.5f * h * y);
        }
        color.upload(l, src.data());
        depth.upload(l, z.data());
        motion.upload(l, mv.data());
        XiangFrame1 eval{sizeof(XiangFrame1),
                         l.cmd.Get(),
                         color.data.Get(),
                         depth.data.Get(),
                         motion.data.Get(),
                         target.data.Get(),
                         jx,
                         jy,
                         uint32_t(reset || !f)};
        l.cmd->EndQuery(stamps.Get(), D3D12_QUERY_TYPE_TIMESTAMP, 0);
        ngx("Evaluate DLSS", XiangEvaluate1(l.session, &eval));
        l.cmd->EndQuery(stamps.Get(), D3D12_QUERY_TYPE_TIMESTAMP, 1);
        l.cmd->ResolveQueryData(stamps.Get(), D3D12_QUERY_TYPE_TIMESTAMP, 0, 2, timer.Get(), 0);
        for (auto tex : {&color, &depth, &motion})
            transition(l, tex->data.Get(), D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE,
                       D3D12_RESOURCE_STATE_COPY_DEST);
        l.flush();
        void *mapped = nullptr;
        ok(timer->Map(0, nullptr, &mapped));
        auto t = static_cast<UINT64 *>(mapped);
        double ms = 1000. * (t[1] - t[0]) / double(freq);
        D3D12_RANGE empty{};
        timer->Unmap(0, &empty);
        DXGI_QUERY_VIDEO_MEMORY_INFO v{};
        ok(l.gpu->QueryVideoMemoryInfo(0, DXGI_MEMORY_SEGMENT_GROUP_LOCAL, &v));
        report << f << "," << eval.reset << "," << ms << "," << v.CurrentUsage / 1048576.0 << "," << invalid << "\n";
        std::cout << f << " evalGPU=" << ms << " ms " << invalid << " motion outliers\n";
        swap.present(l, target.data.Get());
        if (!swap.interactive)
            target.save(l, dir / (name + ".dlss"));
    }
}
