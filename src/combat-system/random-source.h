// The random numbers of the combat rules.
#pragma once
#include <functional>

namespace nv {

// Returns a value in [0, 1). Passed in so tests can be repeated exactly.
using RandomSource = std::function<double()>;

}  // namespace nv
