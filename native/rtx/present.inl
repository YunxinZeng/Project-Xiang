// The probe never steals focus. --preview is an explicit, user-started scRGB preview.
struct PresentSurface
{
    HWND window{};
    ComPtr<IDXGISwapChain3> chain;
    UINT shown{}, occluded{};
    bool interactive{};
    void open(Lab &l, UINT w, UINT h, bool display)
    {
        interactive = display;
        auto module = GetModuleHandleW(nullptr);
        WNDCLASSW wc{};
        wc.lpfnWndProc = DefWindowProcW;
        wc.hInstance = module;
        wc.lpszClassName = L"XiangRTX12";
        if (!RegisterClassW(&wc))
            throw std::runtime_error("Window registration");
        window = CreateWindowExW(WS_EX_NOACTIVATE, wc.lpszClassName, L"Project Xiang | D3D12 / NGX - captured sequence",
                                 WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 1376, 624, nullptr, nullptr, module,
                                 nullptr);
        if (!window)
            throw std::runtime_error("CreateWindowEx");
        DXGI_SWAP_CHAIN_DESC1 d{};
        d.Width = w;
        d.Height = h;
        d.Format = DXGI_FORMAT_R16G16B16A16_FLOAT;
        d.SampleDesc.Count = 1;
        d.BufferCount = 3;
        d.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
        d.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
        d.Scaling = DXGI_SCALING_STRETCH;
        ComPtr<IDXGIFactory4> factory;
        ok(CreateDXGIFactory2(0, IID_PPV_ARGS(&factory)));
        ComPtr<IDXGISwapChain1> initial;
        ok(factory->CreateSwapChainForHwnd(l.queue.Get(), window, &d, nullptr, nullptr, &initial));
        ok(initial.As(&chain));
        ok(chain->SetColorSpace1(DXGI_COLOR_SPACE_RGB_FULL_G10_NONE_P709));
        if (display)
            ShowWindow(window, SW_SHOWNOACTIVATE);
    }
    void present(Lab &l, ID3D12Resource *img)
    {
        if (!chain)
            return;
        ComPtr<ID3D12Resource> back;
        ok(chain->GetBuffer(chain->GetCurrentBackBufferIndex(), IID_PPV_ARGS(&back)));
        transition(l, img, D3D12_RESOURCE_STATE_UNORDERED_ACCESS, D3D12_RESOURCE_STATE_COPY_SOURCE);
        transition(l, back.Get(), D3D12_RESOURCE_STATE_PRESENT, D3D12_RESOURCE_STATE_COPY_DEST);
        l.cmd->CopyResource(back.Get(), img);
        transition(l, back.Get(), D3D12_RESOURCE_STATE_COPY_DEST, D3D12_RESOURCE_STATE_PRESENT);
        transition(l, img, D3D12_RESOURCE_STATE_COPY_SOURCE, D3D12_RESOURCE_STATE_UNORDERED_ACCESS);
        l.flush();
        auto hr = chain->Present(interactive ? 1 : 0, 0);
        ok(hr);
        if (hr == DXGI_STATUS_OCCLUDED)
            occluded++;
        else
            shown++;
        MSG msg{};
        while (PeekMessageW(&msg, nullptr, 0, 0, PM_REMOVE))
        {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
    ~PresentSurface()
    {
        if (chain)
            std::cout << "Swapchain flip-discard: submitted=" << shown << " occluded=" << occluded
                      << " visible=" << interactive << "\n";
        chain.Reset();
        if (window)
            DestroyWindow(window);
    }
};
