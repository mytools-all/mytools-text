import test from "node:test";
import assert from "node:assert/strict";
import { regexMatches, regexReplace, swapSlash, swapUnderscoreSpace, windowsToLinux } from "./logic.mjs";

test("互换下划线和空格", () => assert.equal(swapUnderscoreSpace("a_b c"), "a b_c"));
test("互换两种斜杠", () => assert.equal(swapSlash("C:\\work/foo"), "C:/work\\foo"));
test("Windows 路径转 WSL Linux 路径", () => assert.equal(windowsToLinux("C:\\Users\\demo\\file.txt"), "/mnt/c/Users/demo/file.txt"));
test("保留多行并转换 UNC 路径", () => assert.equal(windowsToLinux("D:/work\n\\\\server\\share"), "/mnt/d/work\n//server/share"));
test("正则替换和匹配", () => {
  assert.equal(regexReplace("One one", "one", "X", "gi"), "X X");
  assert.deepEqual(regexMatches("a1 b2", "\\w\\d"), ["a1", "b2"]);
});
test("拒绝空正则", () => assert.throws(() => regexReplace("x", "", "y"), /请输入正则/));
