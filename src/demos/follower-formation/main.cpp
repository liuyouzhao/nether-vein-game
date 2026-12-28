#include <list>
#include <optional>

#include "demos/demo-window.h"
#include "demos/steering-scenes.h"
#include "game-loop/tick.h"
#include "world-system/formation.h"
using namespace nv;

namespace {

constexpr double kLeaderRadius = 14, kFollowerRadius = 10, kEnemyRadius = 14;
constexpr int kLeaderId = 0, kFirstFollowerId = 1, kFirstEnemyId = 1000;

struct Settings {
  double count = 18, radius = 70, spacing = 38, gap = 80, speed = 120, enemies = 0;
};

class FormationSimulation {
 public:
  FormationSimulation(const SteeringScene& scene, const Settings& s)
      : walls_(kSceneWidth, kSceneHeight, scene.walls), leader(walls_, scene.start, scene.start) {
    leader.radius = kLeaderRadius;
    setUpBlocking(leader, kLeaderId);
    apply(s, true);
  }
  FormationSimulation(const FormationSimulation&) = delete;

  void apply(const Settings& s, bool restart = false) {
    settings = s;
    leader.speed = s.speed;
    formation = ringSlots({static_cast<int>(s.count), s.radius, s.spacing, s.gap, kLeaderRadius, kFollowerRadius});
    if (restart) followers.clear(), enemies.clear();
    resolve();
    while (followers.size() > formation.slots.size()) followers.pop_back();
    while (followers.size() < formation.slots.size() && addFollower()) {
    }
    setEnemies(static_cast<int>(s.enemies));
  }

  void moveLeaderTo(Vec2 p) {
    if (distance(p, leader.position) > 1) axis = angleTo(leader.position, p);
    leader.setTarget(p);
  }
  bool placeLeader(Vec2 p) {
    if (firstBlockingBody({kLeaderId, p, kLeaderRadius, Faction::Ally}, p, p, enemies) || !leader.place(p))
      return false;
    leader.setTarget(p);
    apply(settings, true);
    return true;
  }

  void tick(double dt) {
    leader.tick(dt);
    resolve();
    std::size_t i = 0;
    for (auto& f : followers) {
      const auto goal = targets[i++].target;
      if (!goal) continue;
      if (distance(*goal, f.target) > 100) f.setTarget(*goal);
      else f.target = *goal;
      // Followers that fall behind run faster.
      f.speed = std::min(320.0, leader.speed * 1.12 + std::max(0.0, distance(*goal, f.position) - 30) * 0.55);
      f.tick(dt);
    }
  }

  int arrived() const {
    int n = 0;
    std::size_t i = 0;
    for (const auto& f : followers) {
      const auto& t = targets[i++].target;
      n += t && distance(*t, f.position) < 5;
    }
    return n;
  }

 private:
  RectObstacles walls_;

 public:
  SteeringAgent leader;
  std::list<SteeringAgent> followers;
  std::vector<Body> enemies;
  std::vector<SlotTarget> targets;
  Formation formation;
  Settings settings;
  double axis = 0;
  const std::vector<Rect>& wallRects() const { return walls_.rects(); }

