// Cara de Ramón (boina, ojos y bigote), la del logo final. eye = color de los ojos (cambia con la alerta).
import Svg, { G, Path, Rect, Ellipse } from "react-native-svg";
import { C } from "./theme.js";

const BIG = "M512,590 C538,568 584,558 624,560 C656,562 678,574 696,592 L762,666 C768,676 762,684 750,686 C708,694 652,692 610,678 C572,666 540,668 512,692 Z";
export default function RamonFace({ size = 36, eye = C.eye }) {
  return (
    <Svg width={size} height={size * 760 / 740} viewBox="150 110 740 760">
      <G transform="translate(512 512) scale(.9) translate(-512 -520)">
        <G transform="rotate(7 560 250)">
          <Ellipse cx="700" cy="378" rx="210" ry="16" fill="#000" opacity={0.25} />
          <Path d="M214,336 C210,300 212,250 222,214 C234,176 280,156 366,144 C520,112 700,148 812,222 C868,258 904,298 912,336 C760,310 520,310 204,336 Z" fill="#76767E" />
          <Path d="M262,252 C276,204 330,176 470,160 C580,148 690,170 770,214 C660,190 470,196 282,262 Z" fill="#FFFFFF" opacity={0.14} />
          <Path d="M212,332 C300,324 390,318 474,314" fill="none" stroke="#4A4A52" strokeWidth={22} strokeDasharray="10 9" />
          <Path d="M496,326 C670,302 836,310 918,332 C936,338 934,366 910,370 C800,358 650,360 518,370 C482,372 470,330 496,326 Z" fill="#4A4A52" />
        </G>
        <G transform="translate(0 90)">
          <Rect x="372" y="290" width="100" height="200" rx="50" fill={eye} />
          <Rect x="604" y="318" width="84" height="150" rx="42" fill={eye} />
          <G transform="translate(512 630) scale(1.22) translate(-512 -630)">
            <Path d={BIG} fill={C.y} />
            <Path d={BIG} fill={C.y} transform="translate(1024 0) scale(-1 1)" />
          </G>
        </G>
      </G>
    </Svg>
  );
}
