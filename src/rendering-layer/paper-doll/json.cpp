#include "rendering-layer/paper-doll/json.h"

#include <algorithm>
#include <charconv>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iterator>
#include <stdexcept>

namespace nv::paperdoll {
namespace {

class Parser {
 public:
  explicit Parser(std::string_view text) : text_(text) {}

  Json document() {
    Json result = value();
    skipSpace();
    if (at_ != text_.size()) fail("Something comes after the end");
    return result;
  }

 private:
  [[noreturn]] void fail(const std::string& why) const {
    throw std::runtime_error("JSON: " + why + " at character " + std::to_string(at_ + 1));
  }
  void skipSpace() {
    while (at_ < text_.size() && std::string_view(" \t\r\n").find(text_[at_]) != std::string_view::npos) at_++;
  }
  char peek() {
    skipSpace();
    if (at_ == text_.size()) fail("It ends too early");
    return text_[at_];
  }
  bool take(char c) {
    if (peek() != c) return false;
    at_++;
    return true;
  }
  void need(char c) {
    if (!take(c)) fail(std::string("Missing ") + c);
  }
  bool takeWord(std::string_view word) {
    if (text_.substr(at_, word.size()) != word) return false;
    at_ += word.size();
    return true;
  }

  Json value() {
    switch (peek()) {
      case '{': return object();
      case '[': return array();
      case '"': return string();
      default: break;
    }
    if (takeWord("null")) return {};
    if (takeWord("true")) return true;
    if (takeWord("false")) return false;
    return number();
  }
  Json object() {
    Json::Object members;
    need('{');
    if (take('}')) return members;
    do {
      if (peek() != '"') fail("Missing name");
      std::string name = string();
      need(':');
      members.push_back({std::move(name), value()});
    } while (take(','));
    need('}');
    return members;
  }
  Json array() {
    Json::Array items;
    need('[');
    if (take(']')) return items;
    do items.push_back(value());
    while (take(','));
    need(']');
    return items;
  }
  Json number() {
    const std::size_t end = std::min(text_.find_first_not_of("+-.0123456789eE", at_), text_.size());
    const std::string digits(text_.substr(at_, end - at_));
    char* stop = nullptr;
    const double result = std::strtod(digits.c_str(), &stop);
    if (digits.empty() || *stop != '\0') fail("Unknown value");
    at_ = end;
    return result;
  }
  std::string string() {
    need('"');
    std::string out;
    while (true) {
      if (at_ == text_.size()) fail("A text has no end");
      const char c = text_[at_++];
      if (c == '"') return out;
      if (c == '\\') out += escaped();
      else out += c;
    }
  }
  std::string escaped() {
    if (at_ == text_.size()) fail("A text has no end");
    switch (const char c = text_[at_++]) {
      case 'n': return "\n";
      case 't': return "\t";
      case 'r': return "\r";
      case 'b': return "\b";
      case 'f': return "\f";
      case 'u': return utf8(codePoint());
      case '"':
      case '\\':
      case '/': return std::string(1, c);
      default: fail("Unknown sign after \\");
    }
  }
  unsigned fourDigits() {
    unsigned code = 0;
    const char* from = text_.data() + at_;
    if (at_ + 4 > text_.size() || std::from_chars(from, from + 4, code, 16).ptr != from + 4) fail("Wrong \\u");
    at_ += 4;
    return code;
  }
  // Signs beyond the first 65536 are written as two halves.
  unsigned codePoint() {
    const unsigned high = fourDigits();
    if (high < 0xd800 || high > 0xdbff) return high;
    if (!takeWord("\\u")) fail("Half a sign");
    return 0x10000 + ((high - 0xd800) << 10) + (fourDigits() - 0xdc00);
  }
  static std::string utf8(unsigned code) {
    const auto tail = [&](int shift) { return static_cast<char>(0x80 | ((code >> shift) & 0x3f)); };
    if (code < 0x80) return {static_cast<char>(code)};
    if (code < 0x800) return {static_cast<char>(0xc0 | (code >> 6)), tail(0)};
    if (code < 0x10000) return {static_cast<char>(0xe0 | (code >> 12)), tail(6), tail(0)};
    return {static_cast<char>(0xf0 | (code >> 18)), tail(12), tail(6), tail(0)};
  }

