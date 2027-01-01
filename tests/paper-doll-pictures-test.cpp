// Compares finished pictures of figures with those of the HTML version, pixel by
// pixel. The pictures are made with tests/golden/paper-doll-pictures.mjs. Without
// them, or without the sheets, it is skipped.
#include <algorithm>
#include <cstdio>
#include <map>

#include "check.h"
#include "rendering-layer/paper-doll/character.h"
#include "rendering-layer/paper-doll/figure-assembler.h"
#include "rendering-layer/paper-doll/sheet-adapter.h"
namespace nv::paperdoll {
namespace {

constexpr int kSkipped = 77;
// The ground point in a reference picture.
constexpr int kGround = 400;
// A browser rounds colours in another way, and more than once. This is the largest difference of a
// colour, from 0 to 255, that counts as the same.
constexpr int kTolerance = 4;

const std::filesystem::path kRoot = NV_PROJECT_DIR, kPictures = kRoot / "build/paper-doll-pictures";

int difference(const Pixel& a, const Pixel& b) {
  return std::max({std::abs(a.r - b.r), std::abs(a.g - b.g), std::abs(a.b - b.b), std::abs(a.a - b.a)});
}

Character findCharacter(const std::string& name, const Json& madeUp) {
  constexpr std::string_view kMadeUp = "made-up/";
  if (name.starts_with(kMadeUp)) return Character::fromJson(madeUp.array().at(std::stoul(name.substr(kMadeUp.size()))));
  return Character::load(kRoot / "demos/savings/paperdolls" / name);
}

int compareAll() {
  std::ifstream list(kPictures / "list.txt");
  if (!list || !std::filesystem::exists(kRoot / "demos/sheets/index.bin")) {
    std::printf("Skipped: there are no reference pictures or no sheets\n");
    return kSkipped;
  }
  SetTraceLogLevel(LOG_WARNING);
  const Rules rules(kRoot / "data/paper-doll");
  const SheetIndex index(kRoot / "demos/sheets/index.bin");
  SheetStore store(kRoot / "demos/sheets", unpackPng, 8);
  FigureAssembler assembler(rules, index, store);
  const Json madeUp = Json::load(std::filesystem::path(NV_GOLDEN_DIR) / "paper-doll-characters.json");

  std::map<int, long> counts;  // How many pixels have which difference.
  std::string number, name, animation;
  int size = 0, facing = 0, frame = 0, pictures = 0;
  while (list >> number >> name >> size >> animation >> facing >> frame) {
    pictures++;
    const Figure figure = compose(findCharacter(name, madeUp).doll(rules), {static_cast<Facing>(facing), fromId<Animation>(animation), frame});
    std::optional<FigurePicture> made;
    while (!(made = assembler.assemble(figure, size))) store.wait();
    const Picture expected = unpackPng(kPictures / (number + ".png"));
    Picture whole(expected.width, expected.height);
    whole.put(made->picture, kGround + made->corner.x, kGround + made->corner.y);

    int wrong = 0, largest = 0;
    for (std::size_t i = 0; i < whole.pixels.size(); i++) {
      const int d = difference(whole.pixels[i], expected.pixels[i]);
      if (d == 0) continue;
      counts[d]++;
      largest = std::max(largest, d);
      wrong += d > kTolerance;
    }
    test::report(wrong == 0, "picture", __FILE__, __LINE__, number + " " + name + " " + animation + ": " + std::to_string(wrong) + " pixels are wrong, by up to " + std::to_string(largest));
  }
  std::printf("%d pictures. Pixels with a small difference:", pictures);
  for (const auto& [d, count] : counts) std::printf("  %d: %ld", d, count);
  std::printf("\n");
  CHECK(pictures > 0);
  return test::finish();
}

}  // namespace
}  // namespace nv::paperdoll

int main() { return nv::paperdoll::compareAll(); }
