// Native transport only. Validation, public solver calls, and JSON serialization
// are shared with the unchanged Stage 4B adapter (compiled as a separate source).
#include <exception>
#include <iostream>
#include <new>
#include <string>
#include <vector>

#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#else
#include <sys/resource.h>
#endif

extern "C" const char* solve_graph(const int* values, int length);

namespace {
constexpr std::size_t kMemoryBytes = 256 * 1024 * 1024;
constexpr std::size_t kOutputBytes = 8 * 1024 * 1024;

bool LimitMemory() {
#ifdef _WIN32
    // A job imposes a hard committed-memory limit, including growing traces.
    // Keep its handle open until process exit so the limit remains active.
    HANDLE job = CreateJobObjectW(nullptr, nullptr);
    if (job == nullptr) return false;
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION limits = {};
    limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_PROCESS_MEMORY;
    limits.ProcessMemoryLimit = kMemoryBytes;
    return SetInformationJobObject(job, JobObjectExtendedLimitInformation,
                                  &limits, sizeof(limits)) &&
           AssignProcessToJobObject(job, GetCurrentProcess());
#else
    const rlimit limits = {kMemoryBytes, kMemoryBytes};
    return setrlimit(RLIMIT_AS, &limits) == 0;
#endif
}
}

int main() {
    if (!LimitMemory()) {
        std::cerr << "Could not establish the native memory limit.\n";
        return 1;
    }
    try {
        // Match the adapter's existing integer wire format. Read exactly one
        // request, bounded before allocating, and reject trailing tokens.
        int n;
        if (!(std::cin >> n) || n < 1 || n > 32) {
            std::cerr << "Expected a vertex count from 1 to 32.\n";
            return 2;
        }
        std::vector<int> values(1 + n * n + n);
        values[0] = n;
        for (std::size_t i = 1; i < values.size(); ++i) {
            if (!(std::cin >> values[i])) {
                std::cerr << "Expected adjacency entries and initial colors.\n";
                return 2;
            }
        }
        std::cin >> std::ws;
        if (!std::cin.eof()) {
            std::cerr << "Unexpected trailing input.\n";
            return 2;
        }
        const std::string result = solve_graph(values.data(), static_cast<int>(values.size()));
        if (result.size() > kOutputBytes) {
            std::cerr << "Result exceeds the 8 MiB response limit.\n";
            return 3;
        }
        std::cout << result << '\n';
        return result.find("\"error\"") == std::string::npos ? 0 : 2;
    } catch (const std::bad_alloc&) {
        std::cerr << "Computation exceeds the 256 MiB memory limit.\n";
        return 3;
    } catch (const std::exception&) {
        std::cerr << "Native computation failed.\n";
        return 1;
    }
}
