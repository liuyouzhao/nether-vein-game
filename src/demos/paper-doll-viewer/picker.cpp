#include "picker.h"

#include <algorithm>
#include <cctype>

namespace nv::paperdoll {
namespace {

constexpr double kWidth = 340, kRow = 22, kPadding = 12, kTitle = 44;

std::string lowerCase(std::string text) {
  std::transform(text.begin(), text.end(), text.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
  return text;
}

}  // namespace

::Color toColor(Tint tint) { return {tint.r, tint.g, tint.b, 255}; }

void Picker::open(std::string title, std::vector<Item> items, std::string chosen) {
  isOpen_ = isNew_ = true;
  isText_ = false;
  title_ = std::move(title);
  items_ = std::move(items);
  chosen_ = std::move(chosen);
  typed_.clear();
  scroll_ = 0;
  // Begins at the chosen item.
  for (std::size_t i = 0; i < items_.size(); i++)
    if (items_[i].id == chosen_) scroll_ = std::max(0.0, (static_cast<double>(i) - 8) * kRow);
}

void Picker::openList(std::string title, std::vector<Item> items, std::string chosen, Choose choose) {
  choose_ = std::move(choose);
  chooseTint_ = nullptr;
  open(std::move(title), std::move(items), std::move(chosen));
}

void Picker::openTints(std::string title, const Palette& palette, Tint chosen, ChooseTint choose) {
  choose_ = nullptr;
  chooseTint_ = std::move(choose);
  tint_ = chosen;
  std::vector<Item> items;
  for (const auto& [tint, name] : palette) items.push_back({tint.text(), name, "", tint});
  open(std::move(title), std::move(items), chosen.text());
}

void Picker::openText(std::string title, std::string text, Choose choose) {
  choose_ = std::move(choose);
  chooseTint_ = nullptr;
  open(std::move(title), {}, "");
  isText_ = true;
  typed_ = std::move(text);
}

void Picker::pick(const std::string& id) {
  isOpen_ = false;
  if (chooseTint_) chooseTint_(Tint::parse(id));
  else choose_(id);
}

void Picker::readKeys() {
  if (IsKeyPressed(KEY_ESCAPE)) isOpen_ = false;
  if (isText_ && IsKeyPressed(KEY_ENTER)) pick(typed_);
  if (IsKeyPressed(KEY_BACKSPACE) || IsKeyPressedRepeat(KEY_BACKSPACE)) {
    // A letter can have several bytes. All after the first one begin with the bits 10.
    while (!typed_.empty() && (typed_.back() & 0xc0) == 0x80) typed_.pop_back();
    if (!typed_.empty()) typed_.pop_back();
  }
  while (const int sign = GetCharPressed())
    if (sign >= 32 && sign < 127) {
      typed_ += static_cast<char>(sign);
      scroll_ = 0;
    }
}

void Picker::draw(Ui& ui) {
  if (!isOpen_) return;
  Canvas& canvas = ui.canvas();
  const double width = GetScreenWidth(), height = GetScreenHeight();
  const Rect window{(width - kWidth) / 2, height * 0.08, kWidth, isText_ ? 120 : height * 0.84};
  canvas.rect({0, 0, width, height}, hex("#00000090"));
  canvas.rect(window, palette::panel, palette::accent);
  canvas.text(title_, window.x + kPadding, window.y + 10, 20, palette::text);
  if (!isText_) canvas.text(typed_.empty() ? "Type to search" : "Search: " + typed_, window.x + window.w - kPadding, window.y + 15, 10, palette::muted, Align::Right);

  Rect area{window.x + kPadding, window.y + kTitle, window.w - 2 * kPadding, window.h - kTitle - kPadding};
  if (chooseTint_) {
    const double used = drawOwnTint(ui, area);
    area.y += used;
    area.h -= used;
  }
  if (isText_) drawText(ui, area);
  else drawItems(ui, area);
  if (!isNew_) readKeys();
  // The click that opened it does not close it again.
  if (!isNew_ && IsMouseButtonPressed(MOUSE_BUTTON_LEFT) && !ui.hovered(window)) isOpen_ = false;
  isNew_ = false;
}

void Picker::drawText(Ui& ui, const Rect& area) {
  const Rect field{area.x, area.y, area.w - 76, 24};
  ui.canvas().rect(field, palette::control, palette::border);
  ui.canvas().text(typed_ + "_", field.x + 6, field.y + 7, 10, palette::text);
  if (ui.button({area.x + area.w - 70, area.y, 70, 24}, "Use this") && !isNew_) pick(typed_);
}

double Picker::drawOwnTint(Ui& ui, const Rect& area) {
  constexpr double kSwatch = 50, kSlider = 30;
  ui.canvas().rect({area.x, area.y, kSwatch, kSwatch}, toColor(tint_), palette::border);
  ui.canvas().text(tint_.text(), area.x, area.y + kSwatch + 6, 10, palette::text);
  const std::pair<const char*, std::uint8_t*> parts[] = {{"Red", &tint_.r}, {"Green", &tint_.g}, {"Blue", &tint_.b}};
  double y = area.y;
  for (const auto& [name, part] : parts) {
    double value = *part;
    if (ui.slider({area.x + kSwatch + 20, y, area.w - kSwatch - 110, kSlider}, name, value, 0, 255, 1)) *part = static_cast<std::uint8_t>(value);
    y += kSlider;
  }
  if (ui.button({area.x + area.w - 70, area.y + 30, 70, 24}, "Use this") && !isNew_) pick(tint_.text());
  return 3 * kSlider + 14;
}

void Picker::drawItems(Ui& ui, const Rect& area) {
  // Only what has the letters in its name.
  std::vector<const Item*> found;
  const std::string wanted = lowerCase(typed_);
  for (const Item& item : items_)
    if (lowerCase(item.name + " " + item.group).find(wanted) != std::string::npos) found.push_back(&item);
  double size = 0;
  std::string group;
  for (const Item* item : found) {
    if (item->group != group) size += kRow;
    group = item->group;
    size += kRow;
  }

  double y = area.y - ui.beginScroll(area, size, false, scroll_);
  group.clear();
  std::string picked;
  bool hasPicked = false;
  for (const Item* item : found) {
    if (item->group != group) {
      ui.canvas().text(item->group, area.x, y + 7, 10, palette::accent);
      group = item->group;
      y += kRow;
    }
    const Rect row{area.x, y, area.w, kRow - 2};
    if (y + kRow > area.y && y < area.y + area.h && ui.button(row, item->name, item->id == chosen_) && !isNew_) {
      picked = item->id;
      hasPicked = true;
    }
    if (item->tint) ui.canvas().rect({row.x + 3, row.y + 3, 30, row.h - 6}, toColor(*item->tint), palette::border);
    y += kRow;
  }
  ui.popClip();
  if (hasPicked) pick(picked);
}

}  // namespace nv::paperdoll
