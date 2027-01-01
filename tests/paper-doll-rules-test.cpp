// The Paper Doll for finished sheets, as far as it needs no sheets: rules, times,
// saved characters, pictures and holes. The reference files were recorded from the HTML version.
#include <algorithm>

#include "check.h"
#include "rendering-layer/paper-doll/character.h"
#include "rendering-layer/paper-doll/holes.h"
#include "rendering-layer/paper-doll/picture.h"
#include "rendering-layer/paper-doll/rules.h"
using namespace nv;
using namespace nv::paperdoll;

namespace {

const std::filesystem::path kRoot = NV_PROJECT_DIR;

void testJson() {
  const Json json = Json::parse(R"( {"a": [1, -2.5e1, true, null], "b": {"c": "x\n\"\u00e9\ud83d\ude00"}, "d": []} )");
  CHECK(json.at("a").array().size() == 4);
  CHECK_NEAR(json.at("a").array()[1].number(), -25, 0);
  CHECK(json.at("a").array()[2].truth());
  CHECK(json.at("a").array()[3].isNull());
  CHECK(json.at("b").at("c").text() == "x\n\"\xc3\xa9\xf0\x9f\x98\x80");
  CHECK(json.find("e") == nullptr);
  CHECK(Json::parse(json.write()).write() == json.write());
  CHECK(Json(0.1).write() == "0.1");
  for (const char* wrong : {"", "{", "[1,]", "{\"a\" 1}", "\"a", "1 2", "nul", "\"\\x\"", "\"\\u12\""}) CHECK_THROWS(Json::parse(wrong));
  CHECK_THROWS(json.at("e"));
  CHECK_THROWS(json.at("a").text());
}

void testTimes(const Rules& rules) {
  test::eachGoldenRow("paper-doll-timing.txt", [&](std::istringstream& in) {
    const AnimationKind& kind = rules.animations[fromId<Animation>(test::read<std::string>(in))];
    const Play& play = kind.plays.at(test::read<std::size_t>(in));
    const double seconds = test::read(in);
    CHECK(kind.frameAt(seconds, play.name) == test::read<int>(in));
    CHECK_NEAR(kind.trembleAt(seconds, play.name), test::read(in), 0);
  });
}

void testWeapons(const Rules& rules) {
  test::eachGoldenRow("paper-doll-weapons.txt", [&](std::istringstream& in) {
    HeldKinds held;
    for (const Hand hand : kHands)
      if (const auto kind = test::read<std::string>(in); kind != "none") held[hand] = kind;
    for (std::size_t i = 0; i < kCount<Animation>; i++) CHECK(rules.animations.canPlay(static_cast<Animation>(i), held) == test::read<bool>(in));
  });
}

std::string fileText(const std::filesystem::path& file) {
  std::ifstream in(file, std::ios::binary);
  return {std::istreambuf_iterator<char>(in), {}};
}

// A file that is loaded and saved again does not change.
void testSavedCharacters() {
  int count = 0;
  for (const auto& entry : std::filesystem::recursive_directory_iterator(kRoot / "demos/savings/paperdolls")) {
    if (entry.path().extension() != ".json") continue;
    count++;
    const std::string text = fileText(entry.path());
    test::report(Character::load(entry.path()).toJson().write() == text, "saved character", __FILE__, __LINE__, entry.path().string());
  }
  CHECK(count > 0);
  CHECK_THROWS(Character::fromJson(Json::parse("{\"file\": \"something else\"}")));
}

void testWearing(const Rules& rules) {
  PaperDoll doll(rules.equipment, {});
  CHECK_THROWS(doll.wear(Slot::Head, "no-such-thing"));
  CHECK_THROWS(doll.wear(Slot::Head, "boots"));
  CHECK_THROWS(doll.wear(Slot::Torso, "corset-dress"));  // Only for women.
  doll.wear(Slot::Legs, "trousers").wear(Slot::Legs, "plate-leggings").wear(Slot::Feet, "boots");
  const auto visible = [&] {
    std::string ids;
    for (const FigureLayer& layer : compose(doll, {}).layers) ids += layer.kind->id + " ";
    return ids;
  };
  CHECK(visible() == "plate-leggings boots ");  // Plate leggings hide what is below them, but only in their slot.
  doll.setShown(Slot::Legs, Layer::Plate, false);
  CHECK(visible() == "trousers boots ");
  doll.remove(Slot::Legs, Layer::Plate);
  doll.wear(Slot::Legs, "shorts");
  CHECK(visible() == "shorts boots ");
}

void testPictures() {
  CHECK(Tint::parse("#102030").text() == "#102030");
  CHECK(Tint::parse("#000000").lighter(0.4) == (Tint{102, 102, 102}));
  CHECK(!Tint::isValid("#12345g"));
  const std::uint8_t halfRed[] = {255, 0, 0, 128};
  Picture top = Picture::fromStraight(1, 1, halfRed), ground(3, 1);
  CHECK(top.pixels[0] == (Pixel{128, 0, 0, 128}));
  ground.put(top, 1, 0);
  ground.put(top, 1, 0);
  ground.put(top, 5, 0);   // Outside.
  ground.put(top, -1, 0);  // Outside.
  CHECK(ground.pixels[0] == Pixel{} && ground.pixels[2] == Pixel{});
  CHECK(ground.pixels[1].a == 192 && ground.pixels[1].r == 192);
  Picture light(1, 1);
  light.pixels[0] = {216, 213, 208, 255};
  multiply(light, factorFor({100, 50, 20}, {216, 213, 208}));
  CHECK(std::abs(light.pixels[0].r - 91) <= 1 && std::abs(light.pixels[0].b - 27) <= 1);  // A little grey.
}

Mask maskOf(const std::vector<std::string>& rows) {
  Mask mask(static_cast<int>(rows[0].size()), static_cast<int>(rows.size()));
  for (std::size_t i = 0; i < mask.on.size(); i++) mask.on[i] = rows[i / rows[0].size()][i % rows[0].size()] == '#';
  return mask;
}

void testHoles() {
  const Mask none = maskOf({"........", "........"});
  // The cloth hides the thing from its right edge on, but a few pixels of cloth do not count.
  CHECK(waistHole(maskOf({"########", "########"}), maskOf({"..###...", "..##...."}), none).on == maskOf({".....###", "........"}).on);
  // Nothing comes out beyond the outer edge of a robe.
  CHECK(waistHole(maskOf({"########", "########"}), none, maskOf({"..###...", "........"})).on == maskOf({".....###", "........"}).on);
  // Only the small piece in the middle of the cloak goes.
  const Mask item = maskOf({"##......", "##...#..", "##......"});
  CHECK(heldHole(item, maskOf({"..######", "..###.##", "..######"}), 1).on == maskOf({"........", ".....#..", "........"}).on);
  CHECK(heldHole(item, maskOf({"........", "........", "........"}), 1).isEmpty());
}

}  // namespace

int main() {
  const Rules rules(kRoot / "data/paper-doll");
  testJson();
  testTimes(rules);
  testWeapons(rules);
  testSavedCharacters();
  testWearing(rules);
  testPictures();
  testHoles();
  return test::finish();
}
