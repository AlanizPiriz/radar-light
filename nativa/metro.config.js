// Metro: además de nativa/, mira la carpeta del repo para usar src/core (la lógica de la web) sin copiarla.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const raiz = path.resolve(__dirname, "..");
const config = getDefaultConfig(__dirname);
config.watchFolders = [path.join(raiz, "src/core"), path.join(raiz, "src/screen/anims"), path.join(raiz, "data")];
config.resolver.nodeModulesPaths = [path.join(__dirname, "node_modules")];
module.exports = config;
