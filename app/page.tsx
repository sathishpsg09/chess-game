'use client';

import { useState, useRef, useEffect } from 'react';
import { Chess, Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import Engine from '../src/utils/engine';

export default function AnalysisBoardPage() {
  // State to hold the engine instance. It's initialized in a useEffect hook to ensure it only runs on the client.
  const [engine, setEngine] = useState<Engine | null>(null);

  // Use a ref for the chess.js instance to maintain state across renders.
  const chessGameRef = useRef(new Chess());

  // Board position state.
  const [position, setPosition] = useState(chessGameRef.current.fen());
  const [fenInput, setFenInput] = useState(position);

  // Analysis state.
  const [positionEvaluation, setPositionEvaluation] = useState<number>(0);
  const [depth, setDepth] = useState<number>(0);
  const [bestLine, setBestLine] = useState<string>('');
  const [possibleMate, setPossibleMate] = useState<string>('');

  // This useEffect hook initializes the Stockfish engine instance only on the client side.
  useEffect(() => {
    setEngine(new Engine());
  }, []);

  /**
   * Calls the engine to evaluate the current position.
   */
  function findBestMove() {
    // Ensure engine is initialized before using it.
    if (!engine) return;

    engine.evaluatePosition(position, 18);

    engine.onMessage(({ positionEvaluation, possibleMate, pv, depth }) => {
      if (depth && depth < 10) return;

      if (positionEvaluation) {
        const evalInPawns = Number(positionEvaluation) / 100;
        const perspectiveEval = chessGameRef.current.turn() === 'w' ? evalInPawns : -evalInPawns;
        setPositionEvaluation(perspectiveEval);
      }

      if (possibleMate) setPossibleMate(possibleMate);
      if (depth) setDepth(depth);
      if (pv) setBestLine(pv);
    });
  }

  // This useEffect hook triggers analysis when the position changes, if the engine is ready.
  useEffect(() => {
    setFenInput(position);
    if (engine && !chessGameRef.current.isGameOver() && !chessGameRef.current.isDraw()) {
      findBestMove();
    }
  }, [position, engine]); // Re-run when position or engine changes.

  /**
   * Handles piece drops on the board.
   */
  const onPieceDrop = (sourceSquare: Square, targetSquare: Square): boolean => {
    if (!engine) return false;

    const gameCopy = new Chess(position);
    const move = gameCopy.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });

    if (move === null) return false;

    chessGameRef.current = gameCopy;
    setPossibleMate('');
    setPosition(gameCopy.fen());
    engine.stop();
    setBestLine('');
    return true;
  };

  /**
   * Sets the board position from a FEN string.
   */
  const handleSetFen = () => {
    if (!engine) return;

    try {
      const newGame = new Chess(fenInput);
      chessGameRef.current = newGame;
      const newFen = newGame.fen();
      
      setPosition(newFen);
      setFenInput(newFen);
      
      engine.stop();
      setBestLine('');
      setPositionEvaluation(0);
      setDepth(0);
      setPossibleMate('');
    } catch (error) {
      console.error("Invalid FEN string:", error);
      setFenInput(position); 
    }
  };

  // Extract the best move for the arrow visualization.
  const bestMove = bestLine?.split(' ')?.[0];

  // Use correct onPieceDrop signature for react-chessboard
  const handlePieceDrop = ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }) => {
    return onPieceDrop(sourceSquare as Square, targetSquare as Square);
  };

  // Prepare arrows for react-chessboard (Arrow[] type)
  const arrows = bestMove
    ? [{
        startSquare: bestMove.substring(0, 2) as Square,
        endSquare: bestMove.substring(2, 4) as Square,
        color: 'rgb(0, 200, 0)'
      }]
    : [];

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl flex flex-col lg:flex-row gap-8 items-center">
        {/* Chessboard */}
        {/* <div className="flex-1 w-full max-w-lg">
          {/* <Chessboard
            position={position}
            onPieceDrop={onPieceDrop}
            boardWidth={560}
            customBoardStyle={{
              borderRadius: '8px',
              boxShadow: '0 10px 20px rgba(0, 0, 0, 0.5)',
            }}
            customDarkSquareStyle={{ backgroundColor: '#4B5563' }}
            customLightSquareStyle={{ backgroundColor: '#9CA3AF' }}
            customArrows={
              bestMove
                ? [[
                    bestMove.substring(0, 2) as Square,
                    bestMove.substring(2, 4) as Square,
                    'rgb(0, 200, 0)',
                  ]]
                : []
            } */}

        <Chessboard
          options={{
            position,
            onPieceDrop: handlePieceDrop,
            darkSquareStyle: { backgroundColor: '#759454' },
            lightSquareStyle: { backgroundColor: '#ebebd0' },
            arrows,
          }}
        />

        {/* Analysis Info */}
        <div className="lg:w-80 w-full bg-gray-800 p-6 rounded-lg shadow-2xl">
          <h2 className="text-2xl font-bold mb-4 text-center">Analysis</h2>
          
          {!engine && <p className="text-center text-yellow-400">Loading Engine...</p>}

          <div className="space-y-4 text-lg">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-gray-400">Evaluation:</span>
              <span className="font-mono text-xl">
                {possibleMate ? `#${possibleMate}` : positionEvaluation.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="font-semibold text-gray-400">Depth:</span>
              <span className="font-mono text-xl">{depth}</span>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="font-semibold text-gray-400 mb-2">Best Line:</h3>
            <p className="font-mono text-base text-green-400 break-words h-24 overflow-y-auto">
              {bestLine || 'Calculating...'}
            </p>
          </div>
          
          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-400 mb-1">FEN Position</label>
            <div className="flex gap-2">
                <input
                    type="text"
                    value={fenInput}
                    onChange={(e) => setFenInput(e.target.value)}
                    className="w-full bg-gray-700 text-white p-2 rounded border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                    placeholder="Enter FEN string..."
                />
                <button
                    onClick={handleSetFen}
                    className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                >
                    Set
                </button>
            </div>
          </div>

          <div className="mt-6 text-center">
             <button
                onClick={() => {
                  if (!engine) return;
                  engine.stop();
                  chessGameRef.current.reset();
                  const newFen = chessGameRef.current.fen();
                  setPosition(newFen);
                  setFenInput(newFen);
                  setBestLine('');
                  setPositionEvaluation(0);
                  setDepth(0);
                  setPossibleMate('');
                }}
                className="w-full px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
                >
                Reset Board
            </button>
          </div>

          <p className="text-xs text-gray-500 mt-6 text-center">
            Make moves or enter a FEN to analyze a position. The green arrow shows Stockfish's suggested move.
          </p>
        </div>
      </div>
    </div>
  );
}
