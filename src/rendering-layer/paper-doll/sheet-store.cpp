#include "rendering-layer/paper-doll/sheet-store.h"

#include <chrono>
#include <exception>

namespace nv::paperdoll {

SheetStore::SheetStore(std::filesystem::path folder, Unpack unpack, int threads) : folder_(std::move(folder)), unpack_(std::move(unpack)) {
  for (int i = 0; i < threads; i++) threads_.emplace_back([this] { work(); });
}

SheetStore::~SheetStore() {
  {
    const std::lock_guard lock(mutex_);
    stop_ = true;
  }
  hasWork_.notify_all();
  for (std::thread& thread : threads_) thread.join();
}

std::shared_ptr<const Picture> SheetStore::find(int size, const std::string& name) {
  std::string file = std::to_string(size) + "/" + name + ".png";
  const std::lock_guard lock(mutex_);
  if (const auto* found = sheets_.find(file)) return *found;
  if (onTheWay_.insert(file).second) {
    waiting_.push_back(std::move(file));
    hasWork_.notify_one();
  }
  return nullptr;
}

void SheetStore::wait() {
  std::unique_lock lock(mutex_);
  isIdle_.wait(lock, [this] { return onTheWay_.empty(); });
}

std::string SheetStore::error() const {
  const std::lock_guard lock(mutex_);
  return error_;
}

void SheetStore::work() {
  std::unique_lock lock(mutex_);
  while (true) {
    hasWork_.wait(lock, [this] { return stop_ || !waiting_.empty(); });
    if (stop_) return;
    const std::string file = std::move(waiting_.front());
    waiting_.pop_front();

    // The others go on while this thread unpacks its file.
    lock.unlock();
    std::shared_ptr<const Picture> sheet;
    std::string error;
    try {
      sheet = std::make_shared<const Picture>(load(file));
    } catch (const std::exception& e) {
      error = e.what();
    }
    lock.lock();

    if (sheet) sheets_.add(file, sheet, sheet->bytes());
    error_ = error;
    onTheWay_.erase(file);
    if (onTheWay_.empty()) isIdle_.notify_all();
  }
}

Picture SheetStore::load(const std::string& file) const {
  using namespace std::chrono_literals;
  for (const auto pause : {200ms, 800ms}) {
    try {
      return unpack_(folder_ / file);
    } catch (const std::exception&) {
      std::this_thread::sleep_for(pause);
    }
  }
  return unpack_(folder_ / file);
}

}  // namespace nv::paperdoll
