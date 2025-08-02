"use client";

import { useState, useRef, useEffect } from "react";
import { Chess, Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import Engine from "../src/utils/engine"; // Assuming this is your given engine file

export default function AnalysisBoardPage() {
  // --- Game and Engine State ---
  const [engine, setEngine] = useState<Engine | null>(null);
  const chessGameRef = useRef(new Chess());
  const [position, setPosition] = useState(chessGameRef.current.fen());
  const [fenInput, setFenInput] = useState(position);
  const [allowDragging, setAllowDragging] = useState(true);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [boardDesign, setBoardDesign] = useState("default");
  const [illegalMoveMsg, setIllegalMoveMsg] = useState("");
  const [showEngineArrows, setShowEngineArrows] = useState(true); // default is on

  // --- Engine Analysis State ---
  const [positionEvaluation, setPositionEvaluation] = useState(0);
  const [depth, setDepth] = useState(0);
  const [bestLine, setBestLine] = useState("");
  const [possibleMate, setPossibleMate] = useState("");

  // --- Player/Engine Mode State ---
  const [whiteMode, setWhiteMode] = useState<"player" | "engine">("player");
  const [blackMode, setBlackMode] = useState<"player" | "engine">("engine");

  // --- Stockfish engine initialization ---
  useEffect(() => {
    setEngine(new Engine());
  }, []);

  // --- Board Evaluation/Analysis ---
  function findBestMove() {
    if (!engine) return;
    engine.evaluatePosition(position, 18);
    engine.onMessage(({ positionEvaluation, possibleMate, pv, depth }) => {
      if (depth && depth < 10) return; // Ignore shallow results
      if (positionEvaluation) {
        // Always present from White's perspective!
        const evalInPawns = Number(positionEvaluation) / 100;
        const perspectiveEval =
          chessGameRef.current.turn() === "w" ? evalInPawns : -evalInPawns;
        setPositionEvaluation(perspectiveEval);
      }
      if (possibleMate) setPossibleMate(possibleMate);
      if (depth) setDepth(depth);
      if (pv) setBestLine(pv);
    });
  }

  // --- Handle changing the board position (FEN) ---
  const handleSetFen = () => {
    if (!engine) return;
    try {
      const newGame = new Chess(fenInput);
      chessGameRef.current = newGame;
      const newFen = newGame.fen();
      setPosition(newFen);
      setMoveHistory(newGame.history()); // Replace history with full moves from the FEN
      setFenInput(newFen);
      engine.stop();
      setBestLine("");
      setPositionEvaluation(0);
      setDepth(0);
      setPossibleMate("");
    } catch (error) {
      console.error("Invalid FEN string:", error);
      setFenInput(position);
    }
  };

  // --- Reset the board to the starting position ---
  const handleReset = () => {
    if (!engine) return;
    engine.stop();
    chessGameRef.current.reset();
    const newFen = chessGameRef.current.fen();
    setPosition(newFen);
    setMoveHistory([]);
    setFenInput(newFen);
    setBestLine("");
    setPositionEvaluation(0);
    setDepth(0);
    setPossibleMate("");
  };

  // --- Only allow moves from human if their mode is "player" ---
  const onPieceDrop = (sourceSquare: Square, targetSquare: Square): boolean => {
    const turn = chessGameRef.current.turn(); // 'w' or 'b'
    if (
      (turn === "w" && whiteMode !== "player") ||
      (turn === "b" && blackMode !== "player")
    ) {
      return false;
    }

    const gameCopy = new Chess(position);

    let move;
    try {
      move = gameCopy.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });
    } catch (error) {
      setIllegalMoveMsg("Illegal move");

      return false;
    }

    if (!move) {
      // console.error("Invalid move attempted");   // <-- remove or leave commented
      setIllegalMoveMsg("Illegal move");
      return false;
    }
    setIllegalMoveMsg(""); // clear previous message

    chessGameRef.current = gameCopy;
    setPossibleMate("");
    setPosition(gameCopy.fen());
    setMoveHistory((prev) => [...prev, move.san]);
    engine && engine.stop();
    setBestLine("");
    return true;
  };

  // --- react-chessboard allowDrag Option: only allow for player's turn ---
  function allowDrag({
    piece,
    sourceSquare,
  }: {
    piece: string;
    sourceSquare: Square;
  }) {
    const turn = chessGameRef.current.turn();
    if (
      (turn === "w" && whiteMode !== "player") ||
      (turn === "b" && blackMode !== "player")
    ) {
      return false;
    }
    // Optionally: only allow dragging of pieces whose color matches the turn
    if (
      (turn === "w" && !piece.startsWith("w")) ||
      (turn === "b" && !piece.startsWith("b"))
    ) {
      return false;
    }
    return true;
  }

  // --- Automatically make the engine move if enabled and it's their turn ---
  useEffect(() => {
    if (!engine) return;
    const turn = chessGameRef.current.turn();
    const isEngineTurn =
      (turn === "w" && whiteMode === "engine") ||
      (turn === "b" && blackMode === "engine");
    if (
      !chessGameRef.current.isGameOver() &&
      !chessGameRef.current.isDraw() &&
      isEngineTurn
    ) {
      // Let the engine play its move
      engine.evaluatePosition(position, 18);
      let handled = false;
      engine.onMessage(({ bestMove }) => {
        if (handled) return; // Prevent handling multiple times
        if (bestMove) {
          handled = true;
          const move = chessGameRef.current.move({
            from: bestMove.substring(0, 2),
            to: bestMove.substring(2, 4),
            promotion: "q",
          });
          if (move) {
            setPossibleMate("");
            setPosition(chessGameRef.current.fen());
            setBestLine("");
            setMoveHistory((prev) => [...prev, move.san]); // <-- add this line
          }
        }
      });
    }
    // Include the player/engine modes so engine plays if mode is toggled
  }, [position, engine, whiteMode, blackMode]);

  // --- Analyze position whenever it changes ---
  useEffect(() => {
    setFenInput(position);
    if (
      engine &&
      !chessGameRef.current.isGameOver() &&
      !chessGameRef.current.isDraw()
    ) {
      findBestMove();
    }
  }, [position, engine]);

  // --- Prepare the best move arrow for Chessboard visualization ---
  const bestMove = bestLine?.split(" ")?.[0];
  const arrows =
    showEngineArrows && bestMove
      ? [
          {
            startSquare: bestMove.substring(0, 2) as Square,
            endSquare: bestMove.substring(2, 4) as Square,
            color: "rgb(0, 200, 0)",
          },
        ]
      : [];

  // --- Helper for react-chessboard onPieceDrop signature ---
  const handlePieceDrop = ({
    sourceSquare,
    targetSquare,
  }: {
    sourceSquare: string;
    targetSquare: string | null;
  }) => {
    return onPieceDrop(sourceSquare as Square, targetSquare as Square);
  };

  const boardThemes = {
    default: {
      darkSquareStyle: { backgroundColor: "#759454" },
      lightSquareStyle: { backgroundColor: "#ebebd0" },
    },
    green: {
      darkSquareStyle: { backgroundColor: "#3f704d" },
      lightSquareStyle: { backgroundColor: "#f0fff0" },
    },
    blue: {
      darkSquareStyle: { backgroundColor: "#355c7d" },
      lightSquareStyle: { backgroundColor: "#b6c6e1" },
    },
  };
  function getGameStatus() {
    const game = chessGameRef.current;
    if (game.isGameOver()) {
      if (game.isCheckmate()) {
        return (
          "Checkmate! " + (game.turn() === "w" ? "Black" : "White") + " wins!"
        );
      } else if (game.isStalemate()) {
        return "Stalemate! Draw.";
      } else if (game.isDraw()) {
        return "Draw!";
      }
      return "Game over!";
    } else if (game.inCheck()) {
      return (game.turn() === "w" ? "White" : "Black") + " is in check.";
    }
    return (game.turn() === "w" ? "White" : "Black") + " to move.";
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 font-sans">
      <div className="flex flex-col md:flex-row gap-6">
        {/* Main Content: Chessboard */}
        <div className="md:w-2/3 lg:w-3/4 flex justify-center items-center">
          {/* Chessboard */}
          <div className="w-full max-w-md">
            {" "}
            {/* <-- ADD THIS WRAPPER */}
            <Chessboard
              options={{
                position,
                onPieceDrop: handlePieceDrop,
                boardOrientation: "white",
                allowDragging,
                darkSquareStyle: (boardThemes as any)[boardDesign]
                  .darkSquareStyle,
                lightSquareStyle: (boardThemes as any)[boardDesign]
                  .lightSquareStyle,
                arrows,
              }}
            />
          </div>
        </div>

        {/* Sidebar: Controls, Analysis, and Move History */}
        <div className="md:w-1/3 lg:w-1/4 bg-gray-100 dark:bg-gray-800 p-4 rounded-lg flex flex-col h-full md:max-h-[85vh] overflow-y-auto shadow-lg">
          {/* Analysis Section */}
          <div className="mb-4">
            <h3 className="text-lg font-bold mb-2">Analysis</h3>
            <div className="space-y-2 p-3 bg-gray-200 dark:bg-gray-700 rounded-md shadow-inner">
              <div>
                <span className="font-medium text-sm">Evaluation:</span>{" "}
                <span className="font-mono text-base">
                  {possibleMate
                    ? `#${possibleMate}`
                    : positionEvaluation.toFixed(2)}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                  (Depth: {depth})
                </span>
              </div>

              {/* MODIFIED LINE BELOW */}
              <div className="h-10 flex items-center overflow-hidden whitespace-nowrap">
                <span className="font-medium text-sm">Best Line:</span>{" "}
                <span className="text-green-700 dark:text-green-400 font-mono text-sm truncate">
                  {bestLine || "Calculating..."}
                </span>
              </div>
            </div>
          </div>

          {/* Move History Section */}
          <div className="mb-4 flex-grow overflow-y-auto">
            <h3 className="text-lg font-bold mb-2">Move History</h3>
            <div className="p-2 border rounded-md h-48 bg-white dark:bg-gray-900 shadow-sm">
              <ol className="list-decimal list-inside text-sm space-y-1">
                {moveHistory.length === 0 && (
                  <li className="text-gray-500 italic">No moves yet</li>
                )}
                {Array.from({ length: Math.ceil(moveHistory.length / 2) }).map(
                  (_, i) => {
                    const whiteMove = moveHistory[i * 2];
                    const blackMove = moveHistory[i * 2 + 1];
                    return (
                      <li key={i}>
                        <span className="font-semibold inline-block w-16">
                          {whiteMove}
                        </span>
                        <span className="font-semibold">{blackMove || ""}</span>
                      </li>
                    );
                  }
                )}
              </ol>
            </div>
          </div>

          {/* Controls Section */}
          <div>
            <h3 className="text-lg font-bold mb-2">Controls</h3>

            {/* Player/Engine Selection */}
            <div className="flex gap-4 mb-3">
              <div className="flex-1">
                <label className="block text-sm font-medium mb-1">White</label>
                <select
                  value={whiteMode}
                  onChange={(e) =>
                    setWhiteMode(e.target.value as "player" | "engine")
                  }
                  className="w-full bg-gray-200 dark:bg-gray-700 p-2 rounded border border-gray-300 dark:border-gray-600 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="player">Player</option>
                  <option value="engine">Engine</option>
                </select>
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium mb-1">Black</label>
                <select
                  value={blackMode}
                  onChange={(e) =>
                    setBlackMode(e.target.value as "player" | "engine")
                  }
                  className="w-full bg-gray-200 dark:bg-gray-700 p-2 rounded border border-gray-300 dark:border-gray-600 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="player">Player</option>
                  <option value="engine">Engine</option>
                </select>
              </div>
            </div>
            {/* Board Design Selection */}
            <div className="mb-3">
              <label className="block text-sm font-medium mb-1">
                Board Design
              </label>
              <select
                value={boardDesign}
                onChange={(e) => setBoardDesign(e.target.value)}
                className="w-full bg-gray-200 dark:bg-gray-700 p-2 rounded border border-gray-300 dark:border-gray-600 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="default">Default</option>
                <option value="green">Green</option>
                <option value="blue">Blue</option>
              </select>
            </div>
            <label className="flex items-center gap-2 mt-2">
              <input
                type="checkbox"
                checked={showEngineArrows}
                onChange={() => setShowEngineArrows((v) => !v)}
              />
              Show engine suggestion arrows
            </label>
            {illegalMoveMsg && (
              <div className="text-red-600 text-sm font-semibold mb-2">
                {illegalMoveMsg}
              </div>
            )}
            <div className="mb-2 p-2 font-bold bg-gray-100 dark:bg-gray-800 rounded">
              {getGameStatus()}
            </div>
            

            {/* FEN Input and Board Actions */}
            <div className="space-y-2">
              <div>
                <label className="block text-sm font-medium mb-1">
                  FEN String
                </label>
                <input
                  type="text"
                  value={fenInput}
                  onChange={(e) => setFenInput(e.target.value)}
                  className="w-full bg-white dark:bg-gray-900 p-2 rounded border border-gray-300 dark:border-gray-600 text-xs shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter FEN string..."
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSetFen}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium transition-colors duration-200 shadow-md"
                >
                  Set FEN
                </button>
                <button
                  onClick={handleReset}
                  className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 text-sm font-medium transition-colors duration-200 shadow-md"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
