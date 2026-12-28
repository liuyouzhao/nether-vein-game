#include "rendering-layer/paper-doll.h"

#include "check.h"
#include "rendering-layer/greybox/poses.h"
#include "rendering-layer/greybox/recent-cache.h"
#include "rendering-layer/render-system.h"
#include "rendering-layer/test-characters.h"
using namespace nv;
using test::read;

namespace {

const DollLayer& layerOf(const std::vector<DollLayer>& layers, Equipment item) {
  for (const DollLayer& l : layers)
    if (l.item == item) return l;
  static const DollLayer none{};
  CHECK(false);
  return none;
}
bool visible(const PaperDoll& doll, Equipment item) { return layerOf(doll.layers(), item).visible(); }

void testHiddenLayers() {
  using enum EquipmentSlot;
  PaperDoll hero = createTestCharacter(TestCharacter::Hero);
  CHECK(layerOf(hero.layers(), Equipment::Shirt).hiddenBy == Equipment::MailShirt);
  CHECK(layerOf(hero.layers(), Equipment::ShortHair).hiddenBy == Equipment::FullHelmet);
  CHECK(visible(hero, Equipment::MailShirt) && visible(hero, Equipment::PlateArmour));
  // The robe hides the whole torso, but no other slot.
  hero.wear(Torso, Equipment::Robe);
  for (Equipment e : {Equipment::Shirt, Equipment::MailShirt, Equipment::PlateArmour})
    CHECK(layerOf(hero.layers(), e).hiddenBy == Equipment::Robe);
  CHECK(visible(hero, Equipment::PlateLeggings));
  // An item that is switched off hides nothing.
  hero.setShown(Torso, equipmentKind(Equipment::Robe).layer, false);
  CHECK(!visible(hero, Equipment::Robe) && visible(hero, Equipment::PlateArmour) && !visible(hero, Equipment::Shirt));
  hero.setShown(Torso, equipmentKind(Equipment::MailShirt).layer, false);
  CHECK(visible(hero, Equipment::Shirt));
  hero.setShown(Torso, equipmentKind(Equipment::Robe).layer, true);
  CHECK(!visible(hero, Equipment::Shirt) && visible(hero, Equipment::Robe));
  hero.remove(Head, equipmentKind(Equipment::FullHelmet).layer);
  CHECK(visible(hero, Equipment::ShortHair));

  const PaperDoll mage = createTestCharacter(TestCharacter::Mage);
  CHECK(visible(mage, Equipment::LongHair) && visible(mage, Equipment::WizardHat) && visible(mage, Equipment::MailLeggings));
  // Everything switched off leaves only the body.
  PaperDoll bare = mage;
  for (const DollLayer& l : mage.layers()) bare.setShown(l.slot, equipmentKind(l.item).layer, false);
  CHECK(compose(bare, {}).layers.size() == 1 && compose(bare, {}).layers[0].art == kBodyArt);
}

void testErrors() {
  PaperDoll doll;
  CHECK_THROWS(doll.wear(EquipmentSlot::Head, Equipment::Robe));
  FigureState facing, frame;
  facing.facing = 8;
  frame.frame = kFrameCount;
  CHECK_THROWS(compose(doll, facing));
  CHECK_THROWS(compose(doll, frame));
}

void testFrames() {
  CHECK(frameAt(Animation::Idle, 0) == 0);
  CHECK(frameAt(Animation::Walk, 0.95 * 3.5) == 8);
  CHECK(frameAt(Animation::Death, 99) == 15);
  CHECK(frameAt(Animation::Melee, -1) == 0);
  CHECK(!isLying(Animation::Death, 7) && isLying(Animation::Death, 8) && !isLying(Animation::Idle, 15));
}

// Records what the render system asks for.
struct Recorder : RenderAdapter {
  std::string log;
  void begin(const RenderView& view) override { log += "begin" + std::to_string(static_cast<int>(view.zoom)); }
  void drawFigure(const Figure& f) override { log += " " + std::to_string(static_cast<int>(f.at.y)) + ":" + std::to_string(f.facing); }
  void end() override { log += " end"; }
};
void testRenderSystem() {
  Recorder recorder;
  RenderSystem renderer(recorder);
  renderer.begin({0, 0, 2});
  const PaperDoll doll;
  for (const auto& [y, facing] : {std::pair{30, 1}, {10, 2}, {20, 3}, {10, 4}}) {
    FigureState s;
    s.at = {0, static_cast<double>(y)};
    s.facing = facing;
    renderer.submit(compose(doll, s));
  }
  renderer.end();
  CHECK(recorder.log == "begin2 10:2 10:4 20:3 30:1 end");
}

void testRecentCache() {
  std::string dropped;
  RecentCache<int, char> cache(10, [&](char& c) { dropped += c; });
  cache.add(1, 'a', 4);
  cache.add(2, 'b', 4);
  CHECK(cache.find(1) && *cache.find(1) == 'a' && !cache.find(3));
  cache.add(3, 'c', 4);  // 1 was used after 2, so 2 has to go.
  CHECK(dropped == "b" && cache.find(1) && !cache.find(2) && cache.size() == 8);
  cache.add(4, 'd', 99);  // The newest entry stays.
  CHECK(cache.count() == 1 && *cache.find(4) == 'd');
  cache.clear();
  CHECK(cache.count() == 0 && cache.size() == 0 && dropped.size() == 4);
}

std::string placeName(const FigureLayer& l) {
  if (!l.hand) return "-";
  return l.place == HeldPlace::Front ? "front" : l.place == HeldPlace::Arm ? "arm" : "behind";
}
std::string tintName(std::uint32_t tint) {
  char text[8];
  std::snprintf(text, sizeof text, "#%06x", static_cast<unsigned>(tint));
  return text;
}
void testDrawOrder() {
  test::eachGoldenRow("paper-doll.txt", [](std::istringstream& in) {
    const PaperDoll doll = createTestCharacter(static_cast<TestCharacter>(read<int>(in)));
    FigureState s;
    s.animation = static_cast<Animation>(read<int>(in));
    s.facing = read<int>(in);
    s.frame = read<int>(in);
    const Figure figure = compose(doll, s);
    CHECK(static_cast<int>(figure.layers.size()) == read<int>(in));
    for (const FigureLayer& l : figure.layers) {
      CHECK(read<std::string>(in) == l.art);
      CHECK(read<std::string>(in) == placeName(l));
      const std::string tint = read<std::string>(in);
      CHECK(tint == "-" ? l.tint == 0xffffff : tint == tintName(l.tint));
    }
  });
}

void testPoses() {
  test::eachGoldenRow("greybox-pose.txt", [](std::istringstream& in) {
    const std::string mainHand = read<std::string>(in), offHand = read<std::string>(in);
    const auto animation = static_cast<Animation>(read<int>(in));
    const int side = read<int>(in), frame = read<int>(in);
    const greybox::Pose p = greybox::poseOf(animation, frame, {mainHand, offHand}, side);
    for (double v : {p.lean, p.nod, p.drop, p.lift, p.fall, p.sway, p.glow}) CHECK_NEAR(v, read(in), 1e-9);
    for (int s : greybox::kSides) {
      for (const greybox::Point& q : {p.feet[s], p.hands[s]})
        for (double v : {q.f, q.r, q.z}) CHECK_NEAR(v, read(in), 1e-9);
      CHECK_NEAR(p.tilt[s], read(in), 1e-9);
    }
  });
}

}  // namespace

int main() {
  testHiddenLayers();
  testErrors();
  testFrames();
  testRenderSystem();
  testRecentCache();
  testDrawOrder();
  testPoses();
  return test::finish();
}
