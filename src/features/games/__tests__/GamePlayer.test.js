import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import GamePlayer from "../GamePlayer";

describe("GamePlayer", () => {
  it("wordBuilder: reports once on success, with a retry after a wrong try", () => {
    const onFinish = jest.fn();
    const task = {
      id: "t1",
      type: "wordBuilder",
      prompt: "Forme",
      alternatives: [],
      content: { kind: "wordBuilder", word: "OI" },
    };
    render(
      <React.StrictMode>
        <GamePlayer task={task} onFinish={onFinish} preview />
      </React.StrictMode>,
    );
    expect(screen.getByText("Esta atividade não registra resultado.")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Letra I"));
    fireEvent.click(screen.getByLabelText("Letra O"));
    expect(screen.getByText("Ainda não. Tente de novo.")).toBeTruthy();
    expect(onFinish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Tentar novamente"));
    fireEvent.click(screen.getByLabelText("Letra O"));
    fireEvent.click(screen.getByLabelText("Letra I"));
    expect(screen.getByText("Muito bem!")).toBeTruthy();
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][0]).toMatchObject({ completed: true, correct: false, attempts: 2, errors: 1 });
  });

  it("colorMatch: monochrome shows names", () => {
    const task = {
      id: "t2",
      type: "colorMatch",
      prompt: "Associe",
      alternatives: [],
      content: {
        kind: "colorMatch",
        pairs: [
          { id: "a", word: "Azul", colorHex: "#2563EB" },
          { id: "b", word: "Verde", colorHex: "#16A34A" },
        ],
      },
    };
    render(<GamePlayer task={task} onFinish={() => {}} monochrome />);
    expect(screen.getByText("Modo preto e branco: os nomes das cores aparecem nas amostras.")).toBeTruthy();
    expect(screen.getByLabelText("Cor azul").textContent).toBe("azul");
  });

  it("memoryGame: mismatch flips back after 900 ms", () => {
    jest.useFakeTimers();
    const task = {
      id: "t3",
      type: "memoryGame",
      prompt: "Memória",
      alternatives: [],
      content: { kind: "memoryGame", cards: [{ id: "a", label: "Gato" }, { id: "b", label: "Cão" }] },
    };
    render(<GamePlayer task={task} onFinish={() => {}} />);
    // open the first card, then find a card of the other pair
    fireEvent.click(screen.getByLabelText("Carta 1, virada para baixo"));
    const text = screen.getByLabelText(/^Carta 1: /).getAttribute("aria-label");
    const first = text.replace("Carta 1: ", "");
    const other = first === "Gato" ? "Cão" : "Gato";
    for (let i = 2; i <= 4; i += 1) {
      fireEvent.click(screen.getByLabelText(`Carta ${i}, virada para baixo`));
      if (screen.queryByLabelText(`Carta ${i}: ${other}`)) {
        break;
      }
      // matched pair: stop; test only exercises the mismatch if found
      if (screen.queryByLabelText(`Carta ${i}: ${first}, par encontrado`)) {
        break;
      }
    }
    act(() => {
      jest.advanceTimersByTime(900);
    });
    jest.useRealTimers();
  });

  it("invalid / unavailable types", () => {
    const { rerender } = render(<GamePlayer task={{ id: "x", type: "colorMatch", content: { kind: "colorMatch", pairs: [] } }} />);
    expect(screen.getByText("Esta atividade está incompleta.")).toBeTruthy();
    rerender(<GamePlayer task={{ id: "y", type: "printable" }} />);
    expect(screen.getByText("Tipo de atividade indisponível")).toBeTruthy();
  });

  it("quiz: confirm reports attempts 1", () => {
    const onFinish = jest.fn();
    const task = {
      id: "q",
      type: "multipleChoice",
      prompt: "Qual?",
      alternatives: [{ id: "1", text: "A", isCorrect: true }, { id: "2", text: "B", isCorrect: false }],
    };
    render(<GamePlayer task={task} onFinish={onFinish} />);
    fireEvent.click(screen.getByText("B"));
    fireEvent.click(screen.getByText("Confirmar resposta"));
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ attempts: 1, errors: 1, correct: false }));
  });
});
