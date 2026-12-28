// Test scenes shared by the steering and formation demos.
#pragma once
#include <string>
#include <vector>

#include "world-system/geometry.h"

namespace nv {

inline constexpr double kSceneWidth = 960;
inline constexpr double kSceneHeight = 600;

struct SteeringScene {
  std::string name;
  Vec2 start, target;
  std::vector<Rect> walls;
};

inline const std::vector<Rect> kSingleWall{{420, 142, 84, 326}};
inline const SteeringScene kWallScene{"Single wall", {130, 310}, {790, 280}, kSingleWall};
inline const SteeringScene kPillarScene{
    "Pillars and walls", {92, 305}, {863, 260},
    {{218, 98, 100, 97}, {218, 249, 100, 97}, {218, 403, 100, 97}, {463, 0, 64, 236},
     {463, 363, 64, 237}, {674, 237, 89, 112}, {784, 83, 75, 75}}};
inline const SteeringScene kDeadEndScene{
    "U-shaped dead end", {460, 420}, {460, 92},
    {{320, 208, 290, 46}, {320, 254, 46, 225}, {564, 254, 46, 225}}};
inline const SteeringScene kMazeScene{
    "Complex corridors", {98, 490}, {865, 99},
    {{176, 0, 46, 387}, {176, 387, 252, 46}, {368, 173, 46, 214}, {368, 127, 320, 46},
     {601, 173, 46, 265}, {601, 438, 359, 46}, {795, 173, 46, 145}}};

}  // namespace nv
