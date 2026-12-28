// Short synthesised sounds, as in the HTML demo. The architecture has no sound
// subsystem yet, so this stays inside the demo.
#pragma once
#include <raylib.h>

#include <array>

#include "dusk-vault/game.h"

namespace nv::vault {

class Sounds {
 public:
  void load();
  void unload();
  void play(Sound s);
  bool enabled = true;

 private:
  std::array<::Sound, 8> sounds_{};
  bool ready_ = false;
};

}  // namespace nv::vault
