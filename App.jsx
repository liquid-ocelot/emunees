import React, { useCallback, useEffect, useRef, useState } from "react";
import EmulatorFrontend from "./EmulatorFrontend.js";
import Screen from "./Screen.jsx";

const KEY_MAP = {
  ArrowUp: { player: 0, button: "BUTTON_UP" },
  ArrowDown: { player: 0, button: "BUTTON_DOWN" },
  ArrowLeft: { player: 0, button: "BUTTON_LEFT" },
  ArrowRight: { player: 0, button: "BUTTON_RIGHT" },
  z: { player: 0, button: "BUTTON_A" },
  x: { player: 0, button: "BUTTON_B" },
  Enter: { player: 0, button: "BUTTON_START" },
  Shift: { player: 0, button: "BUTTON_SELECT" },
  w: { player: 1, button: "BUTTON_UP" },
  s: { player: 1, button: "BUTTON_DOWN" },
  a: { player: 1, button: "BUTTON_LEFT" },
  d: { player: 1, button: "BUTTON_RIGHT" },
  f: { player: 1, button: "BUTTON_A" },
  g: { player: 1, button: "BUTTON_B" },
  h: { player: 1, button: "BUTTON_START" },
  j: { player: 1, button: "BUTTON_SELECT" },
};

function createEmptyInput() {
  return [{}, {}];
}

export default function App() {
  const screenRef = useRef(null);
  const frontendRef = useRef(null);
  const inputRef = useRef(createEmptyInput());
  const [romName, setRomName] = useState(null);
  const [error, setError] = useState(null);

  const getInput = useCallback(() => inputRef.current, []);

  useEffect(() => {
    const setKey = (event, isPressed) => {
      const mapping = KEY_MAP[event.key];
      if (!mapping) return;

      event.preventDefault();
      inputRef.current[mapping.player][mapping.button] = isPressed;
    };

    const onKeyDown = (event) => setKey(event, true);
    const onKeyUp = (event) => setKey(event, false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    return () => {
      frontendRef.current?.terminate();
      frontendRef.current = null;
    };
  }, []);

  const loadRom = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());

      frontendRef.current?.terminate();
      frontendRef.current = new EmulatorFrontend(
        bytes,
        screenRef.current,
        getInput
      );

      setRomName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de charger la ROM.");
      setRomName(null);
    }

    event.target.value = "";
  };

  return (
    <div className="app">
      <header className="app__header">
        <h1>Émulateur NES</h1>
        <label className="app__load">
          Charger une ROM (.nes)
          <input type="file" accept=".nes" onChange={loadRom} />
        </label>
        {romName && <p className="app__rom">ROM : {romName}</p>}
        {error && <p className="app__error">{error}</p>}
      </header>

      <main className="app__main">
        <Screen ref={screenRef} />
      </main>

      <footer className="app__controls">
        <section>
          <h2>Joueur 1</h2>
          <p>Flèches · Z/A · X/B · Entrée/Start · Maj/Select</p>
        </section>
        <section>
          <h2>Joueur 2</h2>
          <p>WASD · F/A · G/B · H/Start · J/Select</p>
        </section>
      </footer>
    </div>
  );
}
