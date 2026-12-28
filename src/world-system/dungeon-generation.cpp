#include "world-system/dungeon-generation.h"

#include <array>
#include <optional>
#include <sstream>
#include <stdexcept>

namespace nv {
namespace {

constexpr int kNodeSpacing = 11;

const std::vector<Vec2>& shapeTemplate(RoomShape shape) {
  static const std::vector<Vec2> rectangle{{-1, -1}, {1, -1}, {1, 1}, {-1, 1}};
  static const std::vector<Vec2> octagon{{-.55, -1}, {.55, -1}, {1, -.55}, {1, .55},
                                         {.55, 1},   {-.55, 1}, {-1, .55}, {-1, -.55}};
  static const std::vector<Vec2> cross{{-.46, -1},  {.46, -1},  {.46, -.46}, {1, -.46},
                                       {1, .46},    {.46, .46}, {.46, 1},    {-.46, 1},
                                       {-.46, .46}, {-1, .46},  {-1, -.46},  {-.46, -.46}};
  static const std::vector<Vec2> cave{{-.65, -1}, {.1, -.85}, {.65, -1}, {1, -.45},
                                      {.85, .15}, {1, .65},   {.4, 1},   {-.2, .88},
                                      {-.75, 1},  {-1, .45},  {-.87, -.1}, {-1, -.65}};
  switch (shape) {
    case RoomShape::Octagon: return octagon;
    case RoomShape::Cross: return cross;
    case RoomShape::Cave: return cave;
    default: return rectangle;
  }
}

template <class T, std::size_t N>
bool oneOf(T value, const std::array<T, N>& options) {
  return std::find(options.begin(), options.end(), value) != options.end();
}

std::optional<int> pick(const std::vector<int>& from, std::size_t index) {
  if (index >= from.size()) return std::nullopt;
  return from[index];
}

}  // namespace

Dungeon generateDungeon(const DungeonConfig& config) {
  if (!oneOf(config.size, std::array{4, 5, 7, 9, 12}) || config.density < 0 ||
      config.density > 100 || !oneOf(config.roomSize, std::array{3, 5, 7, 9}) ||
      config.corridorWidth < 1 || config.corridorWidth > 5)
    throw std::invalid_argument("Invalid dungeon configuration");

  const int size = config.size, count = size * size;
  SeededRandom random(config.seed);
  Dungeon out;
  out.config = config;
  out.worldSize = size * kNodeSpacing + 2;
  auto& nodes = out.nodes;
  nodes.resize(count);
  for (int id = 0; id < count; id++) {
    nodes[id].id = id;
    nodes[id].x = id % size;
    nodes[id].y = id / size;
  }

  // Randomised recursive backtracking, implemented iteratively.
  std::vector<bool> visited(count, false);
  std::vector<int> stack{0};
  visited[0] = true;
  while (!stack.empty()) {
    const int a = stack.back();
    std::vector<int> candidates;
    constexpr int kSteps[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    for (const auto& [dx, dy] : kSteps) {
      const int x = nodes[a].x + dx, y = nodes[a].y + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      if (!visited[y * size + x]) candidates.push_back(y * size + x);
    }
    if (candidates.empty()) {
      stack.pop_back();
      continue;
    }
    const int b = candidates[static_cast<std::size_t>(random.next() * candidates.size())];
    visited[b] = true;
    stack.push_back(b);
    out.edges.push_back({a, b, config.corridorWidth});
    nodes[a].adjacent.push_back(b);
    nodes[b].adjacent.push_back(a);
  }

  // Graph distance from the entrance. Used only while generating.
  std::vector<int> dist(count, -1), order{0};
  dist[0] = 0;
  for (std::size_t i = 0; i < order.size(); i++)
    for (int b : nodes[order[i]].adjacent)
      if (dist[b] == -1) {
        dist[b] = dist[order[i]] + 1;
        order.push_back(b);
      }

  int boss = 0;
  for (int i : order) boss = dist[boss] > dist[i] ? boss : i;

  std::vector<int> leaves;
  for (int i : order)
    if (i != 0 && i != boss && nodes[i].adjacent.size() == 1) leaves.push_back(i);
  std::stable_sort(leaves.begin(), leaves.end(), [&](int a, int b) { return dist[a] > dist[b]; });
  const auto firstFree = [&](int other) {
    for (int i : order)
      if (i != 0 && i != boss && i != other) return i;
    return 0;
  };
  const std::size_t fartherHalf = std::max<std::size_t>(1, (leaves.size() + 1) / 2);
  const int treasure =
      pick(leaves, static_cast<std::size_t>(random.next() * fartherHalf)).value_or(firstFree(-1));

  std::vector<int> portals;
  for (int i : order)
    if (i != 0 && i != boss && i != treasure && dist[i] >= std::max(2.0, dist[boss] * 0.3))
      portals.push_back(i);
  const int portal = pick(portals, static_cast<std::size_t>(random.next() * portals.size()))
                         .value_or(firstFree(treasure));

  for (auto& p : nodes) {
    const double room = random.next(), aspect = random.next(), variant = random.next();
    const int special = std::max(5, config.roomSize);
    if (p.id == 0) {
      p.type = NodeType::Start;
      p.w = p.h = special;
    } else if (p.id == boss) {
      p.type = NodeType::Boss;
      p.w = p.h = 9;
    } else if (p.id == treasure) {
      p.type = NodeType::Treasure;
      p.w = p.h = special;
    } else if (p.id == portal) {
      p.type = NodeType::Portal;
      p.w = p.h = special;
    } else if (room < config.density / 100.0) {
      p.type = NodeType::Room;
      p.w = config.roomSize;
      p.h = aspect < 0.3 ? std::max(3, config.roomSize - 2) : config.roomSize;
    }
    p.centre = {p.x * kNodeSpacing + 6.5, p.y * kNodeSpacing + 6.5};
    if (p.type == NodeType::Normal) continue;
    out.roomCount++;
    p.shape = config.shape == RoomShape::Mixed
                  ? static_cast<RoomShape>(static_cast<int>(variant * 4))
                  : config.shape;
    for (Vec2 v : shapeTemplate(p.shape))
      p.polygon.push_back({p.centre.x + v.x * p.w / 2, p.centre.y + v.y * p.h / 2});
  }

  const DungeonNode& b = nodes[boss];
  const DungeonNode& a = nodes[b.adjacent[0]];
  out.boss = boss;
  out.treasure = treasure;
  out.portal = portal;
  out.exit = {b.centre.x + (b.x - a.x) * 3, b.centre.y + (b.y - a.y) * 3};
  out.bossDistance = dist[boss];
  return out;
}

OccupancyGrid rasterizeDungeon(const Dungeon& dungeon) {
  OccupancyGrid grid(dungeon.worldSize, dungeon.worldSize, 1);
  const auto cell = [](double centre) { return static_cast<int>(centre - 0.5); };
  for (const auto& n : dungeon.nodes) {
    const int reach = std::max(n.w, n.h) / 2;
    for (int i = -reach; i <= reach; i++)
      for (int j = -reach; j <= reach; j++) {
        const int a = std::abs(i), b = std::abs(j);
        if (a > n.w / 2.0 || b > n.h / 2.0) continue;
        bool inside = true;
        if (n.shape == RoomShape::Octagon) inside = a + b <= n.w * 0.8;
        if (n.shape == RoomShape::Cross) inside = a <= 1 || b <= 1;
        if (n.shape == RoomShape::Cave) inside = a * a + b * b <= n.w * n.w * 0.29;
        if (inside) grid.set(cell(n.centre.x) + i, cell(n.centre.y) + j, 0);
      }
  }
  for (const auto& e : dungeon.edges) {
    const auto &a = dungeon.nodes[e.from], &b = dungeon.nodes[e.to];
    for (int i = 0; i <= kNodeSpacing; i++)
      for (int u = -(e.width - 1) / 2; u <= e.width / 2; u++)
        for (int v = -(e.width - 1) / 2; v <= e.width / 2; v++)
          grid.set(cell(a.centre.x) + i * (b.x - a.x) + v, cell(a.centre.y) + i * (b.y - a.y) + u, 0);
  }
  return grid;
}

const char* nodeTypeName(NodeType type) {
  constexpr const char* kNames[] = {"normal", "room", "start", "boss", "treasure", "portal"};
  return kNames[static_cast<int>(type)];
}

const char* roomShapeName(RoomShape shape) {
  constexpr const char* kNames[] = {"rectangle", "octagon", "cross", "cave", "mixed"};
  return kNames[static_cast<int>(shape)];
}

std::string dungeonToJson(const Dungeon& d) {
  std::ostringstream o;
  o << "{\n  \"seed\": " << d.config.seed << ",\n  \"size\": " << d.config.size
    << ",\n  \"density\": " << d.config.density << ",\n  \"roomSize\": " << d.config.roomSize
    << ",\n  \"corridorWidth\": " << d.config.corridorWidth << ",\n  \"shape\": \""
    << roomShapeName(d.config.shape) << "\",\n  \"nodes\": [";
  for (std::size_t i = 0; i < d.nodes.size(); i++) {
    const auto& n = d.nodes[i];
    o << (i ? "," : "") << "\n    {\"id\": " << n.id << ", \"x\": " << n.x << ", \"y\": " << n.y
      << ", \"w\": " << n.w << ", \"h\": " << n.h << ", \"type\": \"" << nodeTypeName(n.type)
      << "\", \"shape\": \"" << roomShapeName(n.shape) << "\", \"adjacent\": [";
    for (std::size_t k = 0; k < n.adjacent.size(); k++) o << (k ? ", " : "") << n.adjacent[k];
    o << "]}";
  }
  o << "\n  ],\n  \"edges\": [";
  for (std::size_t i = 0; i < d.edges.size(); i++)
    o << (i ? "," : "") << "\n    {\"from\": " << d.edges[i].from << ", \"to\": " << d.edges[i].to
      << ", \"width\": " << d.edges[i].width << "}";
  o << "\n  ],\n  \"special\": {\"start\": 0, \"boss\": " << d.boss
    << ", \"treasure\": " << d.treasure << ", \"portal\": " << d.portal << ", \"exit\": {\"x\": "
    << d.exit.x << ", \"y\": " << d.exit.y << ", \"requiresBossDefeat\": true}},\n"
    << "  \"bossDistance\": " << d.bossDistance << ",\n  \"roomCount\": " << d.roomCount
    << ",\n  \"worldSize\": " << d.worldSize << "\n}\n";
  return o.str();
}

}  // namespace nv
