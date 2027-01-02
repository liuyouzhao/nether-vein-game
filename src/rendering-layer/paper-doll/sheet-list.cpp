#include "rendering-layer/paper-doll/sheet-list.h"

#include <algorithm>

namespace nv::paperdoll {
namespace {

// The belt that a thing at the waist hangs on when no belt is worn.
const TintedArt kHangsOn{"thin-belt", Tint{0x3a, 0x29, 0x1c}};

// Plate that sleeves can be in front of. Coats and the Samurai Armour cover them.
constexpr std::array<std::string_view, 10> kBreastplates{
    "breastplate", "breastplate-front", "breastplate-skirt", "curved-breastplate", "chest-plate",
    "left-chest-plate", "rib-breastplate", "studded-leather-armour", "alchemists-apron",
    "guillotine-breastplate"};
bool isBreastplate(std::string_view art) { return std::find(kBreastplates.begin(), kBreastplates.end(), art) != kBreastplates.end(); }

// Full Plate is a breastplate, plates on the arms, and round plates on the shoulders.
constexpr std::string_view kFullPlate = "plate-armour", kBreastplate = "breastplate";
bool isFullPlate(const FigureLayer& layer) { return layer.kind->id.starts_with(kFullPlate); }
std::string breastplateOf(const FigureLayer& layer) {
  return isFullPlate(layer) ? std::string(kBreastplate) + layer.kind->id.substr(kFullPlate.size()) : layer.kind->id;
}

// Goes through the steps of the draw order and writes down the sheets of each one.
class SheetLister {
 public:
  SheetLister(const Figure& figure, const Rules& rules, const SheetIndex& index, const SheetSize& size)
      : figure_(figure), rules_(rules), index_(index), size_(size), context_(drawContextOf(figure, index)) {
    // Male Builds differ above the hips, and female ones below them. So some sheets are shared.
    type_ = idOf(figure.type);
    own_ = type_ + "-" + figure.build;
    upper_ = figure.type == BodyType::Male ? own_ : type_;
    lower_ = figure.type == BodyType::Male ? type_ : own_;

    hair_ = figure.find(Slot::Head, Layer::Hair);
    headgear_ = figure.find(Slot::Head, Layer::Headgear);
    cloak_ = figure.find(Slot::Back, Layer::Cloak);
    hanging_ = figure.find(Slot::Waist, Layer::Hanging);
    std::vector<std::string_view> worn;
    for (const FigureLayer& layer : figure.layers) worn.push_back(layer.kind->id);
    hidden_ = rules.hiding.of(worn, hair_ ? std::string_view(hair_->kind->id) : std::string_view());
  }

  std::vector<SheetUse> list() {
    for (const DrawStep step : rules_.drawOrder.steps(context_)) {
      step_ = step;
      addStep();
    }
    return std::move(list_);
  }

 private:
  void addStep() {
    switch (step_) {
      case DrawStep::Behind: return addBehind();
      case DrawStep::Body: return addBody();
      case DrawStep::Torso: return addTorso();
      case DrawStep::Belt: return addBelt();
      case DrawStep::Waist: return addImages("waist", own_, hanging_);
      case DrawStep::Necklace: return addNecklace();
      case DrawStep::Cloak: return addCloak();
      case DrawStep::CloakOver: return hanging_ ? addImages("cloak-over", upper_, cloak_, SheetKind::CloakOver) : void();
      case DrawStep::Head: return addHead();
      case DrawStep::MainHand: return addHeld("held", Hand::Main);
      case DrawStep::OffHand: return addHeld("held", Hand::Off);
    }
  }

  // ---- The steps ----

  void addBehind() {
    for (const BehindPart part : rules_.drawOrder.behind(context_)) {
      switch (part) {
        case BehindPart::Cloak: {
          std::vector<TintedArt> images = imagesOf(cloak_);
          std::reverse(images.begin(), images.end());
          for (const TintedArt& image : images) add("cloak-back", upper_, image);
          break;
        }
        case BehindPart::Headgear:
          addMask("mask-back", MaskPart::AboveHair);
          if (headgear_) add("headgear-back", type_, {headgear_->kind->id, headgear_->tint});
          break;
        case BehindPart::Hair: addHair("hair-back"); break;
        case BehindPart::MainHand: addHeld("held-back", Hand::Main, SheetKind::HeldBack); break;
        case BehindPart::OffHand: addHeld("held-back", Hand::Off, SheetKind::HeldBack); break;
      }
    }
  }

  // The arms are in front of what is on the legs.
  void addBody() {
    add("body", own_, figure_.skin, Ground::Skin);
    add("underwear", own_, figure_.underwear, Ground::Underwear);
    add("head", type_ + "-" + figure_.face, figure_.skin, Ground::Skin);
    if (!hidden_.beard)
      if (const FigureLayer* beard = figure_.find(Slot::Head, Layer::Beard))
        add("beard", type_ + "-" + figure_.face, {beard->kind->id, beard->tint}, Ground::Hair);
    forEach(Slot::Legs, [&](const FigureLayer& layer) { addImages("legs", layer.kind->id == "knee-guards" ? type_ : lower_, &layer); });
    forEach(Slot::Feet, [&](const FigureLayer& layer) { addImages("feet", lower_, &layer); });
    add("arms", upper_, figure_.skin, Ground::Skin);
  }

