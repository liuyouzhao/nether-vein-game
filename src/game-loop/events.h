// Events. See docs/modules/game-loop/events.md
#pragma once
#include <utility>
#include <vector>

namespace nv {

// The simulation pushes events in order, and the presentation layer drains
// them after the simulation steps of a frame.
template <class Event>
class EventQueue {
 public:
  void push(Event event) { events_.push_back(std::move(event)); }
  template <class Handler>
  void drain(Handler&& handle) {
    for (auto& e : std::exchange(events_, {})) handle(e);
  }
  bool empty() const { return events_.empty(); }

 private:
  std::vector<Event> events_;
};

}  // namespace nv
