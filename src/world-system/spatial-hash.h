// Spatial Hash. See docs/modules/world-system/spatial-hash.md
#pragma once
#include <cstdint>
#include <unordered_map>
#include <vector>

#include "world-system/geometry.h"

namespace nv {

// Stores each entity in one bucket by its centre. It only selects candidates by
// position; faction, body radius and line of sight are checked by the caller.
class SpatialHash {
 public:
  struct Cell {
    int x = 0, y = 0;
    std::size_t count = 0;
  };
  struct Query {
    std::vector<int> results;     // Passed the exact geometry test.
    std::vector<int> candidates;  // Everything in the visited cells.
    std::vector<Cell> cells;      // Visited cells, for debugging.
  };

  explicit SpatialHash(double cellSize);

  void insert(int id, Vec2 position);  // Throws on a duplicate ID.
  bool remove(int id);
  bool move(int id, Vec2 position);
  bool contains(int id) const { return entries_.count(id) != 0; }

  std::vector<int> circle(Vec2 centre, double radius) const;
  Query queryCircle(Vec2 centre, double radius) const;
  Query queryAABB(Vec2 min, Vec2 max) const;

  double cellSize() const { return cellSize_; }
  std::size_t size() const { return entries_.size(); }
  std::size_t bucketCount() const { return buckets_.size(); }
  std::size_t migrations() const { return migrations_; }

 private:
  using Key = std::uint64_t;
  struct Entry {
    Vec2 position;
    Key key;
  };
  static Key pack(int x, int y) {
    return (static_cast<Key>(static_cast<std::uint32_t>(x)) << 32) | static_cast<std::uint32_t>(y);
  }
  Key keyFor(Vec2 p) const { return pack(cellOf(p.x, cellSize_), cellOf(p.y, cellSize_)); }
  void eraseFromBucket(int id, Key key);
  Query collect(Vec2 min, Vec2 max) const;

  double cellSize_;
  std::size_t migrations_ = 0;
  std::unordered_map<Key, std::vector<int>> buckets_;
  std::unordered_map<int, Entry> entries_;
};

}  // namespace nv
