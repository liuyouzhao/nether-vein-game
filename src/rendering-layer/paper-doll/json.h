// A small JSON value: enough for the rules of the Paper Doll and for saved
// characters. Objects keep the order of their members, so a file that is loaded
// and saved again stays the same.
#pragma once
#include <cstddef>
#include <filesystem>
#include <string>
#include <string_view>
#include <utility>
#include <variant>
#include <vector>

namespace nv::paperdoll {

class Json {
 public:
  using Member = std::pair<std::string, Json>;  // Its name and its value.
  using Array = std::vector<Json>;
  using Object = std::vector<Member>;

  Json() = default;
  Json(bool value) : value_(value) {}
  Json(int value) : value_(static_cast<double>(value)) {}
  Json(double value) : value_(value) {}
  Json(const char* value) : value_(std::string(value)) {}
  Json(std::string_view value) : value_(std::string(value)) {}
  Json(std::string value) : value_(std::move(value)) {}
  Json(Array value) : value_(std::move(value)) {}
  Json(Object value) : value_(std::move(value)) {}

  // Both throw std::runtime_error, with the place of the mistake.
  static Json parse(std::string_view text);
  static Json load(const std::filesystem::path& file);

  bool isNull() const { return std::holds_alternative<std::nullptr_t>(value_); }
  bool isText() const { return std::holds_alternative<std::string>(value_); }
  bool isObject() const { return std::holds_alternative<Object>(value_); }

  // These throw when the value is of another kind.
  bool truth() const;
  double number() const;
  int integer() const { return static_cast<int>(number()); }
  const std::string& text() const;
  const Array& array() const;
  const Object& object() const;
  std::vector<std::string> texts() const;  // An array of texts.

  // The member of an object, or nothing when it is not there.
  const Json* find(std::string_view name) const;
  // The same, but throws when it is not there.
  const Json& at(std::string_view name) const;
  // The same, with a value to use when it is not there.
  bool truthOr(std::string_view name, bool other) const;
  std::string textOr(std::string_view name, std::string_view other) const;

  // As text in many lines, with two spaces for each level.
  std::string write(int level = 0) const;

 private:
  std::variant<std::nullptr_t, bool, double, std::string, Array, Object> value_ = nullptr;
};

}  // namespace nv::paperdoll
