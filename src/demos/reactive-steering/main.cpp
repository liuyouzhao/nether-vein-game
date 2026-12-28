#include <optional>

#include "demos/demo-window.h"
#include "demos/steering-scenes.h"
#include "game-loop/tick.h"
#include "world-system/movement-collision.h"
using namespace nv;

int main() {
  DemoWindow w("Reactive Steering Lab", "Click a target. No step ever increases the distance to it, and there is no global pathfinding.", kSceneWidth, kSceneHeight);
  const std::vector<SteeringScene> scenes{
      {"Along a wall corner", {390, 310}, {790, 90}, kSingleWall},
      {"Large unit at a corner", {403, 125}, {790, 90}, kSingleWall},
      {"Lower right corner", {400, 125}, {620, 210}, kSingleWall},
      kWallScene, kPillarScene, kDeadEndScene, kMazeScene};
  constexpr int kLargeCorner = 1;
  std::vector<std::string> names;
  for (const auto& s : scenes) names.push_back(s.name);

  int scene = 0;
  double speed = 150, hz = 30, radius = 11, lookahead = 35;
  bool running = true, showTrail = true, showProbe = true;
  std::string notice;
  RectObstacles walls;
  std::optional<SteeringAgent> agent;
  FixedTick tick(1 / hz);
  // Touching the corner at any radius.
  const auto cornerStart = [&] {
    const double k = radius / std::sqrt(2.0) + 0.001;
    return Vec2{420 - k, 142 - k};
  };
  const auto startPosition = [&] { return scene == kLargeCorner ? cornerStart() : scenes[scene].start; };
  const auto reset = [&] {
    walls = RectObstacles(kSceneWidth, kSceneHeight, scenes[scene].walls);
    agent.emplace(walls, startPosition(), scenes[scene].target);
    agent->radius = radius;
    agent->speed = speed;
    agent->lookahead = lookahead;
    agent->trackTrail = true;
    tick.reset();
    notice.clear();
  };
  const auto changeRadius = [&] {
    notice.clear();
    if (scene == kLargeCorner || !canMove(walls, agent->position, agent->position, radius)) {
      const Vec2 start = startPosition();
      if (!canMove(walls, start, start, radius)) {
        radius = agent->radius;
        notice = "There is not enough space for a larger radius.";
        return;
      }
      agent->position = start;
      agent->radius = radius;
      agent->resetState();
      notice = "The unit was moved to the start position to fit the new radius.";
    }
    agent->radius = radius;
    agent->invalidate();
  };
  reset();

  runWindow("Reactive Steering Lab", w.width(), w.height(), [&](double dt) {
    if (running)
      for (int i = tick.advance(dt); i > 0; i--) agent->tick(tick.step());
    w.begin();
    if (w.toolSelector(names, scene, 200)) {
      if (scene == kLargeCorner) radius = 24;
      reset();
    }
    if (w.toolButton(running ? "Pause" : "Resume")) running = !running;
    if (w.toolButton("Single step")) {
      running = false;
      agent->tick(tick.step());
    }
    if (w.toolButton("Reset")) reset();
    if (w.toolButton("Clear trail")) agent->clearTrail();
    if (w.mapPressed()) {
      notice.clear();
      if (IsKeyDown(KEY_LEFT_SHIFT) || IsKeyDown(KEY_RIGHT_SHIFT)) {
        if (!agent->place(w.mapMouse())) notice = "The unit does not fit at this position.";
      } else {
        agent->setTarget(w.mapMouse());
      }
    }

    const auto& probe = agent->lastProbe();
    const char* states[] = {"Ready", "Moving", "Trying another direction", "Stopped: no valid step", "Arrived"};
    w.heading("Status");
    w.value("Movement", states[static_cast<int>(agent->state())], palette::accent);
    w.value("Candidate direction", probe ? steerDirectionName(probe->direction) : "-");
    w.value("Heading", agent->heading() && agent->state() != SteerState::Stopped
                           ? number(std::fmod(*agent->heading() * 180 / kPi + 360, 360)) + " deg" : "-");
    w.value("Collision checks", std::to_string(agent->checks()));
    w.value("Successful steps", std::to_string(agent->moves()));
    w.value("Distance to target", number(distance(agent->position, agent->target), 1) + " px");
    if (probe)
      w.value("Last candidate", number(probe->before, 1) + " -> " + number(probe->after, 1) +
              (probe->allowed ? " clear" : " blocked"), hex(probe->allowed ? "#54d9b1" : "#ff8379"));
    w.heading("Settings");
    if (w.slider("Speed", speed, 40, 300, 10, " px/s")) agent->speed = speed, agent->invalidate();
    if (w.slider("Tick rate", hz, 5, 60, 5, " Hz")) tick.setStep(1 / hz), agent->invalidate();
    if (w.slider("Unit radius", radius, 6, 40, 1, " px")) changeRadius();
    if (w.slider("Lookahead", lookahead, 10, 90, 5, " px")) agent->lookahead = lookahead, agent->invalidate();
    w.checkbox("Show the trail", showTrail);
    w.checkbox("Show the last probe", showProbe);
    w.note(notice.empty() ? "In a dead end the unit stops, because every way out would first move it "
                            "away from the target. Click a new reachable point to continue." : notice,
           notice.empty() ? palette::muted : hex("#f4cb74"));

    w.beginMap(hex("#1d2631"));
    Canvas& c = w.canvas;
    drawGrid(c, kSceneWidth, kSceneHeight, 30, hex("#ffffff08"));
    for (const auto& r : walls.rects()) drawWallRect(w, r);
    if (showTrail) c.line(hex("#54d9b199"), 2, agent->trail());
    const Vec2 p = agent->position, t = agent->target;
    if (showProbe) {
      if (const auto& b = agent->blocker()) {
        c.rect({b->rect.x + 2, b->rect.y + 2, b->rect.w - 4, b->rect.h - 4}, kNone, hex("#f4cb74"), 2);
        for (const auto& tangent : cornerTangents(p, agent->radius, *b)) {
          c.arc(tangent.corner, agent->radius, 0, kTau, hex("#f4cb7490"), 1.3, true);
          break;
        }
      }
      c.dashedLine(hex("#f4cb7470"), 1.5, p, t, 6, 7);
      if (probe) {
        const ::Color color = hex(probe->allowed ? "#54d9b1" : "#ff8379");
        const Vec2 e = probe->to;
        c.line(color, 3, {probe->from.x, probe->from.y, e.x, e.y});
        const Vec2 l = polar(e, probe->bearing - 0.48, -12), r = polar(e, probe->bearing + 0.48, -12);
        c.poly(color, {e.x, e.y, l.x, l.y, r.x, r.y});
        if (!probe->allowed) {
          c.line(color, 2, {e.x - 4, e.y - 4, e.x + 4, e.y + 4});
          c.line(color, 2, {e.x - 4, e.y + 4, e.x + 4, e.y - 4});
        }
      }
    }
    const ::Color gold = hex("#f4cb74");
    c.circle(t, 12, kNone, gold, 2);
    c.line(gold, 1.4, {t.x - 16, t.y, t.x + 16, t.y});
    c.line(gold, 1.4, {t.x, t.y - 16, t.x, t.y + 16});
    c.text("TARGET", t.x, std::max(4.0, t.y - 30), 10, gold, Align::Centre);
    c.circle(p, agent->radius + 4, hex("#70a9ff19"), hex("#70a9ff60"));
    c.circle(p, agent->radius, hex("#70a9ff"), hex("#dbeaff"), 2);
    c.circle(p, 3, hex("#1d385b"));
    w.endMap();
    w.legend(hex("#70a9ff"), "Unit");
    w.legend(gold, "Target");
    w.legend(hex("#54d9b1"), "Clear direction");
    w.legend(hex("#ff8379"), "Rejected probe");
    w.legend(kNone, "Shift + click: place the unit");
  });
}
