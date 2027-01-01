// Compares the lists of sheets of many characters with those of the HTML version,
// for all Animations, Facings and frames. It needs the finished sheets in
// demos/sheets, which are not in the repository. Without them it is skipped.
#include <atomic>
#include <cstdio>
#include <map>
#include <mutex>
#include <thread>

#include "check.h"
#include "rendering-layer/paper-doll/character-editor.h"
#include "rendering-layer/paper-doll/sheet-list.h"
using namespace nv;
using namespace nv::paperdoll;

namespace {

constexpr int kSkipped = 77, kSize = 180;
const std::filesystem::path kRoot = NV_PROJECT_DIR;

// FNV-1a with 32 bits, as in tests/golden/paper-doll-sheets.mjs
class CheckNumber {
 public:
  void add(const std::string& text) {
    for (const char c : text) sum_ = (sum_ ^ static_cast<unsigned char>(c)) * 16777619u;
  }
  std::uint32_t value() const { return sum_; }

 private:
  std::uint32_t sum_ = 2166136261u;
};

std::string lineOf(const SheetUse& use) {
  constexpr const char* kGrounds[] = {"skin", "hair", "underwear", "light", "stone"};
  char opacity[16];
  std::snprintf(opacity, sizeof opacity, "%.3f", use.opacity);
  return std::string(idOf(use.step)) + " " + use.name + " " + (use.tint ? use.tint->text() : "-") + " " + kGrounds[static_cast<int>(use.ground)] + " " + opacity + "\n";
}

struct Expected {
  std::string character;
  Animation animation;
  std::uint32_t check;
};

// Splits the work between all processors.
void inParallel(std::size_t count, const std::function<void(std::size_t)>& work) {
  std::atomic<std::size_t> next = 0;
  std::vector<std::thread> threads;
  for (unsigned i = 0; i < std::max(1u, std::thread::hardware_concurrency()); i++)
    threads.emplace_back([&] {
      for (std::size_t at = next++; at < count; at = next++) work(at);
    });
  for (std::thread& thread : threads) thread.join();
}

void testLists(const Rules& rules, const SheetIndex& index) {
  std::map<std::string, Character> characters;
  const Json madeUp = Json::load(std::filesystem::path(NV_GOLDEN_DIR) / "paper-doll-characters.json");
  for (std::size_t i = 0; i < madeUp.array().size(); i++) characters["made-up/" + std::to_string(i)] = Character::fromJson(madeUp.array()[i]);

  std::vector<Expected> rows;
  test::eachGoldenRow("paper-doll-sheets.txt", [&](std::istringstream& in) {
    const auto name = test::read<std::string>(in);
    const auto animation = fromId<Animation>(test::read<std::string>(in));
    rows.push_back({name, animation, static_cast<std::uint32_t>(std::stoul(test::read<std::string>(in), nullptr, 16))});
    if (!characters.contains(name)) characters[name] = Character::load(kRoot / "demos/savings/paperdolls" / name);
  });

  std::mutex mutex;
  inParallel(rows.size(), [&](std::size_t i) {
    const auto& [name, animation, expected] = rows[i];
    const Character& character = characters.at(name);
    Figure figure = compose(character.doll(rules), {Facing::South, animation, 0});
    CheckNumber sum;
    for (std::size_t facing = 0; facing < kCount<Facing>; facing++)
      for (figure.frame = 0; figure.frame < rules.animations[animation].frames; figure.frame++) {
        figure.facing = static_cast<Facing>(facing);
        for (const SheetUse& use : listSheets(figure, rules, index, index[kSize])) sum.add(lineOf(use));
      }
    const std::lock_guard lock(mutex);
    test::report(sum.value() == expected, "lists of sheets", __FILE__, __LINE__, name + " " + std::string(idOf(animation)));
  });
}

WearRow rowOf(const Rules& rules, std::string_view key) {
  for (const WearRow& row : rules.choices.rows)
    if (row.key() == key) return row;
  throw std::runtime_error("Unknown row");
}

// What goes together when somebody dresses a character.
void testEditor(const Rules& rules, const SheetIndex& index) {
  CharacterEditor editor(rules, index, Character::load(kRoot / "demos/savings/paperdolls/15-other-neutral/03-Merchant-Lazar-Goldwin.json"));
  const auto held = [&](Hand hand) { return editor.character().held[hand]; };
  const auto worn = [&](const char* row) {
    const std::string* id = editor.character().wornAt(row);
    return id ? *id : "";
  };

  editor.hold(Hand::Main, "giant-sword");
  CHECK(held(Hand::Main) == "giant-sword" && held(Hand::Off).empty());
  editor.hold(Hand::Off, "shield");
  CHECK(held(Hand::Main).empty() && held(Hand::Off) == "shield");
  editor.hold(Hand::Main, "arrow");  // Brings a bow.
  CHECK(held(Hand::Main) == "arrow" && held(Hand::Off) == "bow");
  editor.hold(Hand::Off, "metal-long-bow");  // The arrow stays.
  CHECK(held(Hand::Main) == "arrow" && held(Hand::Off) == "metal-long-bow");
  editor.hold(Hand::Off, "torch");
  CHECK(held(Hand::Main).empty() && held(Hand::Off) == "torch");

  editor.wear(rowOf(rules, "mainHand-gem"), "orb-gem");  // Brings its staff.
  CHECK(held(Hand::Main) == "staff-with-socket" && worn("mainHand-gem") == "orb-gem");
  editor.hold(Hand::Main, "sword");
  CHECK(worn("mainHand-gem").empty());

  editor.wear(rowOf(rules, "head-decoration"), "great-helm-extra");  // Brings its helmet.
  CHECK(worn("head-headgear") == "great-helm");
  editor.wear(rowOf(rules, "head-headgear"), "wizard-hood");
  CHECK(worn("head-decoration").empty());

  editor.setTint("torso-plate", {1, 2, 3});
  editor.wear(rowOf(rules, "torso-plate"), "breastplate");  // Begins with its usual colour.
  CHECK(findEntry(editor.character().tints, "torso-plate") == nullptr);

  editor.setType(BodyType::Female);
  CHECK(editor.character().beard.empty() && editor.character().hairstyle == "long-hair");
  editor.wear(rowOf(rules, "torso-shirt"), "corset-dress");
  editor.setType(BodyType::Male);
  CHECK(worn("torso-shirt").empty());

  Character strange = editor.character();
  strange.wear("torso-shirt", "no-such-shirt");
  CHECK(editor.load(strange) == std::vector<std::string>{"no-such-shirt"});

  // Everything that can be worn is offered, except a few old things that only the Greybox adapter draws.
  for (const WearRow& row : rules.choices.rows) CHECK(!editor.itemsFor(row.slot, row.layer).empty());
}

}  // namespace

int main() {
  const std::filesystem::path file = kRoot / "demos/sheets/index.bin";
  if (!std::filesystem::exists(file)) {
    std::printf("Skipped: there are no sheets\n");
    return kSkipped;
  }
  const Rules rules(kRoot / "data/paper-doll");
  const SheetIndex index(file);
  testLists(rules, index);
  testEditor(rules, index);
  return test::finish();
}
