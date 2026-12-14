// Lista de animaciones de espera. Para sumar una nueva: crear el archivo y agregarlo acá.
import ojos from "./ojos.js";
import ojo from "./ojo.js";

export const ANIMS = Object.fromEntries([ojos, ojo].map((a) => [a.key, a]));