  void addTorso() {
    std::vector<const FigureLayer*> shirts, plates;
    forEach(Slot::Torso, [&](const FigureLayer& layer) { (layer.kind->layer == Layer::Plate ? plates : shirts).push_back(&layer); });
    for (const FigureLayer* shirt : shirts) {
      for (const TintedArt& image : imagesOf(shirt)) addFitting("torso", image);
      // The trim is lighter than the cloth, in every tint.
      if (shirt->tint) addFitting("trim", {shirt->kind->id, shirt->tint->lighter(index_.trim)});
    }
    for (const FigureLayer* plate : plates) addPlate(*plate, shirts);
    addShoulderPlates(ShoulderPlates::Below);
    // They are outside of everything else on the arms.
    forEach(Slot::Gauntlets, [&](const FigureLayer& layer) { addImages("gauntlets", upper_, &layer); });
  }

  void addPlate(const FigureLayer& plate, const std::vector<const FigureLayer*>& shirts) {
    const std::string art = breastplateOf(plate);
    if (isFullPlate(plate)) addFitting("torso", {art, plate.tint});
    else for (const TintedArt& image : imagesOf(&plate)) addFitting("torso", image);
    if (!isBreastplate(art)) return;
    // Leather straps keep their own colour.
    add("torso", upper_, {art + "-straps", std::nullopt});
    // Sleeves can be in front of the breastplate, but they are always below the plates on the arms.
    for (const FigureLayer* shirt : shirts) addFitting("sleeves", {shirt->kind->id, shirt->tint});
    if (isFullPlate(plate)) add("torso", upper_, {"plate-arms", plate.tint});
  }

  // The round plates on the shoulders. The cloak or robe says where they are.
  void addShoulderPlates(ShoulderPlates place) {
    if (place != (cloak_ ? cloak_->kind->shoulderPlates : ShoulderPlates::Above)) return;
    const FigureLayer* plate = figure_.find(Slot::Torso, Layer::Plate);
    if (!plate || !isFullPlate(*plate)) return;
    for (const TintedArt& image : plate->extraImages) add("torso", upper_, image);
  }

  void addBelt() {
    if (const FigureLayer* belt = figure_.find(Slot::Waist, Layer::Belt)) addImages("belt", own_, belt);
    else if (hanging_) add("belt", own_, kHangsOn);
  }

  // The other pictures lie on the cord.
  void addNecklace() {
    std::vector<TintedArt> images = imagesOf(figure_.find(Slot::Neck, Layer::Necklace));
    std::stable_partition(images.begin(), images.end(), [](const TintedArt& image) { return image.art == "necklace-cord"; });
    for (const TintedArt& image : images) add("necklace", upper_, image);
  }

  void addCloak() {
    addImages("cloak", upper_, cloak_, SheetKind::Cloak);
    if (cloak_ && figure_.emblem) add("emblem", upper_, {cloak_->kind->id, figure_.emblem});
    addShoulderPlates(ShoulderPlates::Above);
  }

  // Hair hangs over a mask, and headgear covers both.
  void addHead() {
    addMask("mask", MaskPart::BelowHair);
    if (hidden_.hair != HiddenHair::Front || !rules_.drawOrder.onlyHairBehind(context_)) addHair("hair");
    addMask("mask", MaskPart::AboveHair);
    if (!headgear_) return;
    std::vector<TintedArt> images = imagesOf(headgear_);
    const TintedArt main = images.front();
    images.erase(images.begin());
    const FigureLayer* decoration = figure_.find(Slot::Head, Layer::Decoration);
    if (decoration && decoration->kind->fitsWith(headgear_->kind->id)) images.push_back({decoration->kind->id, decoration->tint});
    for (const TintedArt& image : images) add("decoration-under", type_, image);
    add("headgear", type_, main);
    for (const TintedArt& image : images) add("decoration", type_, image);
  }

  // ---- Parts that are in several steps ----

  void addHair(const std::string& kind) {
    if (!hair_ || hidden_.hair == HiddenHair::All) return;
    // Hoods and helmets can hide a part of the hair. The rest has sheets of its own.
    const char* part = hidden_.hair == HiddenHair::Back ? "-face" : hidden_.hair == HiddenHair::Top ? "-low" : "";
    add(kind, type_, {hair_->kind->id + part, hair_->tint}, Ground::Hair);
  }

