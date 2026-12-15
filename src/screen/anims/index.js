// Lista de animaciones de espera. Para sumar una nueva: crear el archivo y agregarlo acá
// (y en ESTILOS_OJOS de src/core/light-protocol.js + el firmware, para que la luz con pantalla la tenga).
import ojos from "./ojos.js";
import ojo from "./ojo.js";
import curiosos from "./curiosos.js";
import dormilon from "./dormilon.js";
import felices from "./felices.js";
import robot from "./robot.js";

export const ANIMS = Object.fromEntries([ojos, ojo, curiosos, dormilon, felices, robot].map((a) => [a.key, a]));
