// What headgear and masks hide of the hair, the beard and the mask. The rules
// are data: see data/paper-doll/hidden-parts.json
#pragma once
#include <string>
#include <string_view>
#include <vector>

#include "rendering-layer/paper-doll/json.h"

namespace nv::paperdoll {

// From what hides the most to what hides nothing. When several rules are about
// the same hair, the one that hides more counts.
enum class HiddenHair {
  All,
  Front,  // Only the hair behind the head stays.
  Back,   // Only the hair on the head and beside the face stays.
  Top,    // Only the lower part of tied hair stays.
  Nothing
};

struct HiddenParts {
  HiddenHair hair = HiddenHair::Nothing;
  bool beard = false;
  bool mask = false;
  bool horns = false;  // Those of a mask.
};

class HidingRules {
 public:
  explicit HidingRules(const Json& data);

  // worn is everything that the figure wears.
  HiddenParts of(const std::vector<std::string_view>& worn, std::string_view hairstyle) const;

 private:
  struct Rule {
    std::vector<std::string> worn;        // The rule counts with any of these.
    std::vector<std::string> hairstyles;  // Only for these. Empty: for all of them.
    HiddenParts hides;
  };
  std::vector<Rule> rules_;
};

}  // namespace nv::paperdoll
