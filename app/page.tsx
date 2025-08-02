'use client';

import { useState, useRef, useEffect } from 'react';
import { Chess, Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import Engine from '../src/utils/engine'; // Assuming this is your given engine file

export default function AnalysisBoardPage() {
  // --- Game and Engine State ---
  const [engine, setEngine] = useState<Engine | null>(null);
  const chessGameRef = useRef(new Chess());
  const [position, setPosition] = useState(chessGameRef.current.fen());
  const [fenInput, setFenInput] = useState(position);
  const [allowDragging, setAllowDragging] = useState(true);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);

  // --- Engine Analysis State ---
  const [positionEvaluation, setPositionEvaluation] = useState(0);
  const [depth, setDepth] = useState(0);
  const [bestLine, setBestLine] = useState('');
  const [possibleMate, setPossibleMate] = useState('');

  // --- Player/Engine Mode State ---
  const [whiteMode, setWhiteMode] = useState<'player' | 'engine'>('player');
  const [blackMode, setBlackMode] = useState<'player' | 'engine'>('engine');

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
          chessGameRef.current.turn() === 'w'
            ? evalInPawns
            : -evalInPawns;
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
    setMoveHistory(newGame.history());  // Replace history with full moves from the FEN
    setFenInput(newFen);
    engine.stop();
    setBestLine('');
    setPositionEvaluation(0);
    setDepth(0);
    setPossibleMate('');
  } catch (error) {
    console.error('Invalid FEN string:', error);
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
    setBestLine('');
    setPositionEvaluation(0);
    setDepth(0);
    setPossibleMate('');
  };

  // --- Only allow moves from human if their mode is "player" ---
  const onPieceDrop = (sourceSquare: Square, targetSquare: Square): boolean => {
    const turn = chessGameRef.current.turn(); // 'w' or 'b'
    if ((turn === 'w' && whiteMode !== 'player') ||
        (turn === 'b' && blackMode !== 'player')) {
      return false;
    }

    const gameCopy = new Chess(position);

    const move = gameCopy.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });

    if (!move) {
      console.error('Invalid move attempted');
      return false;
    }

    chessGameRef.current = gameCopy;
    setPossibleMate('');
    setPosition(gameCopy.fen());
    setMoveHistory(prev => [...prev, move.san]);
    engine && engine.stop();
    setBestLine('');
    return true;
};


  // --- react-chessboard allowDrag Option: only allow for player's turn ---
  function allowDrag({ piece, sourceSquare }: { piece: string, sourceSquare: Square }) {
    const turn = chessGameRef.current.turn();
    if ((turn === 'w' && whiteMode !== 'player') ||
        (turn === 'b' && blackMode !== 'player')) {
      return false;
    }
    // Optionally: only allow dragging of pieces whose color matches the turn
    if ((turn === 'w' && !piece.startsWith('w')) ||
        (turn === 'b' && !piece.startsWith('b'))) {
      return false;
    }
    return true;
  }

  // --- Automatically make the engine move if enabled and it's their turn ---
  useEffect(() => {
    if (!engine) return;
    const turn = chessGameRef.current.turn();
    const isEngineTurn =
      (turn === 'w' && whiteMode === 'engine') ||
      (turn === 'b' && blackMode === 'engine');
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
            promotion: 'q',
          });
          if (move) {
            setPossibleMate('');
            setPosition(chessGameRef.current.fen());
            setBestLine('');
            setMoveHistory(prev => [...prev, move.san]); // <-- add this line
          }
        }
      });
    }
  // Include the player/engine modes so engine plays if mode is toggled
  }, [position, engine, whiteMode, blackMode]);

  // --- Analyze position whenever it changes ---
  useEffect(() => {
    setFenInput(position);
    if (engine && !chessGameRef.current.isGameOver() && !chessGameRef.current.isDraw()) {
      findBestMove();
    }
  }, [position, engine]);

  // --- Prepare the best move arrow for Chessboard visualization ---
  const bestMove = bestLine?.split(' ')?.[0];
  const arrows = bestMove
    ? [{
        startSquare: bestMove.substring(0, 2) as Square,
        endSquare: bestMove.substring(2, 4) as Square,
        color: 'rgb(0, 200, 0)'
      }]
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

  // --- Render ---
  return (
  <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
    {/* Left side: Chessboard and controls */}
    <div className="max-w-xl mx-auto p-4" style={{ flex: '1 1 auto' }}>
      <h2 className="text-xl font-bold mb-4">Chess Analysis Board</h2>

      {/* Player/Engine selection */}
      <div className="flex gap-4 mb-2">
        <div>
          <label className="mr-2">White:</label>
          <select
            value={whiteMode}
            onChange={e => setWhiteMode(e.target.value as any)}
            className="bg-gray-200 dark:bg-gray-700 p-1 rounded"
          >
            <option value="player">Player</option>
            <option value="engine">Engine</option>
          </select>
        </div>
        <div>
          <label className="mr-2">Black:</label>
          <select
            value={blackMode}
            onChange={e => setBlackMode(e.target.value as any)}
            className="bg-gray-200 dark:bg-gray-700 p-1 rounded"
          >
            <option value="player">Player</option>
            <option value="engine">Engine</option>
          </select>
        </div>
      </div>

      {/* Chessboard */}
      <Chessboard
        options={{
          position,
          onPieceDrop: handlePieceDrop,
          boardOrientation: 'white',
          allowDragging,
          darkSquareStyle: { backgroundColor: '#759454' },
          lightSquareStyle: { backgroundColor: '#ebebd0' },
          arrows,
        }}
      />

      {/* Info Section */}
      <div className="my-4 space-y-1">
        <div>
          <span className="font-medium">Evaluation:</span>{' '}
          {possibleMate ? `#${possibleMate}` : positionEvaluation.toFixed(2)}
          {'  '}
          <span className="text-xs text-gray-500 ml-2">Depth: {depth}</span>
        </div>
        <div>
          <span className="font-medium">Best Line:</span>{' '}
          <span className="text-green-800/80">{bestLine || 'Calculating...'}</span>
        </div>
        <div className="mt-3">
          <span className="font-medium mr-2">FEN:</span>
          <input
            type="text"
            value={fenInput}
            onChange={e => setFenInput(e.target.value)}
            className="w-full bg-gray-700 text-white p-2 rounded border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
            placeholder="Enter FEN string..."
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleSetFen}
              className="bg-blue-600 text-white px-4 py-1 rounded hover:bg-blue-700"
            >
              Set FEN
            </button>
            <button
              onClick={handleReset}
              className="bg-red-600 text-white px-4 py-1 rounded hover:bg-red-700"
            >
              Reset Board
            </button>
          </div>
        </div>
      </div>

      <p className="text-xs text-gray-600 mt-3">
        Make moves or enter a FEN to analyze a position.
        The green arrow shows Stockfish's suggested move.
      </p>
    </div>

    {/* Right side: Move history */}
    <div style={{ width: '220px', background: '#f4f4f4', borderRadius: '8px', padding: '10px' }}>
      <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '1rem' }}>Move History</h3>
      <ol style={{ paddingLeft: '20px', fontSize: '0.95rem' }}>
        {moveHistory.length === 0 && <li style={{ color: '#888' }}>No moves yet</li>}
        {Array.from({ length: Math.ceil(moveHistory.length / 2) }).map((_, i) => {
          const whiteMove = moveHistory[i * 2];
          const blackMove = moveHistory[i * 2 + 1];
          return (
            <li key={i} style={{ marginBottom: '0.25rem' }}>
              <strong>{i + 1}.</strong>{' '}
              <span style={{ marginRight: '1rem' }}>{whiteMove}</span>
              <span>{blackMove || ''}</span>
            </li>
          );
        })}
      </ol>
    </div>
  </div>
);
}