  // The horns of a mask are not drawn with the mask, but after the hair.
  enum class MaskPart { BelowHair, AboveHair };
  void addMask(const std::string& kind, MaskPart part) {
    if (hidden_.mask || (part == MaskPart::AboveHair && hidden_.horns)) return;
    const FigureLayer* mask = figure_.find(Slot::Face, Layer::Mask);
    if (!mask) return;
    const auto isAboveHair = [&](const TintedArt& image) {
      const auto& extras = mask->kind->extraImages;
      return std::any_of(extras.begin(), extras.end(), [&](const ExtraImage& extra) { return extra.aboveHair && extra.art == image.art; });
    };
    for (const TintedArt& image : imagesOf(mask))
      if (isAboveHair(image) == (part == MaskPart::AboveHair)) add(kind, type_, image);
  }

  // A gem is only there together with its staff.
  void addHeld(const std::string& kind, Hand hand, SheetKind use = SheetKind::Other) {
    const FigureLayer* held = figure_.find(slotOf(hand), Layer::Held);
    forEach(slotOf(hand), [&](const FigureLayer& layer) {
      if (!layer.kind->fits.empty() && !(held && layer.kind->fitsWith(held->kind->id))) return;
      addImages(kind, upper_ + "-" + std::string(idOf(hand)), &layer, use);
    });
  }

  // ---- Helpers ----

  template <class F>
  void forEach(Slot slot, const F& f) const {
    for (const FigureLayer& layer : figure_.layers)
      if (layer.slot == slot) f(layer);
  }

  // All pictures of an item, each with its tint. Nothing for no item.
  static std::vector<TintedArt> imagesOf(const FigureLayer* layer) {
    if (!layer) return {};
    std::vector<TintedArt> images{{layer->kind->art, layer->tint}};
    images.insert(images.end(), layer->extraImages.begin(), layer->extraImages.end());
    return images;
  }

  void addImages(const std::string& kind, const std::string& body, const FigureLayer* layer, SheetKind use = SheetKind::Other) {
    const std::vector<TintedArt> images = imagesOf(layer);
    for (std::size_t i = 0; i < images.size(); i++) {
      // Only the cloth itself is thin, and not what is on it.
      const bool isThin = i == 0 && layer->kind->opacity;
      add(kind, body, images[i], Ground::Light, use, isThin ? std::min(1.0, *layer->kind->opacity * index_.sheer) : 1);
    }
  }

  // Clothes that cover the hips were made for every Build.
  void addFitting(const std::string& kind, const TintedArt& image) {
    add(kind, size_.find(nameOf(kind, own_ + "-" + image.art)) ? own_ : upper_, image);
  }

  void add(const std::string& kind, const std::string& body, const TintedArt& image, Ground ground = Ground::Light,
           SheetKind use = SheetKind::Other, double opacity = 1) {
    if (rules_.equipment.isStone(image.art)) ground = Ground::Stone;
    add(kind, body + "-" + image.art, rules_.equipment.isFixed(image.art) ? std::nullopt : image.tint, ground, use, opacity);
  }

  void add(const std::string& kind, const std::string& look, const std::optional<Tint>& tint, Ground ground,
           SheetKind use = SheetKind::Other, double opacity = 1) {
    std::string name = nameOf(kind, look);
    if (const Sheet* sheet = size_.find(name)) list_.push_back({std::move(name), sheet, use, step_, tint, ground, opacity});
  }

  std::string nameOf(const std::string& kind, const std::string& look) const {
    return kind + "/" + look + "/" + std::string(idOf(figure_.animation));
  }

  const Figure& figure_;
  const Rules& rules_;
  const SheetIndex& index_;
  const SheetSize& size_;
  DrawContext context_;
  std::string type_, own_, upper_, lower_;  // The names of the body in the sheets.
  const FigureLayer *hair_, *headgear_, *cloak_, *hanging_;
  HiddenParts hidden_;
  DrawStep step_ = DrawStep::Behind;
  std::vector<SheetUse> list_;
};

}  // namespace

bool isRobe(const FigureLayer& cloak) { return cloak.kind->id.ends_with("-robe"); }

const FigureLayer* coveringCloak(const Figure& figure) {
  const FigureLayer* cloak = figure.find(Slot::Back, Layer::Cloak);
  return cloak && cloak->kind->coversBody ? cloak : nullptr;
}

DrawContext drawContextOf(const Figure& figure, const SheetIndex& index) {
  DrawContext context{figure.facing, figure.animation, figure.frame, index.poseOf(figure.type, figure.animation, figure.frame).stance, false, false, {}, {}};
  const FigureLayer* cloak = coveringCloak(figure);
  context.cloak = cloak != nullptr;
  context.robe = cloak && isRobe(*cloak);
  for (const Hand hand : kHands)
    if (const FigureLayer* held = figure.find(slotOf(hand), Layer::Held)) {
      context.held[hand] = held->kind->heldLike(hand);
      if (hand == Hand::Off) context.offHandShape = held->kind->shape;
    }
  return context;
}

std::vector<SheetUse> listSheets(const Figure& figure, const Rules& rules, const SheetIndex& index, const SheetSize& size) {
  return SheetLister(figure, rules, index, size).list();
}

}  // namespace nv::paperdoll
