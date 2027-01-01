// Loads sheets from their files, in the background. Unpacked sheets are large. So
// only the last used ones are kept, and the others are loaded again.
#pragma once
#include <condition_variable>
#include <deque>
#include <filesystem>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_set>
#include <vector>

#include "rendering-layer/paper-doll/picture.h"
#include "rendering-layer/recent-cache.h"

namespace nv::paperdoll {

class SheetStore {
 public:
  // Makes a picture from a file, in any thread. Throws when it cannot.
  using Unpack = std::function<Picture(const std::filesystem::path&)>;

  SheetStore(std::filesystem::path folder, Unpack unpack, int threads = 4);
  ~SheetStore();
  SheetStore(const SheetStore&) = delete;
  SheetStore& operator=(const SheetStore&) = delete;

  // A sheet of one size, or nothing while it is not loaded. Asking for it also loads it.
  std::shared_ptr<const Picture> find(int size, const std::string& name);
  // Waits until everything that was asked for is loaded.
  void wait();
  // What went wrong last. Empty when all is well. Such a sheet is tried again the next time.
  std::string error() const;

 private:
  void work();
  Picture load(const std::string& file) const;  // Tries a few times.

  static constexpr std::size_t kMemoryLimit = std::size_t{768} * 1024 * 1024;

  const std::filesystem::path folder_;
  const Unpack unpack_;
  mutable std::mutex mutex_;
  std::condition_variable hasWork_, isIdle_;
  RecentCache<std::string, std::shared_ptr<const Picture>> sheets_{kMemoryLimit, [](auto&) {}};
  std::deque<std::string> waiting_;            // Files, in the order in which they were asked for.
  std::unordered_set<std::string> onTheWay_;  // Waiting ones, and those that are being loaded.
  std::string error_;
  bool stop_ = false;
  std::vector<std::thread> threads_;
};

}  // namespace nv::paperdoll
