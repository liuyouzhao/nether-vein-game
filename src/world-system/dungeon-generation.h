// Dungeon Generation. See docs/modules/world-system/dungeon-generation.md
#pragma once
#include <cstdint>
#include <string>
#include <vector>

#include "world-system/geometry.h"

namespace nv {

enum class NodeType { Normal, Room, Start, Boss, Treasure, Portal };
enum class RoomShape { Rectangle, Octagon, Cross, Cave, Mixed };

struct DungeonConfig {
  std::uint32_t seed = 58219;
  int size = 7;
  int density = 35;
  int roomSize = 5;
  int corridorWidth = 2;
  RoomShape shape = RoomShape::Mixed;
};

struct DungeonNode {
  int id = 0;
  int x = 0, y = 0;
  std::vector<int> adjacent;
  int w = 1, h = 1;
  NodeType type = NodeType::Normal;
  RoomShape shape = RoomShape::Rectangle;
  Vec2 centre;
  std::vector<Vec2> polygon;
};

struct DungeonEdge {
  int from = 0, to = 0, width = 0;
};

struct Dungeon {
  DungeonConfig config;
  std::vector<DungeonNode> nodes;
  std::vector<DungeonEdge> edges;
  int start = 0, boss = 0, treasure = 0, portal = 0;
  Vec2 exit;  // Entrance to the next level, inside the Boss room.
  int bossDistance = 0;
  int roomCount = 0;
  int worldSize = 0;  // Side length in map units.
};

// Throws std::invalid_argument when the configuration is not supported.
Dungeon generateDungeon(const DungeonConfig& config);

// Carves rooms and corridors out of solid walls. One cell is one map unit.
OccupancyGrid rasterizeDungeon(const Dungeon& dungeon);

const char* nodeTypeName(NodeType type);
const char* roomShapeName(RoomShape shape);
std::string dungeonToJson(const Dungeon& dungeon);

}  // namespace nv
