import React, { useState } from "react";
import GameHint from "../common/GameHint";
import GameFeedback from "../common/GameFeedback";
import { useGameReporter } from "../common/gameResult";
import {
  buildTiles,
  check,
  clearSlots,
  createState,
  isFull,
  letterOf,
  placeTile,
  toLetters,
  undoFrom,
} from "./logic";

export default function WordBuilderGame({ task, content, onFinish }) {
  const [state, setState] = useState(() =>
    createState(buildTiles(content), toLetters(content.word).length),
  );
  const [status, setStatus] = useState("playing"); // playing | wrong | right
  const report = useGameReporter(onFinish);

  const locked = status !== "playing";
  const total = state.slots.length;

  function pickTile(tileId) {
    if (locked) {
      return;
    }
    const placed = placeTile(state, tileId);
    if (!isFull(placed)) {
      setState(placed);
      return;
    }
    const { state: checked, correct } = check(placed, content.word);
    setState(checked);
    if (!correct) {
      setStatus("wrong");
      return;
    }
    setStatus("right");
    report(checked);
  }

  function undo(index) {
    if (locked) {
      return;
    }
    setState(undoFrom(state, index));
  }

  function retry() {
    setState(clearSlots(state));
    setStatus("playing");
  }

  const feedback =
    status === "right" ? (
      <GameFeedback status="success" />
    ) : status === "wrong" ? (
      <GameFeedback status="error" onRetry={retry} />
    ) : (
      <GameFeedback status="idle" />
    );

  return (
    <div className="game-board game-board--word">
      <GameHint
        prompt={task.prompt}
        imageUrl={content.hintImageUrl}
        audioUrl={content.hintAudioUrl}
      />

      <div className="game-word__slots" role="group" aria-label="Espaços da palavra">
        {state.slots.map((tileId, index) => {
          const letter = letterOf(state, tileId);
          const filled = Boolean(tileId);
          return (
            <button
              key={index}
              type="button"
              className={
                "game-slot" +
                (filled ? " game-slot--filled" : "") +
                (status === "right" ? " game-slot--right" : "") +
                (status === "wrong" ? " game-slot--wrong" : "")
              }
              aria-label={`Espaço ${index + 1} de ${total}, ${
                filled ? `letra ${letter}` : "vazio"
              }`}
              title="Toque para devolver esta letra e as seguintes"
              aria-describedby={filled ? "game-slot-hint" : undefined}
              disabled={locked || !filled}
              onClick={() => undo(index)}
              data-testid={`word-slot-${index}`}
            >
              {letter}
            </button>
          );
        })}
      </div>
      <span id="game-slot-hint" className="game-sr-only">
        Toque para devolver esta letra e as seguintes
      </span>

      <div className="game-word__tiles" role="group" aria-label="Letras disponíveis">
        {state.tiles.map((tile, tileIndex) =>
          state.slots.includes(tile.id) ? (
            <span key={tile.id} className="game-tile game-tile--gap" aria-hidden="true" />
          ) : (
            <button
              key={tile.id}
              type="button"
              className="game-tile"
              aria-label={`Letra ${tile.letter}`}
              disabled={locked}
              onClick={() => pickTile(tile.id)}
              data-testid={`word-tile-${tileIndex}`}
            >
              {tile.letter}
            </button>
          ),
        )}
      </div>

      {feedback}
    </div>
  );
}
