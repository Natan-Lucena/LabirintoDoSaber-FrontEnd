import React, { useEffect, useRef, useState } from "react";
import GameHint from "../common/GameHint";
import GameFeedback from "../common/GameFeedback";
import { GridIcon, CheckIcon } from "../common/icons";
import { useGameReporter } from "../common/gameResult";
import { columnsFor, createState, flip, isComplete, isPendingMatch, resolve } from "./logic";

const MISMATCH_DELAY_MS = 900;

export default function MemoryGame({ task, content, onFinish }) {
  const [state, setState] = useState(() => createState(content.cards));
  const [failedImages, setFailedImages] = useState([]);
  const report = useGameReporter(onFinish);
  const mismatchTimer = useRef(null);

  useEffect(
    () => () => {
      if (mismatchTimer.current) {
        clearTimeout(mismatchTimer.current);
      }
    },
    [],
  );

  const done = isComplete(state);
  const columns = columnsFor(state.deck.length);

  function pick(card) {
    if (done) {
      return;
    }
    const flipped = flip(state, card.deckId);
    if (flipped === state) {
      return;
    }
    if (flipped.open.length < 2) {
      setState(flipped);
      return;
    }
    if (isPendingMatch(flipped)) {
      const resolved = resolve(flipped);
      setState(resolved);
      if (isComplete(resolved)) {
        report(resolved);
      }
      return;
    }
    setState(flipped);
    mismatchTimer.current = setTimeout(() => {
      mismatchTimer.current = null;
      setState((current) => resolve(current));
    }, MISMATCH_DELAY_MS);
  }

  return (
    <div className="game-board game-board--memory">
      <GameHint prompt={task.prompt} />

      <div className="game-memory__grid" style={{ "--game-cols": columns }}>
        {state.deck.map((card, index) => {
          const position = index + 1;
          const found = state.found.includes(card.pairId);
          const faceUp = found || state.open.includes(card.deckId);
          const text = card.label || `Figura ${card.contentIndex + 1}`;
          const showImage = !!card.imageUrl && !failedImages.includes(card.deckId);
          const label = !faceUp
            ? `Carta ${position}, virada para baixo`
            : `Carta ${position}: ${text}${found ? ", par encontrado" : ""}`;
          return (
            <button
              key={card.deckId}
              type="button"
              className={
                "game-card" +
                (faceUp ? " game-card--up" : " game-card--down") +
                (found ? " game-card--found" : "")
              }
              aria-label={label}
              disabled={found || done}
              onClick={() => pick(card)}
            >
              {!faceUp ? (
                <GridIcon size={28} />
              ) : showImage ? (
                <img
                  className="game-card__image"
                  src={card.imageUrl}
                  alt={`Imagem da carta ${position}`}
                  onError={() => setFailedImages((list) => [...list, card.deckId])}
                />
              ) : (
                <span className="game-card__text">{text}</span>
              )}
              {found ? (
                <span className="game-card__badge">
                  <CheckIcon size={16} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <GameFeedback status={done ? "success" : "idle"} />
    </div>
  );
}
