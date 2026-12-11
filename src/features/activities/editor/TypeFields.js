// Per-type fields of the activity editor (wordBuilder, colorMatch, memoryGame, printable).
// UI copy and field order mirror the mobile *Fields.tsx files. Prefix aed-.
import React from "react";
import { COLOR_PALETTE } from "../taskUtils";
import {
  MAX_CARDS,
  MAX_ITEMS,
  MAX_PAIRS,
  MIN_CARDS,
  MIN_PAIRS,
  emptyCard,
  emptyItem,
  emptyPair,
} from "./schema";
import { MediaSlot, SegmentedRadio, TextField } from "./controls";

const LIGHT_SWATCHES = new Set(["#FACC15", "#FFFFFF"]);

function CheckMark() {
  return (
    <svg className="aed-swatch__check" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RowShell({ title, onRemove, removeLabel, canRemove, disabled, children }) {
  return (
    <div className="aed-row">
      <div className="aed-row__head">
        <h3 className="aed-row__title">{title}</h3>
        {canRemove ? (
          <button
            type="button"
            className="ds-btn ds-btn--danger-soft ds-btn--sm"
            aria-label={removeLabel}
            disabled={disabled}
            onClick={onRemove}
          >
            Remover
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

export function WordBuilderFields({ values, update, errorFor, disabled }) {
  return (
    <div className="aed-group">
      <TextField
        label="Palavra"
        required
        value={values.word}
        onChange={(word) => update({ word: word.toLocaleUpperCase("pt-BR") })}
        error={errorFor("word")}
        hint="De 2 a 12 letras. Pode ter acento."
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        maxLength={12}
        disabled={disabled}
      />
      <TextField
        label="Letras extras"
        value={values.distractors}
        onChange={(distractors) => update({ distractors: distractors.toLocaleUpperCase("pt-BR") })}
        error={errorFor("distractors")}
        hint="Até 6 letras, separadas por espaço."
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
      />
      <MediaSlot
        kind="image"
        label="Imagem de dica"
        media={values.hintImage}
        onChange={(hintImage) => update({ hintImage })}
        disabled={disabled}
        error={errorFor("hintImage")}
      />
      <MediaSlot
        kind="audio"
        label="Áudio de dica"
        media={values.hintAudio}
        onChange={(hintAudio) => update({ hintAudio })}
        disabled={disabled}
        error={errorFor("hintAudio")}
      />
    </div>
  );
}

export function ColorMatchFields({ values, update, touchRow, errorFor, disabled }) {
  const { pairs } = values;

  const patchPair = (index, patch) => {
    touchRow("pairs", index);
    update({ pairs: pairs.map((pair, current) => (current === index ? { ...pair, ...patch } : pair)) });
  };

  return (
    <div className="aed-group">
      <h2 className="aed-section-title">Pares de palavra e cor</h2>
      {errorFor("pairs") ? <p className="ds-field__error">{errorFor("pairs")}</p> : null}
      {pairs.map((pair, index) => {
        const number = index + 1;
        const colorError = errorFor(`pairs.${index}.colorHex`);
        const usedElsewhere = new Set(
          pairs.filter((_, other) => other !== index).map((other) => String(other.colorHex).toUpperCase()),
        );
        return (
          <RowShell
            key={pair.key}
            title={`Par ${number}`}
            removeLabel={`Remover par ${number}`}
            canRemove={pairs.length > MIN_PAIRS}
            disabled={disabled}
            onRemove={() => {
              touchRow("pairs");
              update({ pairs: pairs.filter((_, current) => current !== index) });
            }}
          >
            <TextField
              label={`Palavra do par ${number}`}
              value={pair.word}
              onChange={(word) => patchPair(index, { word })}
              error={errorFor(`pairs.${index}.word`)}
              maxLength={20}
              autoComplete="off"
              disabled={disabled}
            />
            <div className="ds-field aed-field">
              <span className="ds-label" id={`aed-pair-${pair.key}-color`}>
                {`Cor do par ${number}`}
                <span aria-hidden="true"> *</span>
              </span>
              <div
                className="aed-swatches"
                role="group"
                aria-labelledby={`aed-pair-${pair.key}-color`}
                aria-invalid={colorError ? "true" : undefined}
                data-aed-invalid={colorError ? "true" : undefined}
                tabIndex={colorError ? -1 : undefined}
              >
                {COLOR_PALETTE.map((entry) => {
                  const selected = String(pair.colorHex).toUpperCase() === entry.hex;
                  const used = !selected && usedElsewhere.has(entry.hex);
                  return (
                    <button
                      key={entry.hex}
                      type="button"
                      className={`aed-swatch${selected ? " is-selected" : ""}${used ? " is-used" : ""}${
                        LIGHT_SWATCHES.has(entry.hex) ? " is-light" : ""
                      }`}
                      style={{ backgroundColor: entry.hex }}
                      aria-label={used ? `Cor ${entry.name} (já usada em outro par)` : `Cor ${entry.name}`}
                      aria-pressed={selected}
                      title={used ? `${entry.name}: já usada em outro par` : entry.name}
                      disabled={disabled || used}
                      onClick={() => patchPair(index, { colorHex: entry.hex })}
                    >
                      {selected ? <CheckMark /> : null}
                    </button>
                  );
                })}
              </div>
              {colorError ? <p className="ds-field__error">{colorError}</p> : null}
            </div>
          </RowShell>
        );
      })}
      {pairs.length < MAX_PAIRS ? (
        <button
          type="button"
          className="ds-btn ds-btn--secondary aed-add"
          disabled={disabled}
          onClick={() => {
            touchRow("pairs");
            update({ pairs: [...pairs, emptyPair()] });
          }}
        >
          Adicionar par
        </button>
      ) : null}
    </div>
  );
}

export function MemoryGameFields({ values, update, touchRow, errorFor, disabled }) {
  const { cards } = values;

  const patchCard = (index, patch) => {
    touchRow("cards", index);
    update({ cards: cards.map((card, current) => (current === index ? { ...card, ...patch } : card)) });
  };

  return (
    <div className="aed-group">
      <h2 className="aed-section-title">Cartas</h2>
      {errorFor("cards") ? <p className="ds-field__error">{errorFor("cards")}</p> : null}
      {cards.map((card, index) => {
        const number = index + 1;
        return (
          <RowShell
            key={card.key}
            title={`Carta ${number}`}
            removeLabel={`Remover carta ${number}`}
            canRemove={cards.length > MIN_CARDS}
            disabled={disabled}
            onRemove={() => {
              touchRow("cards");
              update({ cards: cards.filter((_, current) => current !== index) });
            }}
          >
            <TextField
              label={`Texto da carta ${number}`}
              value={card.label}
              onChange={(label) => patchCard(index, { label })}
              error={errorFor(`cards.${index}.label`)}
              maxLength={40}
              autoComplete="off"
              disabled={disabled}
            />
            <MediaSlot
              kind="image"
              label={`Imagem da carta ${number}`}
              media={card.image}
              onChange={(image) => patchCard(index, { image })}
              disabled={disabled}
              error={errorFor(`cards.${index}.image`)}
            />
          </RowShell>
        );
      })}
      {cards.length < MAX_CARDS ? (
        <button
          type="button"
          className="ds-btn ds-btn--secondary aed-add"
          disabled={disabled}
          onClick={() => {
            touchRow("cards");
            update({ cards: [...cards, emptyCard()] });
          }}
        >
          Adicionar carta
        </button>
      ) : null}
    </div>
  );
}

const LAYOUT_OPTIONS = [
  { value: "LIST", label: "Lista" },
  { value: "GRID", label: "Grade" },
  { value: "SEQUENCE", label: "Sequência" },
];

export function PrintableFields({ values, update, touchRow, errorFor, disabled }) {
  const { items } = values;
  const hasOwnLines = items.some((item) => item.answerLines !== undefined && item.answerLines !== null);

  const patchItem = (index, patch) => {
    touchRow("items", index);
    update({ items: items.map((item, current) => (current === index ? { ...item, ...patch } : item)) });
  };

  return (
    <div className="aed-group">
      <TextField
        label="Título"
        required
        value={values.title}
        onChange={(title) => update({ title })}
        error={errorFor("title")}
        maxLength={80}
        disabled={disabled}
      />
      <TextField
        label="Instruções"
        required
        multiline
        value={values.instructions}
        onChange={(instructions) => update({ instructions })}
        error={errorFor("instructions")}
        maxLength={500}
        disabled={disabled}
      />
      <div className="ds-field aed-field">
        <span className="ds-label">Disposição</span>
        <SegmentedRadio
          label="Disposição"
          options={LAYOUT_OPTIONS}
          value={values.layout}
          onChange={(layout) => update({ layout })}
          disabled={disabled}
        />
      </div>
      <TextField
        label="Linhas para resposta"
        value={values.answerLines}
        onChange={(answerLines) => update({ answerLines })}
        error={errorFor("answerLines")}
        hint={
          hasOwnLines
            ? "De 0 a 5 linhas em cada item. Itens com linhas próprias mantêm o valor que já tinham."
            : "De 0 a 5 linhas em cada item."
        }
        inputMode="numeric"
        maxLength={1}
        autoComplete="off"
        disabled={disabled}
      />
      <h2 className="aed-section-title">Itens</h2>
      {errorFor("items") ? <p className="ds-field__error">{errorFor("items")}</p> : null}
      {items.map((item, index) => {
        const number = index + 1;
        return (
          <RowShell
            key={item.key}
            title={`Item ${number}`}
            removeLabel={`Remover item ${number}`}
            canRemove={items.length > 1}
            disabled={disabled}
            onRemove={() => {
              touchRow("items");
              update({ items: items.filter((_, current) => current !== index) });
            }}
          >
            <TextField
              label={`Texto do item ${number}`}
              multiline
              rows={2}
              value={item.text}
              onChange={(text) => patchItem(index, { text })}
              error={errorFor(`items.${index}.text`)}
              maxLength={200}
              disabled={disabled}
            />
            <MediaSlot
              kind="image"
              label={`Imagem do item ${number}`}
              media={item.image}
              onChange={(image) => patchItem(index, { image })}
              disabled={disabled}
              error={errorFor(`items.${index}.image`)}
            />
          </RowShell>
        );
      })}
      {items.length < MAX_ITEMS ? (
        <button
          type="button"
          className="ds-btn ds-btn--secondary aed-add"
          disabled={disabled}
          onClick={() => {
            touchRow("items");
            update({ items: [...items, emptyItem()] });
          }}
        >
          Adicionar item
        </button>
      ) : null}
    </div>
  );
}
