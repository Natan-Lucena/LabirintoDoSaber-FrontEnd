import React, { useState } from "react";

/** Optional hint image, optional audio and the instruction (task.prompt). */
export default function GameHint({ prompt, imageUrl, audioUrl }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="game-hint">
      {imageUrl && !imageFailed ? (
        <img
          className="game-hint__image"
          src={imageUrl}
          alt="Imagem da atividade"
          onError={() => setImageFailed(true)}
        />
      ) : null}
      {audioUrl ? (
        <audio className="game-hint__audio" controls src={audioUrl}>
          Seu navegador não reproduz áudio.
        </audio>
      ) : null}
      {prompt ? <h2 className="game-prompt">{prompt}</h2> : null}
    </div>
  );
}

export { GameHint };
