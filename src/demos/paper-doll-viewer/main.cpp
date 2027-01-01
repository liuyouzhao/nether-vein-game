// Paper Doll Viewer. Without words it begins with a knight:
//
//   paper-doll-viewer [file of a character] [Animation, such as run]
#include <cstdio>

#include "viewer.h"

int main(int count, char** words) {
  try {
    nv::paperdoll::Viewer viewer(NV_PROJECT_DIR);
    if (count > 1) viewer.load(words[1]);
    if (count > 2) viewer.choose(nv::paperdoll::fromId<nv::paperdoll::Animation>(words[2]));
    nv::runWindow("Paper Doll Viewer", 1400, 900, [&](double seconds) { viewer.frame(seconds); }, nullptr, [&] { viewer.unload(); });
  } catch (const std::exception& error) {
    std::fprintf(stderr, "%s\nThe sheets are made with: node demos/tools/make-sheets.mjs\n", error.what());
    return 1;
  }
}
