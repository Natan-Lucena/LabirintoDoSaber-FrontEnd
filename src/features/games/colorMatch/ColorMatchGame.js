import React, { useEffect, useRef, useState } from "react";
import GameHint from "../common/GameHint";
import GameFeedback from "../common/GameFeedback";
import { CheckIcon } from "../common/icons";
import { colorName } from "../common/colorNames";
import { useGameReporter } from "../common/gameResult";
import { createState, isComplete, selectWord, tryPair } from "./logic";

const NOTICE_MS = 1500;

export default function ColorMatchGame({ task, content, onFinish, monochrome = false }) {
  const [state, setState] = useState(() => createState(content.pairs));
  const [notice, setNotice] = useState(null); // null | "wrong" | "needWord"
  const report = useGameReporter(onFinish);
  const noticeTimer = useRef(null);

  useEffect(
    () => () => {
      if (noticeTimer.current) {
        clearTimeout(noticeTimer.current);
      }
    },
    [],
  );

  const done = isComplete(state);

  function showNotice(kind) {
    setNotice(kind);
    if (noticeTimer.current) {
      clearTimeout(noticeTimer.current);
    }
    noticeTimer.current = setTimeout(() => {
      noticeTimer.current = null;
      setNotice(null);
    }, NOTICE_MS);
  }

  function pickWord(id) {
    if (done) {
      return;
    }
    setNotice(null);
    setState(selectWord(state, id));
  }

  function pickSwatch(id) {
    if (done) {
      return;
    }
    const { state: next, outcome } = tryPair(state, id);
    if (outcome === "none") {
      if (state.selectedId === null && !state.matched.includes(id)) {
        showNotice("needWord");
      }
      return;
    }
    setState(next);
    if (outcome === "wrong") {
      showNotice("wrong");
      return;
    }
    setNotice(null);
    if (isComplete(next)) {
      report(next);
    }
  }

  let feedback;
  if (done) {
    feedback = <GameFeedback status="success" />;
  } else if (notice === "wrong") {
    feedback = <GameFeedback status="info" message="Não é essa cor." />;
  } else if (notice === "needWord") {
    feedback = <GameFeedback status="info" message="Escolha uma palavra primeiro." />;
  } else {
    feedback = <GameFeedback status="idle" />;
  }

  return (
    <div className="game-board game-board--color">
      <GameHint prompt={task.prompt} />
      {monochrome ? (
        <p className="game-note">
          Modo preto e branco: os nomes das cores aparecem nas amostras.
        </p>
      ) : null}

      <div className="game-color__columns">
        <div className="game-color__column">
          {content.pairs.map((pair) => {
            const matched = state.matched.includes(pair.id);
            const selected = state.selectedId === pair.id;
            return (
              <button
                key={pair.id}
                type="button"
                className={
                  "game-word" +
                  (selected ? " game-word--selected" : "") +
                  (matched ? " game-word--done" : "")
                }
                aria-label={`Palavra ${pair.word}${matched ? ", par certo" : ""}`}
                aria-pressed={selected}
                disabled={matched || done}
                onClick={() => pickWord(pair.id)}
              >
                <span className="game-word__text">{pair.word}</span>
                {matched ? <CheckIcon size={22} /> : null}
              </button>
            );
          })}
        </div>

        <div className="game-color__column">
          {state.swatchIds.map((id) => {
            const pair = content.pairs.find((p) => p.id === id);
            const matched = state.matched.includes(id);
            const name = colorName(pair.colorHex);
            return (
              <button
                key={id}
                type="button"
                className={"game-swatch" + (matched ? " game-swatch--done" : "")}
                style={{ backgroundColor: pair.colorHex }}
                aria-label={`Cor ${name}${matched ? ", par certo" : ""}`}
                disabled={matched || done}
                onClick={() => pickSwatch(id)}
              >
                {monochrome ? <span className="game-swatch__name">{name}</span> : null}
                {matched ? (
                  <span className="game-swatch__check">
                    <CheckIcon size={22} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {feedback}
    </div>
  );
}
