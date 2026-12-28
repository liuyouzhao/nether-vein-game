#include "world-system/spatial-hash.h"

#include <stdexcept>

namespace nv {

SpatialHash::SpatialHash(double cellSize) : cellSize_(cellSize) {
  if (!(cellSize > 0)) throw std::invalid_argument("cellSize must be positive");
}

void SpatialHash::insert(int id, Vec2 position) {
  const Key key = keyFor(position);
  if (!entries_.emplace(id, Entry{position, key}).second)
    throw std::invalid_argument("duplicate id");
  buckets_[key].push_back(id);
}

void SpatialHash::eraseFromBucket(int id, Key key) {
  const auto it = buckets_.find(key);
  std::erase(it->second, id);
  if (it->second.empty()) buckets_.erase(it);
}

bool SpatialHash::remove(int id) {
  const auto it = entries_.find(id);
  if (it == entries_.end()) return false;
  eraseFromBucket(id, it->second.key);
  entries_.erase(it);
  return true;
}

bool SpatialHash::move(int id, Vec2 position) {
  const auto it = entries_.find(id);
  if (it == entries_.end()) return false;
  const Key key = keyFor(position);
  if (key != it->second.key) {
    eraseFromBucket(id, it->second.key);
    buckets_[key].push_back(id);
    it->second.key = key;
    migrations_++;
  }
  it->second.position = position;
  return true;
}

SpatialHash::Query SpatialHash::collect(Vec2 min, Vec2 max) const {
  Query q;
  for (int y = cellOf(min.y, cellSize_); y <= cellOf(max.y, cellSize_); y++)
    for (int x = cellOf(min.x, cellSize_); x <= cellOf(max.x, cellSize_); x++) {
      const auto it = buckets_.find(pack(x, y));
      const bool found = it != buckets_.end();
      q.cells.push_back({x, y, found ? it->second.size() : 0});
      if (found) q.candidates.insert(q.candidates.end(), it->second.begin(), it->second.end());
    }
  return q;
}

SpatialHash::Query SpatialHash::queryCircle(Vec2 c, double r) const {
  if (r < 0) throw std::invalid_argument("negative radius");
  Query q = collect({c.x - r, c.y - r}, {c.x + r, c.y + r});
  for (int id : q.candidates) {
    const Vec2 d = entries_.at(id).position - c;
    if (d.x * d.x + d.y * d.y <= r * r) q.results.push_back(id);
  }
  return q;
}

std::vector<int> SpatialHash::circle(Vec2 c, double r) const { return queryCircle(c, r).results; }

SpatialHash::Query SpatialHash::queryAABB(Vec2 min, Vec2 max) const {
  Query q = collect(min, max);
  for (int id : q.candidates) {
    const Vec2 p = entries_.at(id).position;
    if (p.x >= min.x && p.x <= max.x && p.y >= min.y && p.y <= max.y) q.results.push_back(id);
  }
  return q;
}

}  // namespace nv
