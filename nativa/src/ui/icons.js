// Íconos (los mismos trazos que la web, con react-native-svg).
import Svg, { Path, Circle, Rect } from "react-native-svg";

const base = (size, color, sw = 2) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: sw, strokeLinecap: "round", strokeLinejoin: "round" });

export const Gear = ({ size = 24, color = "#fff" }) => (
  <Svg {...base(size, color)}><Circle cx="12" cy="12" r="3" /><Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></Svg>
);
export const Bell = ({ size = 26, color = "#fff" }) => (
  <Svg {...base(size, color)}><Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Svg>
);
export const BellOff = ({ size = 26, color = "#fff" }) => (
  <Svg {...base(size, color)}><Path d="M8.7 3A6 6 0 0 1 18 8a21 21 0 0 0 .6 5M17 17H3s3-2 3-9a4.7 4.7 0 0 1 .3-2M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20" /></Svg>
);
export const Bt = ({ size = 16, color = "#fff" }) => (
  <Svg {...base(size, color, 2.2)}><Path d="M7 7l10 10-5 4V3l5 4L7 17" /></Svg>
);
export const Warn = ({ size = 34, color = "#141414" }) => (
  <Svg {...base(size, color, 2.2)}><Path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><Path d="M12 9v4M12 17h.01" /></Svg>
);
export const Cam = ({ size = 26, color = "#fff" }) => (
  <Svg {...base(size, color)}><Rect x="4" y="4" width="16" height="12" rx="3" /><Circle cx="12" cy="10" r="3" /><Path d="M12 16v4M8 20h8" /></Svg>
);
export const Back = ({ size = 24, color = "#fff" }) => (<Svg {...base(size, color, 2.2)}><Path d="M15 5l-7 7 7 7" /></Svg>);
export const Close = ({ size = 24, color = "#fff" }) => (<Svg {...base(size, color, 2.2)}><Path d="M6 6l12 12M18 6L6 18" /></Svg>);
export const Chevron = ({ size = 18, color = "#8E8E96" }) => (<Svg {...base(size, color, 2.2)}><Path d="M9 5l7 7-7 7" /></Svg>);
export const Pin = ({ size = 30, color = "#FFB800" }) => (
  <Svg {...base(size, color)}><Path d="M12 21s-6.5-5.6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.4-6.5 11-6.5 11z" /><Path d="M12 7v6M9 10h6" /></Svg>
);
/** Cámara del radar en la pantalla completa (blanca con lente). */
export const RadarCam = ({ size = 64 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64"><Path fill="#111" d="M22 14h20l4 7h8a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V26a5 5 0 0 1 5-5h8z" /><Circle cx="32" cy="37" r="11" fill="#fff" /><Circle cx="32" cy="37" r="6.5" fill="#111" /></Svg>
);
