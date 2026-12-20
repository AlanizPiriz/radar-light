// Primero la tarea de GPS en segundo plano (tiene que existir antes de que arranque la app).
import "./src/location.js";
import { registerRootComponent } from "expo";
import App from "./src/App.js";

registerRootComponent(App);
