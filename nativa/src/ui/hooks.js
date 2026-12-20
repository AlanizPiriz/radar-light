import { useEffect, useReducer } from "react";
import { subscribe } from "../engine.js";
/** Vuelve a dibujar el componente cada vez que el motor cambia algo. */
export function useEngine() {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribe(force), []);
}
