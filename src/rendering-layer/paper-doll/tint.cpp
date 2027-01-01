#include "rendering-layer/paper-doll/tint.h"

#include <cmath>
#include <cstdio>
#include <stdexcept>

namespace nv::paperdoll {

bool Tint::isValid(std::string_view text) {
  return text.size() == 7 && text[0] == '#' && text.find_first_not_of("0123456789abcdefABCDEF", 1) == std::string_view::npos;
}

Tint Tint::parse(std::string_view text) {
  if (!isValid(text)) throw std::runtime_error("This is not a colour: " + std::string(text));
  const unsigned long all = std::stoul(std::string(text.substr(1)), nullptr, 16);
  return {static_cast<std::uint8_t>(all >> 16), static_cast<std::uint8_t>(all >> 8), static_cast<std::uint8_t>(all)};
}

std::string Tint::text() const {
  char out[8];
  std::snprintf(out, sizeof out, "#%02x%02x%02x", r, g, b);
  return out;
}

Tint Tint::lighter(double share) const {
  const auto part = [share](std::uint8_t v) { return static_cast<std::uint8_t>(std::floor(v + (255 - v) * share + 0.5)); };
  return {part(r), part(g), part(b)};
}

}  // namespace nv::paperdoll
