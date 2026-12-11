import React from "react";
import "./style.css";

export default function PageTurner({ currentPage, totalPages, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;

  const goToPage = (page) => {
    if (!onPageChange) return;
    if (page < 1 || page > totalPages) return;
    onPageChange(page);
  };

  const handlePrev = () => goToPage(currentPage - 1);
  const handleNext = () => goToPage(currentPage + 1);

  return (
    <div
      className="pagination-controls ds-pager"
      role="navigation"
      aria-label="Paginação"
    >
      <button
        className="page-arrow"
        onClick={handlePrev}
        disabled={currentPage === 1}
        aria-label="Página anterior"
      >
        &lt;
      </button>

      {Array.from({ length: totalPages }, (_, i) => {
        const page = i + 1;
        const isActive = currentPage === page;

        return (
          <button
            key={page}
            className={`page-number ${isActive ? "active is-active" : ""}`}
            onClick={() => goToPage(page)}
            aria-current={isActive ? "page" : undefined}
          >
            {page}
          </button>
        );
      })}

      <button
        className="page-arrow"
        onClick={handleNext}
        disabled={currentPage === totalPages}
        aria-label="Próxima página"
      >
        &gt;
      </button>
    </div>
  );
}
