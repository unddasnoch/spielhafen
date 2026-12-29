const aliases: Record<string, string> = {
  amd64: "x86_64",
  x64: "x86_64",
  x86_64: "x86_64",
};

/** Docker and Podman use different names for the same 64-bit x86 host. */
export function normalizeArchitecture(value: string) {
  return aliases[value.trim().toLowerCase()] ?? value.trim().toLowerCase();
}

export function isX86_64(value: string) {
  return normalizeArchitecture(value) === "x86_64";
}
