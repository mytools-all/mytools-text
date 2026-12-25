import { regexMatches, regexReplace, windowsToLinux, linuxToWindows } from "./logic.mjs";

const $ = (id) => document.getElementById(id);
const source = $("source");
const result = $("result");
const autoRead = $("auto-read");
const autoWrite = $("auto-write");
const save = $("save-settings");
const settingsKey = "text.settings.v1";
let settings = { autoRead: false, autoWrite: false };
let running = false;

function setStatus(message, error = false) {
  $("status").textContent = message;
  $("status").dataset.error = String(error);
}

function call(capability, args) {
  if (!window.mytools) throw new Error("请在 MyTools 中打开文本助手");
  return window.mytools.call(capability, args);
}

function setSettingsBusy(busy) {
  autoRead.disabled = busy;
  autoWrite.disabled = busy;
  save.disabled = busy;
}

async function restoreSettings() {
  try {
    const value = await call("storage.get", { key: settingsKey });
    settings = { autoRead: value?.autoRead === true, autoWrite: value?.autoWrite === true };
    autoRead.checked = settings.autoRead;
    autoWrite.checked = settings.autoWrite;
  } catch (error) {
    setStatus("无法读取设置：" + (error.message || String(error)), true);
  } finally {
    setSettingsBusy(false);
  }
}

save.onclick = async () => {
  const value = { autoRead: autoRead.checked, autoWrite: autoWrite.checked };
  setSettingsBusy(true);
  try {
    await call("storage.set", { key: settingsKey, value });
    settings = value;
    setStatus("设置已保存");
  } catch (error) {
    setStatus("保存设置失败：" + (error.message || String(error)), true);
  } finally {
    setSettingsBusy(false);
  }
};

function refreshCounts() {
  for (const editor of [source, result]) {
    const value = editor.value;
    const lines = value ? value.split("\n").length : 0;
    $(editor.id + "-count").textContent = lines + " 行 · " + [...value].length + " 字符";
  }
  $("use-result").disabled = !result.value;
  $("copy-result").disabled = !result.value;
}

async function apply(name, transform) {
  if (running) return;
  running = true;
  const { autoRead, autoWrite } = settings;
  try {
    if (autoRead) {
      const clip = await call("clipboard.read");
      if (typeof clip?.text === "string") source.value = clip.text;
    }
    result.value = transform(source.value);
    refreshCounts();
    if (autoWrite) {
      try {
        await call("clipboard.write", { text: result.value });
      } catch (error) {
        setStatus(name + "完成，自动复制失败：" + (error.message || String(error)), true);
        return;
      }
    }
    setStatus(name + "完成");
  } catch (error) {
    refreshCounts();
    setStatus(error.message || String(error), true);
  } finally {
    running = false;
  }
}

const conversions = {
  space: { labels: ["空格", "下划线"], transforms: [v => v.replace(/ /g, "_"), v => v.replace(/_/g, " ")] },
  slash: { labels: ["反斜杠", "斜杠"], transforms: [v => v.replace(/\\/g, "/"), v => v.replace(/\//g, "\\")] },
  path: { labels: ["Windows", "Linux"], transforms: [windowsToLinux, linuxToWindows] },
};
for (const toggle of document.querySelectorAll("[data-switch]")) {
  const button = toggle.parentElement.querySelector("[data-transform]");
  const { labels, transforms } = conversions[toggle.dataset.switch];
  let reversed = false;
  toggle.onclick = () => {
    reversed = !reversed;
    const index = Number(reversed);
    button.textContent = labels[index] + " → " + labels[1 - index];
  };
  button.onclick = () => apply(button.textContent, transforms[Number(reversed)]);
}

const textActions = {
  "trim-lines": value => value.split("\n").map(line => line.trim()).join("\n"),
  "remove-empty": value => value.split("\n").filter(line => line.trim()).join("\n"),
  deduplicate: value => [...new Set(value.split("\n"))].join("\n"),
  uppercase: value => value.toUpperCase(),
  lowercase: value => value.toLowerCase(),
};
const action = $("text-action");
action.onchange = () => { $("run-action").disabled = !action.value; };
$("run-action").onclick = () => {
  const transform = textActions[action.value];
  if (transform) void apply(action.selectedOptions[0].textContent, transform);
};

function showPage(name) {
  const editing = name === "editor";
  $("editor-page").hidden = !editing;
  $("editor-tools").hidden = !editing;
  $("settings-page").hidden = editing;
  $("editor-nav").setAttribute("aria-pressed", String(editing));
  $("settings-nav").setAttribute("aria-pressed", String(!editing));
  if (!editing && !window.mytools) setStatus("请在 MyTools 中保存设置");
}

$("editor-nav").onclick = () => showPage("editor");
$("settings-nav").onclick = () => showPage("settings");
$("regex-replace").onclick = () => {
  const { value: pattern } = $("pattern");
  const { value: replacement } = $("replacement");
  const { value: flags } = $("flags");
  return apply("正则替换", value => regexReplace(value, pattern, replacement, flags));
};
$("regex-find").onclick = () => {
  const { value: pattern } = $("pattern");
  const { value: flags } = $("flags");
  return apply("查找匹配", value => regexMatches(value, pattern, flags).join("\n"));
};

$("sample").onclick = () => {
  source.value = "C:\\Users\\MyTools\\hello_world.txt\nD:/work/my_project/main.rs";
  result.value = windowsToLinux(source.value);
  refreshCounts();
  setStatus("已载入示例");
};
$("clear").onclick = () => {
  source.value = "";
  result.value = "";
  refreshCounts();
  setStatus("");
};
$("use-result").onclick = () => {
  if (!result.value) return;
  source.value = result.value;
  refreshCounts();
  source.focus();
  setStatus("已将结果填入原始文本");
};
$("copy-result").onclick = async () => {
  if (!result.value) return;
  try {
    await call("clipboard.write", { text: result.value });
    setStatus("已复制结果");
  } catch (error) {
    setStatus("复制失败：" + (error.message || String(error)), true);
  }
};
source.addEventListener("input", () => {
  if (!source.value) result.value = "";
  refreshCounts();
});
result.addEventListener("input", refreshCounts);
refreshCounts();

const themeButton = $("theme");
const themeKey = "text.theme.v1";
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

function updateThemeButton() {
  const theme = document.documentElement.dataset.theme;
  const dark = theme ? theme === "dark" : systemTheme.matches;
  themeButton.setAttribute("aria-pressed", String(dark));
  themeButton.title = dark ? "切换为浅色主题" : "切换为深色主题";
}

async function restoreTheme() {
  try {
    const theme = await call("storage.get", { key: themeKey });
    if (theme === "dark" || theme === "light") {
      document.documentElement.dataset.theme = theme;
      updateThemeButton();
    }
  } catch (error) {
    setStatus("无法读取主题：" + (error.message || String(error)), true);
  } finally {
    themeButton.disabled = false;
  }
}

themeButton.disabled = Boolean(window.mytools);
themeButton.onclick = async () => {
  const theme = themeButton.getAttribute("aria-pressed") === "true" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  updateThemeButton();
  if (!window.mytools) return;
  themeButton.disabled = true;
  try {
    await call("storage.set", { key: themeKey, value: theme });
  } catch (error) {
    setStatus("无法保存主题：" + (error.message || String(error)), true);
  } finally {
    themeButton.disabled = false;
  }
};
systemTheme.addEventListener("change", updateThemeButton);
updateThemeButton();
window.mytools?.onPluginReady(restoreTheme);
window.mytools?.onPluginReady(restoreSettings);
