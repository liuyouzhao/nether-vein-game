#include <map>
#include <optional>
#include <random>

#include "combat-system/skill-execution.h"
#include "demos/demo-window.h"
#include "rendering-layer/vfx.h"
using namespace nv;

namespace {
constexpr double W = 840, H = 560, T = 28;
constexpr int kDrop = 0, kBurst = 1;
const std::vector<Rect> kWalls{{392, 28, 56, 280}, {448, 308, 224, 56}, {168, 392, 140, 56}, {672, 112, 56, 112}};
const Vec2 kCaster{112, 252};
const std::vector<Body> kUnits{
    {1, {252, 196}, 13, Faction::Ally},  {2, {240, 308}, 13, Faction::Ally},
    {3, {336, 252}, 15, Faction::Enemy}, {4, {522, 178}, 15, Faction::Enemy},
    {5, {588, 420}, 15, Faction::Enemy}, {6, {756, 392}, 15, Faction::Enemy}};
enum Mode { Blizzard, FireRain, Fireball, Lightning };
}  // namespace

int main() {
  DemoWindow w("Magic Particle Lab", "Click the map to cast. Visual particles and damage logic are separate.", W, H);
  OccupancyGrid grid(30, 20, 0);
  for (const auto& r : kWalls)
    for (int y = 0; y < 20; y++)
      for (int x = 0; x < 30; x++)
        if (x * T < r.x + r.w && (x + 1) * T > r.x && y * T < r.y + r.h && (y + 1) * T > r.y) grid.set(x, y, 1);
  const GridObstacles walls(grid, T);
  std::mt19937 engine{std::random_device{}()};
  const auto random = [&](double a, double b) { return std::uniform_real_distribution<>(a, b)(engine); };

  Mode mode = Blizzard;
  double radius = 145, density = 90, speed = 500;
  bool useSight = false, showMask = true, running = true;
  Vec2 centre{350, 280};
  AreaSpell area;
  ParticlePool particles;
  std::vector<Projectile> projectiles;
  struct Beam {
    BeamResult path;
    double life;
  };
  std::optional<Beam> beam;
  std::map<int, double> flash;
  int hits = 0, wallHits = 0;
  double emit = 0;

  const auto isArea = [&] { return mode == Blizzard || mode == FireRain; };
  const auto refreshArea = [&] {
    const SightTest sight = [&](Vec2 a, Vec2 b) { return !firstWall(walls, a, b); };
    area = {makeAreaMask(grid, T, centre, radius, useSight ? sight : nullptr), 1e18, 0.75, 0.75};
    particles.clear();
    emit = 0;
  };
  const auto burst = [&](Vec2 p, const char* color, int n) {
    for (int i = 0; i < n; i++)
      particles.spawn({p, polar({0, 0}, random(0, kTau), random(25, 125)), 0, 0, random(0.25, 0.6), random(1.5, 3.5), hex(color), kBurst});
  };
  const auto switchMode = [&](Mode m) {
    mode = m;
    projectiles.clear();
    beam.reset();
    particles.clear();
    if (isArea()) refreshArea();
  };
  const auto cast = [&](Vec2 p) {
    centre = p;
    if (isArea()) return refreshArea();
    const double len = distance(p, kCaster);
    if (len < 1) return;
    if (mode == Fireball) {
      projectiles.push_back({kCaster, (p - kCaster) * (1 / len), speed, 5, 2.5, len});
      return;
    }
    beam = Beam{traceBeam(walls, kCaster, p, kUnits), 0.32};
    if (beam->path.hitWall) {
      wallHits++;
      burst(beam->path.end, "#a9c8ff", 12);
    }
    for (int id : beam->path.targets) {
      hits++;
      flash[id] = 0.3;
      burst(kUnits[id - 1].position, "#bca4ff", 12);
    }
  };
  const auto update = [&](double dt) {
    for (auto& [id, left] : flash) left -= dt;
    if (beam && (beam->life -= dt) <= 0) beam.reset();
    if (isArea()) {
      for (emit += dt * density; emit >= 1; emit--) {
        if (area.area.cells.empty()) continue;
        const auto& cell = area.area.cells[engine() % area.area.cells.size()];
        const Vec2 p = cell.centre + Vec2{random(-T / 2, T / 2), random(-T / 2, T / 2)};
        if (!area.area.contains(p)) continue;
        const bool rain = mode == FireRain;
        particles.spawn({p, {}, random(50, 105), rain ? random(180, 280) : random(80, 145), 1.5,
                         rain ? random(2, 4) : random(1.5, 3.5), hex(rain ? "#ffb057" : "#e6f6ff"), kDrop});
      }
      for (int beats = advanceAreaSpell(area, dt); beats > 0; beats--)
        for (const auto& u : kUnits)
          if (u.faction == Faction::Enemy && area.area.contains(u.position)) hits++, flash[u.id] = 0.22;
    }
    std::erase_if(projectiles, [&](Projectile& p) {
      const auto step = advanceProjectile(p, dt, walls, kUnits);
      if (!step.finished) return false;
      burst(p.position, step.hit ? "#ff9c4b" : "#ee9854", step.hit ? 18 : 7);
      if (step.hit && step.hit->isWall) wallHits++;
      if (step.hit && !step.hit->isWall) hits++, flash[step.hit->unitId] = 0.3;
      return true;
    });
    for (std::size_t i = particles.size(); i-- > 0;) {
      Particle& p = particles.active()[i];
      p.life -= dt;
      p.height -= p.fallSpeed * dt;
      p.position = p.position + p.velocity * dt;
      p.velocity = p.velocity * std::pow(0.6, dt * 8);
      if (p.life <= 0 || (p.kind == kDrop && p.height <= 0)) particles.remove(i);
    }
  };
  refreshArea();

  runWindow("Magic Particle Lab", w.width(), w.height(), [&](double dt) {
    if (running) update(std::min(0.05, dt));
    w.begin();
    const char* names[] = {"Blizzard", "Fire rain", "Fireball", "Lightning beam"};
    for (int i = 0; i < 4; i++)
      if (w.toolButton(names[i], mode == i)) switchMode(static_cast<Mode>(i));
    if (w.toolButton(running ? "Pause" : "Resume")) running = !running;
    if (w.toolButton("Clear")) {
      projectiles.clear(), particles.clear(), flash.clear(), beam.reset();
      hits = wallHits = 0;
    }
    if (w.mapPressed()) cast(w.mapMouse());

    w.heading("Magic");
    w.value("Valid area cells", std::to_string(isArea() ? area.area.cells.size() : 0));
    w.value("Visual particles", std::to_string(particles.size() + projectiles.size()));
    w.value("Enemy hits", std::to_string(hits), hex("#ed7d79"));
    w.value("Stopped by walls", std::to_string(wallHits));
    w.heading("Settings");
    if (w.slider("Area radius", radius, 45, 230, 5, " px")) refreshArea();
    w.slider("Particles per second", density, 10, 180, 10);
    w.slider("Fireball speed", speed, 120, 950, 10, " px/s");
    if (w.checkbox("Walls block the area (LOS)", useSight)) refreshArea();
    w.checkbox("Show the area mask", showMask);
    const char* notes[] = {
        "Blizzard: snow appears only in valid cells. Damage checks run on a fixed beat.",
        "Fire rain: the same area mask. Flames disappear when they land.",
        "Fireball: flies straight, and stops at the first enemy or wall on its way.",
        "Lightning beam: passes through allies and enemies, but stops at walls."};
    w.note(notes[mode]);
    w.note("Enemy hits come from the damage logic, not from single particles. Changing the particle "
           "rate does not change them.");

    w.beginMap(hex("#222d39"));
    Canvas& c = w.canvas;
    drawGrid(c, W, H, T, hex("#ffffff09"));
    if (isArea()) {
      const bool rain = mode == FireRain;
      const Vec2 a = area.area.centre;
      if (showMask) {
        for (const auto& cell : area.area.cells)
          c.rectInCircle({cell.x * T + 1, cell.y * T + 1, T - 2, T - 2}, a, area.area.radius, hex(rain ? "#ff9d4d30" : "#71b3ed35"));
        c.arc(a, area.area.radius, 0, kTau, hex(rain ? "#efae6d" : "#9fcdf9"), 1.5, true);
      }
      c.circle(a, 4, hex(rain ? "#ffcf79" : "#d7efff"));
      for (const auto& p : particles.active()) {
        const double y = p.position.y - p.height * 0.33;
        if (p.kind != kDrop || !area.area.contains({p.position.x, y})) continue;
        c.line(fade(p.color, 0.8), p.size, {p.position.x, y - 7, p.position.x, y});
        c.circle({p.position.x, y}, p.size / 1.7, fade(p.color, 0.8));
      }
    }
    for (const auto& r : kWalls) c.rect(r, hex("#4b5d70"), hex("#8297a9"), 1.7);
    const auto unit = [&](const Body& u, const char* color, const char* label) {
      const bool lit = flash.count(u.id) && flash[u.id] > 0;
      c.circle(u.position, u.radius + 3, hex(lit ? "#fff2aa80" : "#00000028"));
      c.circle(u.position, u.radius, hex(lit ? "#ffe6a0" : color), hex("#e7f0f5"));
      c.text(label, u.position.x, u.position.y - 5, 10, hex("#182735"), Align::Centre);
    };
    unit({0, kCaster, 14, Faction::Ally}, "#7bbaff", "P");
    for (const auto& u : kUnits) unit(u, u.faction == Faction::Ally ? "#6bd4ae" : "#ed7d79", u.faction == Faction::Ally ? "A" : "E");
    for (const auto& p : projectiles) {
      c.glow(p.position.x, p.position.y, 18, hex("#ffbd51"));
      c.circle(p.position, 4.5, hex("#fff5a1"));
    }
    if (beam) {
      const Vec2 e = beam->path.end;
      const double alpha = std::min(1.0, beam->life / 0.18);
      for (auto [color, width] : {std::pair{"#9a84ff55", 16}, {"#ae9dff", 6}, {"#f4edff", 2}})
        c.line(fade(hex(color), alpha), width, {kCaster.x, kCaster.y, e.x, e.y});
    }
    for (const auto& p : particles.active())
      if (p.kind == kBurst) c.circle(p.position, p.size, fade(p.color, p.life / 0.3));
    w.endMap();
    w.legend(hex("#7bbaff"), "Caster");
    w.legend(hex("#6bd4ae"), "Ally");
    w.legend(hex("#ed7d79"), "Enemy");
    w.legend(hex("#647484"), "Wall");
    w.legend(hex("#94b9e9"), "Valid area");
  });
}
