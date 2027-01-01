#include "rendering-layer/paper-doll/sheet-index.h"

#include <algorithm>
#include <fstream>
#include <iterator>
#include <stdexcept>

namespace nv::paperdoll {
namespace {

// Reads the binary file index.bin. Its parts are described in demos/tools/sheet-index.mjs
class Reader {
 public:
  explicit Reader(const std::filesystem::path& file) {
    std::ifstream in(file, std::ios::binary);
    if (!in) throw std::runtime_error("Cannot open " + file.string());
    in.seekg(0, std::ios::end);
    bytes_.resize(static_cast<std::size_t>(in.tellg()));
    in.seekg(0);
    in.read(bytes_.data(), static_cast<std::streamsize>(bytes_.size()));
  }
  // The lowest byte comes first, on every computer.
  std::uint32_t whole(int bytes) {
    const std::string_view part = text(static_cast<std::size_t>(bytes));
    std::uint32_t value = 0;
    for (int i = 0; i < bytes; i++) value |= static_cast<std::uint32_t>(static_cast<unsigned char>(part[i])) << (8 * i);
    return value;
  }
  int shortNumber() { return static_cast<std::int16_t>(whole(2)); }
  std::string_view text(std::size_t length) {
    if (at_ + length > bytes_.size()) throw std::runtime_error("The index of the sheets ends too early");
    at_ += length;
    return {bytes_.data() + at_ - length, length};
  }

 private:
  std::vector<char> bytes_;
  std::size_t at_ = 0;
};

}  // namespace

SheetIndex::SheetIndex(const std::filesystem::path& file) {
  Reader in(file);
  constexpr std::string_view kMark = "NVSHEETS1";
  if (in.text(kMark.size()) != kMark) throw std::runtime_error("This is not an index of sheets: " + file.string());

  const Json head = Json::parse(in.text(in.whole(4)));
  for (const auto& [ground, name] : {std::pair{Ground::Skin, "skin"}, {Ground::Hair, "hair"}, {Ground::Underwear, "underwear"}, {Ground::Light, "light"}, {Ground::Stone, "stone"}})
    ground_[static_cast<std::size_t>(ground)] = Tint::parse(head.at(name).text());
  trim = head.at("trim").number();
  sheer = head.at("sheer").number();
  for (const auto& [type, animations] : head.at("animations").object())
    for (const auto& [animation, frames] : animations.object())
      for (const Json& frame : frames.array()) {
        const Json& stance = frame.at("stance");
        poses_[fromId<BodyType>(type)][fromId<Animation>(animation)].push_back(
            {frame.at("fall").number(), frame.at("height").number(), {stance.at("fall").number(), stance.at("turned").number()}});
      }

  corners_.resize(in.whole(4));
  Corner* next = corners_.data();
  for (const Json& data : head.at("sizes").array()) {
    SheetSize& size = sizes_[data.at("size").integer()];
    size.scale = data.at("scale").number();
    for (const Json& facing : data.at("facings").array()) size.facings.push_back(static_cast<Facing>(facing.integer()));
    const int count = data.at("count").integer();
    size.sheets.reserve(static_cast<std::size_t>(count));
    for (int i = 0; i < count; i++) {
      std::string name(in.text(in.whole(2)));
      Sheet sheet{static_cast<int>(in.whole(2)), static_cast<int>(in.whole(2)), next};
      const std::uint32_t cells = in.whole(2);
      if (cells > static_cast<std::size_t>(corners_.data() + corners_.size() - next)) throw std::runtime_error("The index of the sheets has too many cells");
      for (std::uint32_t cell = 0; cell < cells; cell++, next++) {
        next->x = in.shortNumber();
        next->y = in.shortNumber();
      }
      size.sheets.emplace(std::move(name), sheet);
    }
  }
}

const Sheet* SheetSize::find(const std::string& name) const {
  const auto found = sheets.find(name);
  return found == sheets.end() ? nullptr : &found->second;
}

int SheetSize::rowOf(Facing facing) const {
  const auto found = std::find(facings.begin(), facings.end(), facing);
  return found == facings.end() ? -1 : static_cast<int>(found - facings.begin());
}

const SheetSize& SheetIndex::operator[](int size) const {
  const auto found = sizes_.find(size);
  if (found == sizes_.end()) throw std::runtime_error("There are no sheets of the size " + std::to_string(size));
  return found->second;
}

const BodyPose& SheetIndex::poseOf(BodyType type, Animation animation, int frame) const {
  return poses_[type][animation].at(static_cast<std::size_t>(frame));
}

}  // namespace nv::paperdoll