  std::string_view text_;
  std::size_t at_ = 0;
};

std::string inQuotes(std::string_view text) {
  std::string out = "\"";
  for (const char c : text) {
    if (c == '"' || c == '\\') out += std::string("\\") + c;
    else if (c == '\n') out += "\\n";
    else if (c == '\t') out += "\\t";
    else if (static_cast<unsigned char>(c) < 0x20) {
      char code[8];
      std::snprintf(code, sizeof code, "\\u%04x", c);
      out += code;
    } else out += c;
  }
  return out + "\"";
}

std::string written(double number) {
  char text[32];
  // The shortest text that gives the same number again.
  for (int digits = 1; digits <= 17; digits++) {
    std::snprintf(text, sizeof text, "%.*g", digits, number);
    if (std::strtod(text, nullptr) == number) break;
  }
  return text;
}

template <class T, class Value>
const T& as(const Value& value, const char* kind) {
  if (const T* found = std::get_if<T>(&value)) return *found;
  throw std::runtime_error(std::string("JSON: This is not ") + kind);
}

}  // namespace

Json Json::parse(std::string_view text) { return Parser(text).document(); }

Json Json::load(const std::filesystem::path& file) {
  std::ifstream in(file, std::ios::binary);
  if (!in) throw std::runtime_error("Cannot open " + file.string());
  const std::string text{std::istreambuf_iterator<char>(in), {}};
  try {
    return parse(text);
  } catch (const std::runtime_error& error) {
    throw std::runtime_error(file.string() + ": " + error.what());
  }
}

bool Json::truth() const { return as<bool>(value_, "true or false"); }
double Json::number() const { return as<double>(value_, "a number"); }
const std::string& Json::text() const { return as<std::string>(value_, "a text"); }
const Json::Array& Json::array() const { return as<Array>(value_, "an array"); }
const Json::Object& Json::object() const { return as<Object>(value_, "an object"); }

std::vector<std::string> Json::texts() const {
  std::vector<std::string> out;
  for (const Json& item : array()) out.push_back(item.text());
  return out;
}

const Json* Json::find(std::string_view name) const {
  for (const auto& [own, value] : object())
    if (own == name) return &value;
  return nullptr;
}

const Json& Json::at(std::string_view name) const {
  if (const Json* found = find(name)) return *found;
  throw std::runtime_error("JSON: Missing " + std::string(name));
}

bool Json::truthOr(std::string_view name, bool other) const {
  const Json* found = find(name);
  return found ? found->truth() : other;
}

std::string Json::textOr(std::string_view name, std::string_view other) const {
  const Json* found = find(name);
  return found ? found->text() : std::string(other);
}

std::string Json::write(int level) const {
  const std::string inner(2 * (level + 1), ' '), outer(2 * level, ' ');
  // One line for each item, between two brackets.
  const auto block = [&](char open, const auto& items, const auto& line, char close) {
    std::string out(1, open);
    for (std::size_t i = 0; i < items.size(); i++) out += (i ? ",\n" : "\n") + inner + line(items[i]);
    return out + (items.empty() ? "" : "\n" + outer) + close;
  };
  if (isNull()) return "null";
  if (const bool* truth = std::get_if<bool>(&value_)) return *truth ? "true" : "false";
  if (const double* number = std::get_if<double>(&value_)) return written(*number);
  if (const std::string* text = std::get_if<std::string>(&value_)) return inQuotes(*text);
  if (const Array* items = std::get_if<Array>(&value_))
    return block('[', *items, [&](const Json& item) { return item.write(level + 1); }, ']');
  return block('{', object(), [&](const Member& m) { return inQuotes(m.first) + ": " + m.second.write(level + 1); }, '}');
}

}  // namespace nv::paperdoll