 private:
  // Allies are never in the list, so only enemies can block an ally.
  void setUpBlocking(SteeringAgent& a, int id) {
    a.dynamicBlocker = [this, &a, id](Vec2 from, Vec2 to) -> std::optional<Obstacle> {
      const Body* b = firstBlockingBody({id, from, a.radius, Faction::Ally}, from, to, enemies);
      if (!b) return std::nullopt;
      return obstacleFromBody(*b);
    };
  }
  void resolve() {
    targets = resolveSlotTargets(leader.position, axis, formation, settings.spacing, kFollowerRadius, walls_, enemies);
  }
  bool spawnIsFree(Vec2 p, double radius, double gap) const {
    if (!canMove(walls_, p, p, radius) || distance(p, leader.position) < radius + kLeaderRadius + gap) return false;
    for (const auto& f : followers)
      if (distance(p, f.position) < radius + kFollowerRadius + gap) return false;
    for (const auto& e : enemies)
      if (distance(p, e.position) < radius + e.radius + gap) return false;
    return true;
  }
  bool addFollower() {
    std::optional<Vec2> spot = targets[followers.size()].target;
    if (spot && !spawnIsFree(*spot, kFollowerRadius, 2)) spot.reset();
    for (double r = settings.radius; !spot && r <= std::hypot(kSceneWidth, kSceneHeight); r += settings.spacing)
      for (int j = 0; j < 32 && !spot; j++) {
        const double angle = j * kTau / 32;
        const Vec2 p = slotPosition(leader.position, axis, angle, r);
        if (!inOpenGap(angle, formation.gap) && spawnIsFree(p, kFollowerRadius, 4)) spot = p;
      }
    if (!spot) return false;
    const int id = kFirstFollowerId + static_cast<int>(followers.size());
    auto& f = followers.emplace_back(walls_, *spot, *spot);
    f.radius = kFollowerRadius;
    f.arrivalRadius = 3;
    f.lookahead = 25;
    setUpBlocking(f, id);
    return true;
  }
  void setEnemies(int count) {
    if (static_cast<int>(enemies.size()) > count) enemies.resize(count);
    std::vector<Vec2> spots;
    for (double y = 70; y <= 530; y += 55)
      for (double x = 70; x <= 890; x += 55) spots.push_back({x, y});
    const Vec2 middle{480, 300};
    std::stable_sort(spots.begin(), spots.end(), [&](Vec2 a, Vec2 b) { return distance(a, middle) < distance(b, middle); });
    while (static_cast<int>(enemies.size()) < count) {
      const auto it = std::find_if(spots.begin(), spots.end(), [&](Vec2 p) { return spawnIsFree(p, kEnemyRadius, 5); });
      if (it == spots.end()) break;
      enemies.push_back({kFirstEnemyId + static_cast<int>(enemies.size()), *it, kEnemyRadius, Faction::Enemy});
    }
    resolve();
  }
};

}  // namespace

