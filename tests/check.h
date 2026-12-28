// Small test helper, so the tests need no external framework.
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <functional>
#include <sstream>
#include <string>
#include <vector>

namespace test {

inline int failures = 0;
inline int checks = 0;

inline void report(bool ok, const char* expression, const char* file, int line,
                   const std::string& detail = "") {
  checks++;
  if (ok) return;
  if (++failures <= 20)
    std::printf("FAILED %s:%d  %s  %s\n", file, line, expression, detail.c_str());
}

// A function, so that each argument is evaluated only once.
inline void reportNear(double a, double b, double eps, const char* expression, const char* file,
                       int line) {
  report(std::abs(a - b) <= eps, expression, file, line,
         std::to_string(a) + " vs " + std::to_string(b));
}

// Runs every line of a reference file recorded from the HTML demos.
inline void eachGoldenRow(const std::string& name, const std::function<void(std::istringstream&)>& f) {
  std::ifstream in(std::string(NV_GOLDEN_DIR) + "/" + name);
  if (!in) {
    std::printf("FAILED cannot open %s\n", name.c_str());
    failures++;
    return;
  }
  std::string line;
  while (std::getline(in, line)) {
    std::istringstream row(line);
    f(row);
  }
}

template <class T = double>
T read(std::istringstream& in) {
  T v{};
  if (!(in >> v)) {
    std::printf("FAILED reference row is too short\n");
    failures++;
  }
  return v;
}

inline int finish() {
  std::printf("%d checks, %d failures\n", checks, failures);
  return failures ? EXIT_FAILURE : EXIT_SUCCESS;
}

}  // namespace test

#define CHECK(x) test::report((x), #x, __FILE__, __LINE__)
#define CHECK_NEAR(a, b, eps) \
  test::reportNear((a), (b), (eps), #a " ~ " #b, __FILE__, __LINE__)
#define CHECK_THROWS(x)                                   \
  do {                                                    \
    bool threw = false;                                   \
    try {                                                 \
      x;                                                  \
    } catch (...) {                                       \
      threw = true;                                       \
    }                                                     \
    test::report(threw, #x " throws", __FILE__, __LINE__); \
  } while (0)
