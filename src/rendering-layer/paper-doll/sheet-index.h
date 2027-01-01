// What is in the finished sheets. A sheet is one picture with one part of a
// character in one Animation: a row for each Facing and a column for each frame.
// demos/tools/make-sheets.mjs paints them and writes this index.
#pragma once
#include <cstdint>
#include <filesystem>
#include <map>
#include <string>
#include <unordered_map>
#include <vector>

#include "rendering-layer/paper-doll/draw-order.h"
#include "rendering-layer/paper-doll/tint.h"

namespace nv::paperdoll {

// The light colour that a sheet with a tint was painted in.
enum class Ground { Skin, Hair, Underwear, Light, Stone };

// From the ground point between the feet to the upper left corner of a picture, in pixels.
struct Corner {
  int x = 0, y = 0;
};

struct Sheet {
  int width = 0, height = 0;  // Of one cell.
  const Corner* corners = nullptr;  // One for each cell.
};

// How a body stands on the ground in one frame.
struct BodyPose {
  double fall = 0;    // From -1, on its front, to 1, on its back.
  double height = 0;  // Of the body.
  Stance stance;
};

// All sheets of one size. The size is the height of a standing man in pixels.
struct SheetSize {
  double scale = 1;             // Pixels for each unit of the world.
  std::vector<Facing> facings;  // The rows of its sheets.
  std::unordered_map<std::string, Sheet> sheets;

  const Sheet* find(const std::string& name) const;
  // The row of a Facing, or -1.
  int rowOf(Facing facing) const;
};

class SheetIndex {
 public:
  explicit SheetIndex(const std::filesystem::path& file);  // Throws when the file is missing or wrong.
  SheetIndex(const SheetIndex&) = delete;
  SheetIndex& operator=(const SheetIndex&) = delete;

  // Throws when there is no such size.
  const SheetSize& operator[](int size) const;
  const BodyPose& poseOf(BodyType type, Animation animation, int frame) const;

  Tint groundColour(Ground ground) const { return ground_[static_cast<std::size_t>(ground)]; }
  double trim = 0;   // How much lighter the trim of a dress is than its cloth.
  double sheer = 1;  // How much denser the sheets of thin cloth are at their edges.

 private:
  std::array<Tint, 5> ground_;
  std::map<int, SheetSize> sizes_;
  std::vector<Corner> corners_;
  Table<BodyType, Table<Animation, std::vector<BodyPose>>> poses_;
};

// Nothing was painted in a cell with this corner.
inline constexpr int kNoPicture = -32768;
inline bool isEmpty(Corner corner) { return corner.x == kNoPicture; }

}  // namespace nv::paperdoll
