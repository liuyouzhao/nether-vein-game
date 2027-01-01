#include "rendering-layer/paper-doll/hidden-parts.h"

#include <algorithm>
#include <stdexcept>

namespace nv::paperdoll {
namespace {

HiddenHair readHair(const std::string& text) {
  if (text == "all") return HiddenHair::All;
  if (text == "front") return HiddenHair::Front;
  if (text == "back") return HiddenHair::Back;
  if (text == "top") return HiddenHair::Top;
  if (text == "nothing") return HiddenHair::Nothing;
  throw std::runtime_error("Unknown part of the hair: " + text);
}

bool contains(const auto& list, std::string_view id) { return std::find(list.begin(), list.end(), id) != list.end(); }

}  // namespace

HidingRules::HidingRules(const Json& data) {
  for (const Json& rule : data.at("rules").array()) {
    const Json* only = rule.find("only");
    rules_.push_back({rule.at("worn").texts(),
                      only ? only->texts() : std::vector<std::string>{},
                      {readHair(rule.textOr("hair", "nothing")), rule.truthOr("beard", false), rule.truthOr("mask", false),
                       rule.truthOr("horns", false)}});
  }
}

HiddenParts HidingRules::of(const std::vector<std::string_view>& worn, std::string_view hairstyle) const {
  HiddenParts all;
  for (const Rule& rule : rules_) {
    if (!rule.hairstyles.empty() && !contains(rule.hairstyles, hairstyle)) continue;
    if (std::none_of(rule.worn.begin(), rule.worn.end(), [&](const std::string& id) { return contains(worn, id); })) continue;
    all.hair = std::min(all.hair, rule.hides.hair);
    all.beard |= rule.hides.beard;
    all.mask |= rule.hides.mask;
    all.horns |= rule.hides.horns;
  }
  return all;
}

}  // namespace nv::paperdoll
