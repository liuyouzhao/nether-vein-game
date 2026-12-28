#include "dusk-vault/sounds.h"

namespace nv::vault {
namespace {

enum class Shape { Saw, Sine, Triangle };
struct Tone {
  double from, to, seconds;
  Shape shape;
};
// In the order of the Sound enum.
constexpr Tone kTones[] = {
    {460, 60, 0.31, Shape::Saw},       {1120, 370, 0.46, Shape::Sine}, {126, 34, 0.21, Shape::Triangle},
    {350, 58, 0.14, Shape::Triangle},  {480, 970, 0.26, Shape::Sine},  {172, 42, 0.27, Shape::Triangle},
    {720, 300, 0.12, Shape::Sine},     {1500, 90, 0.22, Shape::Saw}};

double sample(Shape shape, double phase) {
  const double p = phase - std::floor(phase);
  if (shape == Shape::Sine) return std::sin(p * kTau);
  if (shape == Shape::Saw) return 2 * p - 1;
  return 1 - 4 * std::abs(p - 0.5);
}

}  // namespace

void Sounds::load() {
  InitAudioDevice();
  ready_ = IsAudioDeviceReady();
  if (!ready_) return;
  constexpr int kRate = 44100;
  for (std::size_t i = 0; i < sounds_.size(); i++) {
    const Tone& t = kTones[i];
    std::vector<short> data(static_cast<std::size_t>(t.seconds * kRate));
    double phase = 0;
    for (std::size_t k = 0; k < data.size(); k++) {
      const double time = static_cast<double>(k) / kRate, share = time / t.seconds;
      phase += t.from * std::pow(t.to / t.from, share) / kRate;
      // Fast attack, then an exponential fade.
      const double gain = 0.062 * std::min(1.0, time / 0.012) * std::pow(0.0016, share);
      data[k] = static_cast<short>(sample(t.shape, phase) * gain * 32767);
    }
    Wave w{static_cast<unsigned>(data.size()), kRate, 16, 1, data.data()};
    sounds_[i] = LoadSoundFromWave(w);
  }
}

void Sounds::unload() {
  if (!ready_) return;
  for (auto& s : sounds_) UnloadSound(s);
  CloseAudioDevice();
  ready_ = false;
}

void Sounds::play(Sound s) {
  if (ready_ && enabled) PlaySound(sounds_[static_cast<std::size_t>(s)]);
}

}  // namespace nv::vault
