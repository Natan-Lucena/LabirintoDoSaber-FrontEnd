// Inline icons for the activity catalog (currentColor, decorative).
import React from "react";

function Svg({ size = 20, className, children }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const PrintIcon = (p) => (
  <Svg {...p}>
    <path d="M7 9V3.5h10V9" />
    <rect x="3.5" y="9" width="17" height="8" rx="2" />
    <path d="M7 14h10v6.5H7z" />
  </Svg>
);

export const PlayIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M10 8.5v7l6-3.5z" />
  </Svg>
);

export const BookIcon = (p) => (
  <Svg {...p}>
    <path d="M12 6s-2-1.5-5.5-1.5C4.5 4.5 3 5 3 5v14s1.5-.5 3.5-.5C10 18.5 12 20 12 20M12 6s2-1.5 5.5-1.5C19.5 4.5 21 5 21 5v14s-1.5-.5-3.5-.5C14 18.5 12 20 12 20M12 6v14" />
  </Svg>
);

export const FolderIcon = (p) => (
  <Svg {...p}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <path d="M3 10.5h18" />
  </Svg>
);

export const SearchIcon = (p) => (
  <Svg {...p}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L20 20" />
  </Svg>
);

export const CloseIcon = (p) => (
  <Svg size={14} {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const SparkIcon = (p) => (
  <Svg {...p}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
  </Svg>
);

export function taskIcon(kind, props) {
  if (kind === "print") return <PrintIcon {...props} />;
  if (kind === "book") return <BookIcon {...props} />;
  return <PlayIcon {...props} />;
}
