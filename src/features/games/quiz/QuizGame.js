import React, { useState } from "react";
import GameHint from "../common/GameHint";
import GameFeedback from "../common/GameFeedback";
import { CheckIcon, CrossIcon } from "../common/icons";
import { useGameReporter } from "../common/gameResult";

function altId(alternative, index) {
  return alternative.id != null ? alternative.id : alternative._id != null ? alternative._id : index;
}

/** Simple multiple-choice renderer (select, then "Confirmar resposta"). */
export default function QuizGame({ task, onFinish }) {
  const alternatives = Array.isArray(task.alternatives) ? task.alternatives : [];
  const [selectedId, setSelectedId] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const report = useGameReporter(onFinish);

  const selected = alternatives.find((a, i) => altId(a, i) === selectedId);
  const right = confirmed && selected && selected.isCorrect === true;
  const wrong = confirmed && selected && selected.isCorrect !== true;

  function confirm() {
    if (!selected || confirmed) {
      return;
    }
    setConfirmed(true);
    const correct = selected.isCorrect === true;
    report({ attempts: 1, errors: correct ? 0 : 1 });
  }

  return (
    <div className="game-board game-board--quiz">
      <GameHint prompt={task.prompt} imageUrl={task.imageFile} audioUrl={task.audioFile} />

      <div className="game-quiz__options" role="group" aria-label="Alternativas">
        {alternatives.map((alternative, index) => {
          const id = altId(alternative, index);
          const isSelected = selectedId === id;
          const showRight = confirmed && alternative.isCorrect === true;
          const showWrong = confirmed && isSelected && alternative.isCorrect !== true;
          return (
            <button
              key={id}
              type="button"
              className={
                "game-option" +
                (isSelected ? " game-option--selected" : "") +
                (showRight ? " game-option--right" : "") +
                (showWrong ? " game-option--wrong" : "")
              }
              aria-pressed={isSelected}
              disabled={confirmed}
              onClick={() => setSelectedId(id)}
            >
              <span className="game-option__text">{alternative.text}</span>
              {showRight ? <CheckIcon size={22} /> : null}
              {showWrong ? <CrossIcon size={22} /> : null}
            </button>
          );
        })}
      </div>

      {!confirmed ? (
        <button
          type="button"
          className="ds-btn ds-btn--primary ds-btn--lg"
          disabled={!selected}
          onClick={confirm}
        >
          Confirmar resposta
        </button>
      ) : null}

      <GameFeedback
        status={right ? "success" : wrong ? "info" : "idle"}
        message={wrong ? "Quase lá! A resposta certa está marcada." : undefined}
      />
    </div>
  );
}
