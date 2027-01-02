# One library per architecture module. World and Combat never link raylib.
add_library(nv_options INTERFACE)
target_include_directories(nv_options INTERFACE ${CMAKE_CURRENT_SOURCE_DIR})
if(NOT MSVC)
  # No fused multiply-add, so results differ less between processors.
  target_compile_options(nv_options INTERFACE -Wall -Wextra -ffp-contract=off)
endif()

add_library(nv_world STATIC
  world-system/geometry.cpp
  world-system/dungeon-generation.cpp
  world-system/movement-collision.cpp
  world-system/spatial-hash.cpp
  world-system/line-of-sight.cpp
  world-system/formation.cpp
  world-system/projectile-area-mask.cpp)
target_link_libraries(nv_world PUBLIC nv_options)

add_library(nv_combat STATIC
  combat-system/unit-attributes.cpp
  combat-system/damage-resolution.cpp
  combat-system/combatant.cpp
  combat-system/hit-buffs.cpp
  combat-system/deduction-stack.cpp
  combat-system/physical-attack.cpp
  combat-system/attack-cycle.cpp
  combat-system/buff-debuff.cpp
  combat-system/skill-execution.cpp
  combat-system/npc-combat-ai.cpp)
target_link_libraries(nv_combat PUBLIC nv_world)

# What to draw for a character, and the poses. It needs no window.
add_library(nv_figure STATIC
  rendering-layer/animations.cpp
  rendering-layer/equipment.cpp
  rendering-layer/paper-doll.cpp
  rendering-layer/test-characters.cpp
  rendering-layer/greybox/poses.cpp)
target_link_libraries(nv_figure PUBLIC nv_combat)

# The Paper Doll with finished sheets, up to the finished picture of a figure. It needs no window either.
add_library(nv_paper_doll STATIC
  rendering-layer/paper-doll/json.cpp
  rendering-layer/paper-doll/tint.cpp
  rendering-layer/paper-doll/animations.cpp
  rendering-layer/paper-doll/equipment.cpp
  rendering-layer/paper-doll/hidden-parts.cpp
  rendering-layer/paper-doll/draw-order.cpp
  rendering-layer/paper-doll/choices.cpp
  rendering-layer/paper-doll/figure.cpp
  rendering-layer/paper-doll/paper-doll.cpp
  rendering-layer/paper-doll/character.cpp
  rendering-layer/paper-doll/character-editor.cpp
  rendering-layer/paper-doll/sheet-index.cpp
  rendering-layer/paper-doll/sheet-list.cpp
  rendering-layer/paper-doll/picture.cpp
  rendering-layer/paper-doll/holes.cpp
  rendering-layer/paper-doll/sheet-store.cpp
  rendering-layer/paper-doll/figure-assembler.cpp)
find_package(Threads REQUIRED)
target_link_libraries(nv_paper_doll PUBLIC nv_combat Threads::Threads)

add_library(nv_render STATIC
  game-loop/input.cpp
  rendering-layer/canvas.cpp
  rendering-layer/map.cpp
  rendering-layer/lighting.cpp
  rendering-layer/enemy-figure.cpp
  rendering-layer/greybox/greybox-figure.cpp
  rendering-layer/greybox/art.cpp
  rendering-layer/greybox/figure-pictures.cpp
  rendering-layer/greybox/greybox-adapter.cpp
  rendering-layer/paper-doll/sheet-adapter.cpp
  rendering-layer/ui.cpp
  rendering-layer/vfx.cpp)
target_link_libraries(nv_render PUBLIC nv_figure nv_paper_doll raylib)

add_library(nv_demo STATIC demos/demo-window.cpp)
target_link_libraries(nv_demo PUBLIC nv_render)

foreach(demo dfs-dungeon-generator spatial-hash line-of-sight
             reactive-steering follower-formation magic-particle paper-doll)
  add_executable(${demo} demos/${demo}/main.cpp)
  target_link_libraries(${demo} PRIVATE nv_demo)
endforeach()

add_executable(paper-doll-viewer
  demos/paper-doll-viewer/main.cpp
  demos/paper-doll-viewer/picker.cpp
  demos/paper-doll-viewer/character-panel.cpp
  demos/paper-doll-viewer/stage.cpp
  demos/paper-doll-viewer/viewer.cpp)
target_link_libraries(paper-doll-viewer PRIVATE nv_render)
target_compile_definitions(paper-doll-viewer PRIVATE NV_PROJECT_DIR="${PROJECT_SOURCE_DIR}")

# The simulation is separate from the window, so the tests can run it.
add_library(nv_vault STATIC
  dusk-vault/unit.cpp
  dusk-vault/demo-units.cpp
  dusk-vault/level.cpp
  dusk-vault/combat.cpp
  dusk-vault/actions.cpp
  dusk-vault/game.cpp)
target_link_libraries(nv_vault PUBLIC nv_combat)

add_library(nv_vault_view STATIC
  dusk-vault/presentation.cpp
  dusk-vault/party-figures.cpp
  dusk-vault/paper-doll-test.cpp
  dusk-vault/hud.cpp
  dusk-vault/panels.cpp
  dusk-vault/skill-icons.cpp
  dusk-vault/sounds.cpp)
target_link_libraries(nv_vault_view PUBLIC nv_vault nv_render)
add_executable(dusk-vault dusk-vault/main.cpp)
target_link_libraries(dusk-vault PRIVATE nv_vault_view)
