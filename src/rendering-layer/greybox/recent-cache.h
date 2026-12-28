// A cache with a size limit. When it is full, it drops what was not used for the
// longest time.
#pragma once
#include <cstddef>
#include <functional>
#include <list>
#include <unordered_map>

namespace nv {

template <class Key, class Value, class Hash = std::hash<Key>>
class RecentCache {
 public:
  using Drop = std::function<void(Value&)>;
  RecentCache(std::size_t limit, Drop drop) : limit_(limit), drop_(std::move(drop)) {}

  // Null when the key is not in the cache.
  Value* find(const Key& key) {
    const auto found = index_.find(key);
    if (found == index_.end()) return nullptr;
    entries_.splice(entries_.begin(), entries_, found->second);
    return &found->second->value;
  }
  // The key must be new. The newest entry always stays, even above the limit.
  Value& add(const Key& key, Value value, std::size_t size) {
    entries_.push_front({key, std::move(value), size});
    index_.emplace(key, entries_.begin());
    size_ += size;
    while (size_ > limit_ && entries_.size() > 1) dropLast();
    return entries_.front().value;
  }
  void clear() {
    while (!entries_.empty()) dropLast();
  }
  std::size_t count() const { return entries_.size(); }
  std::size_t size() const { return size_; }

 private:
  struct Entry {
    Key key;
    Value value;
    std::size_t size;
  };
  void dropLast() {
    Entry& last = entries_.back();
    drop_(last.value);
    size_ -= last.size;
    index_.erase(last.key);
    entries_.pop_back();
  }

  std::size_t limit_, size_ = 0;
  Drop drop_;
  std::list<Entry> entries_;  // The last used entry comes first.
  std::unordered_map<Key, typename std::list<Entry>::iterator, Hash> index_;
};

}  // namespace nv
