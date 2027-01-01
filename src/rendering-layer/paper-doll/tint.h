// The colour that a picture gets when it is shown.
#pragma once
#include <cstdint>
#include <string>
#include <string_view>

namespace nv::paperdoll {

struct Tint {
  std::uint8_t r = 255, g = 255, b = 255;

  static bool isValid(std::string_view text);  // "#rrggbb"
  static Tint parse(std::string_view text);    // Throws when the text is not valid.
  std::string text() const;
  // On its way to white. share is from 0 to 1.
  Tint lighter(double share) const;

  friend bool operator==(const Tint&, const Tint&) = default;
};

}  // namespace nv::paperdoll
