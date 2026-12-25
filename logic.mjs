const DRIVE_PATH = /^([a-zA-Z]):[\\/]*(.*)$/;

export function swapUnderscoreSpace(value) {
  return String(value).replace(/[ _]/g, (char) => (char === "_" ? " " : "_"));
}

export function swapSlash(value) {
  return String(value).replace(/[\\/]/g, (char) => (char === "\\" ? "/" : "\\"));
}

export function windowsToLinux(value) {
  return String(value)
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      const match = trimmed.match(DRIVE_PATH);
      if (match) {
        const rest = match[2].replace(/[\\/]+/g, "/");
        return `/mnt/${match[1].toLowerCase()}${rest ? `/${rest}` : ""}`;
      }
      if (/^\\\\/.test(trimmed)) {
        return `//${trimmed.slice(2).replace(/[\\/]+/g, "/")}`;
      }
      return line.replace(/[\\]+/g, "/");
    })
    .join("\n");
}

export function linuxToWindows(value) {
  return String(value).split(/\r?\n/).map((line) => {
    const match = line.trim().match(/^\/mnt\/([a-z])(?:\/(.*))?$/i);
    return match ? `${match[1].toUpperCase()}:\\${(match[2] || "").replace(/\//g, "\\")}` : line.replace(/\//g, "\\");
  }).join("\n");
}

export function regexReplace(value, pattern, replacement, flags = "g") {
  const safeFlags = [...new Set(String(flags).replace(/[^dgimsuvy]/g, ""))].join("");
  if (!String(pattern)) throw new Error("请输入正则表达式");
  return String(value).replace(new RegExp(pattern, safeFlags), String(replacement));
}

export function regexMatches(value, pattern, flags = "g") {
  const safeFlags = [...new Set(`${flags}g`.replace(/[^dgimsuvy]/g, ""))].join("");
  if (!String(pattern)) throw new Error("请输入正则表达式");
  return [...String(value).matchAll(new RegExp(pattern, safeFlags))].map((match) => match[0]);
}
