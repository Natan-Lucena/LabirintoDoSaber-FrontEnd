// Seam used by the session player and by the "Jogar" preview page.
// Props: { task, onFinish(result), preview, monochrome }
//   result = { completed, correct, attempts, errors, durationMs }, called once per mounted task.
//   preview = true -> practice mode. GamePlayer never calls the API.
//   monochrome = true -> colour game shows colour names on the swatches.
import React from "react";
import "./games.css";
import { gameKindOf, validateGameContent } from "./helpers";
import QuizGame from "./quiz/QuizGame";
import WordBuilderGame from "./wordBuilder/WordBuilderGame";
import ColorMatchGame from "./colorMatch/ColorMatchGame";
import MemoryGame from "./memoryGame/MemoryGame";
import { InfoIcon } from "./common/icons";

function Empty({ title, text }) {
  return (
    <div className="ds-empty game-empty">
      <h3 className="ds-empty__title">{title}</h3>
      {text ? <p className="ds-empty__text">{text}</p> : null}
    </div>
  );
}

export function GamePlayer({ task, onFinish, preview = false, monochrome = false }) {
  const kind = gameKindOf(task);
  let body;

  if (kind === "printable" || kind === "unknown") {
    body = <Empty title="Tipo de atividade indisponível" />;
  } else if (validateGameContent(task) !== null) {
    body = (
      <div className="game-incomplete" role="alert">
        Esta atividade está incompleta.
      </div>
    );
  } else {
    const key = String(task.id != null ? task.id : task._id != null ? task._id : "task");
    const content = task.content;
    if (kind === "quiz") {
      body = <QuizGame key={key} task={task} onFinish={onFinish} />;
    } else if (kind === "wordBuilder") {
      body = <WordBuilderGame key={key} task={task} content={content} onFinish={onFinish} />;
    } else if (kind === "colorMatch") {
      body = (
        <ColorMatchGame key={key} task={task} content={content} onFinish={onFinish} monochrome={!!monochrome} />
      );
    } else {
      body = <MemoryGame key={key} task={task} content={content} onFinish={onFinish} />;
    }
  }

  return (
    <div className="game-player">
      {preview ? (
        <p className="game-preview-note">
          <InfoIcon size={20} />
          <span>Esta atividade não registra resultado.</span>
        </p>
      ) : null}
      {body}
    </div>
  );
}

export default GamePlayer;
