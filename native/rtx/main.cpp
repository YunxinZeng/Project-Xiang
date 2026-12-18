#include "device.h"
#include "evaluate.inl"
int wmain(int argc, wchar_t **argv)
try
{
    Lab lab;
    lab.init();
    if (argc >= 2)
        evaluate(lab, argv[1], argc > 2 ? std::filesystem::path(argv[2]).string() : "");
    return 0;
}
catch (const std::exception &e)
{
    std::cerr << e.what() << "\n";
    return 1;
}
