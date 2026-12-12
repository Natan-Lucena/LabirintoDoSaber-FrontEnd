import React, { useEffect, useState } from "react";

import "./style.css";

function getInitials(name) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0] || "";
  if (words.length === 1) return first.toUpperCase();
  const last = Array.from(words[words.length - 1])[0] || "";
  return (first + last).toUpperCase();
}

export default function Avatar({ src, name = "", size = 40, className = "", alt }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const style = {
    "--ds-avatar-size": typeof size === "number" ? `${size}px` : size,
  };
  const classes = className ? `ds-avatar ${className}` : "ds-avatar";
  const showImage = typeof src === "string" && src !== "" && !failed;

  if (showImage) {
    return (
      <span className={classes} style={style}>
        <img
          className="ds-avatar__img"
          src={src}
          alt={alt !== undefined ? alt : name}
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`${classes} ds-avatar--initials`}
      style={style}
      role="img"
      aria-label={name || "Avatar"}
    >
      <span className="ds-avatar__initials" aria-hidden="true">
        {getInitials(name)}
      </span>
    </span>
  );
}
