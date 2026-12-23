// Lista de animaciones de espera. Para sumar una nueva: crear el archivo y agregarlo acá
// (y en ESTILOS_OJOS de src/core/light-protocol.js + el firmware, para que la luz con pantalla la tenga).
import ojos from "./ojos.js";
import ojo from "./ojo.js";
import curiosos from "./curiosos.js";
import dormilon from "./dormilon.js";
import felices from "./felices.js";
import robot from "./robot.js";
import ramon from "./ramon.js";
import guino from "./guino.js";
import sorpresa from "./sorpresa.js";
import corazones from "./corazones.js";
import picaros from "./picaros.js";
import fumanchero from "./fumanchero.js";

export const ANIMS = Object.fromEntries([ojos, ojo, curiosos, dormilon, felices, robot, ramon, guino, sorpresa, corazones, picaros, fumanchero].map((a) => [a.key, a]));
export { setExtras } from "./ramon.js";
