// Colores de Ramón (iguales a la web y a la luz).
export const C = {
  bg: "#0C0C0E", bg2: "#232327", panel: "#161619", panel2: "#1E1E22",
  line: "rgba(255,255,255,0.07)", line2: "rgba(255,255,255,0.13)",
  text: "#F4F4F5", muted: "#8E8E96", sub: "#CFCFD4",
  y: "#FFB800", g: "#30D158", o: "#FF9F0A", r: "#FF3B30", eye: "#FFF1DC", bt: "#2D8CFF",
};
export const stateColor = (s) => ({ green: C.g, orange: C.o, red: C.r }[s] || null);
export const alpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
