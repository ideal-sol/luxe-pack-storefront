export function gameId(value: unknown): value is string {
  return typeof value === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
}

export function gameReturn(value: string) {
  const prefix = "/game-gachas/";
  return value.startsWith(prefix) && gameId(value.slice(prefix.length));
}