int main() {
  DemoWindow w("Follower Formation Lab", "Click to move the leader. Followers keep open rings around it, with no global pathfinding.", kSceneWidth, kSceneHeight);
  const std::vector<SteeringScene> scenes{{"Open ground", {430, 300}, {430, 300}, {}}, kWallScene, kPillarScene, kDeadEndScene, kMazeScene};
  std::vector<std::string> names;
  for (const auto& s : scenes) names.push_back(s.name);
  int scene = 0;
  Settings s;
  bool running = true, showSlots = true, showIds = false;
  std::string notice;
  std::optional<FormationSimulation> sim;
  FixedTick tick(1.0 / 30);
  const auto reset = [&] {
    sim.emplace(scenes[scene], s);
    tick.reset();
    notice.clear();
  };
  reset();

  runWindow("Follower Formation Lab", w.width(), w.height(), [&](double dt) {
    if (running)
      for (int i = tick.advance(dt); i > 0; i--) sim->tick(tick.step());
    w.begin();
    if (w.toolSelector(names, scene)) reset();
    if (w.toolButton(running ? "Pause" : "Resume")) running = !running;
    if (w.toolButton("Single step")) {
      running = false;
      sim->tick(tick.step());
    }
    if (w.toolButton("Reset")) reset();
    if (w.mapPressed()) {
      notice.clear();
      if (IsKeyDown(KEY_LEFT_SHIFT) || IsKeyDown(KEY_RIGHT_SHIFT)) {
        if (!sim->placeLeader(w.mapMouse())) notice = "The leader does not fit at this position.";
      } else {
        sim->moveLeaderTo(w.mapMouse());
      }
    }
    w.heading("Formation");
    w.value("Followers", std::to_string(sim->followers.size()));
    w.value("Rings", std::to_string(sim->formation.ringCount));
    w.value("In position", std::to_string(sim->arrived()));
    w.value("Gap width", number(sim->formation.clearWidth) + " px");
    w.heading("Settings");
    bool changed = w.slider("Follower count", s.count, 0, 40, 1);
    changed |= w.slider("First ring radius", s.radius, 50, 100, 5, " px");
    changed |= w.slider("Follower spacing", s.spacing, 30, 55, 1, " px");
    changed |= w.slider("Gap angle", s.gap, 55, 125, 5, " deg");
    changed |= w.slider("Leader speed", s.speed, 50, 220, 10, " px/s");
    changed |= w.slider("Test enemies", s.enemies, 0, 10, 1);
    if (changed) sim->apply(s);
    w.checkbox("Show slots and gaps", showSlots);
    w.checkbox("Show follower numbers", showIds);
    if (notice.empty() && sim->followers.size() < s.count) w.note("There is not enough safe space for every follower.", hex("#e8bc66"));
    else if (notice.empty() && sim->enemies.size() < s.enemies) w.note("There is not enough safe space for every enemy.", hex("#e8bc66"));
    else if (notice.empty()) w.note("Allies pass through each other freely. Everyone collides with walls, and enemies collide with everyone.");
    else w.note(notice, hex("#e8bc66"));

    w.beginMap(hex("#1d2631"));
    Canvas& c = w.canvas;
    drawGrid(c, kSceneWidth, kSceneHeight, 30, hex("#ffffff08"));
    for (const auto& r : sim->wallRects()) drawWallRect(w, r);
    const Vec2 p = sim->leader.position;
    const auto& f = sim->formation;
    if (showSlots && f.ringCount) {
      const double outer = s.radius + (f.ringCount - 1) * s.spacing + 24;
      for (double a : {sim->axis, sim->axis + kPi}) {
        c.wedge(p, outer, a - f.gap / 2, a + f.gap / 2, hex("#e8bc6610"));
        for (double e : {a - f.gap / 2, a + f.gap / 2}) c.dashedLine(hex("#e8bc6650"), 1, p, polar(p, e, outer), 4, 5);
        for (int n = 0; n < f.ringCount; n++)
          c.arc(p, s.radius + n * s.spacing, a + f.gap / 2, a + kPi - f.gap / 2, hex("#a5bcbe55"), 1, true);
      }
      for (const auto& t : sim->targets) {
        if (!t.target) {
          c.circle(t.base, 5, kNone, hex("#e8bc66aa"), 1.5);
          continue;
        }
        c.arc(*t.target, kFollowerRadius + 2, 0, kTau, hex("#9edeb682"), 1.2, true);
        if (distance(*t.target, t.base) > 1) c.circle(t.base, 4, kNone, hex("#e8bc6666"));
      }
    }
    for (const auto& e : sim->enemies) {
      c.circle(e.position, e.radius + 3, hex("#ee857d15"), hex("#ee857d60"));
      c.circle(e.position, e.radius, hex("#ee857d"), hex("#fbd4cf"), 1.5);
      c.text("E", e.position.x, e.position.y - 5, 10, hex("#5a2020"), Align::Centre);
    }
    const Vec2 t = sim->leader.target;
    if (distance(t, p) > 3) {
      c.circle(t, 12, kNone, hex("#e8bc66"), 2);
      c.line(hex("#e8bc66"), 1, {t.x - 15, t.y, t.x + 15, t.y});
      c.line(hex("#e8bc66"), 1, {t.x, t.y - 15, t.x, t.y + 15});
    }
    int id = 1;
    for (const auto& u : sim->followers) {
      c.circle(u.position, u.radius, hex("#70d6a8"), hex("#c9f4dc"), 1.1);
      if (showIds) c.text(std::to_string(id), u.position.x, u.position.y - 5, 10, hex("#13352a"), Align::Centre);
      id++;
    }
    c.circle(p, kLeaderRadius + 5, hex("#77b4fa25"), hex("#77b4fa70"), 1.2);
    c.circle(p, kLeaderRadius, hex("#77b4fa"), hex("#dcebff"), 2);
    const double a = sim->leader.heading().value_or(sim->axis);
    c.poly(hex("#153e67"), std::vector<Vec2>{polar(p, a, 11), polar(p, a + 2.4, 5), polar(p, a - 2.4, 5)});
    w.endMap();
    w.legend(hex("#77b4fa"), "Leader");
    w.legend(hex("#70d6a8"), "Follower");
    w.legend(hex("#ee857d"), "Test enemy");
    w.legend(hex("#e8bc66"), "Gap");
    w.legend(kNone, "Shift + click: place the leader");
  });
}
