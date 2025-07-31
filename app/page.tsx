'use client';

import { useState, useEffect, useCallback } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { Square } from 'chess.js';

interface StockfishWorker {
  postMessage: (message: string) => void;
  addEventListener: (event: string, callback: (e: MessageEvent) => void) => void;
  terminate: () => void;
}

export default function ChessGame() {
  const [game, setGame] = useState(new Chess());
  const [gamePosition, setGamePosition] = useState(game.fen());
  const [stockfish, setStockfish] = useState<StockfishWorker | null>(null);
  const [engineThinking, setEngineThinking] = useState(false);
  const [gameStatus, setGameStatus] = useState('');
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState(1000); // Stockfish thinking time in ms

  // Initialize Stockfish engine
  useEffect(() => {
    let worker: StockfishWorker | null = null;

    const initializeStockfish = async () => {
      try {
        // Create a web worker for Stockfish
        const stockfishWorker = new Worker('/stockfish/stockfish.js') as StockfishWorker;
        
        stockfishWorker.addEventListener('message', (e) => {
          const message = e.data;
          
          if (message.includes('bestmove')) {
            const bestMove = message.split(' ')[1];
            if (bestMove && bestMove !== '(none)') {
              makeEngineMove(bestMove);
            }
            setEngineThinking(false);
          }
        });

        // Initialize UCI protocol
        stockfishWorker.postMessage('uci');
        stockfishWorker.postMessage('ucinewgame');
        
        setStockfish(stockfishWorker);
        worker = stockfishWorker;
      } catch (error) {
        console.error('Failed to initialize Stockfish:', error);
        // Fallback: Use random moves if Stockfish fails to load
        setTimeout(() => {
          makeRandomMove();
        }, 1000);
      }
    };

    initializeStockfish();

    return () => {
      if (worker) {
        worker.terminate();
      }
    };
  }, []);

  // Update game status
  useEffect(() => {
    if (game.isCheckmate()) {
      setGameStatus(`Checkmate! ${game.turn() === 'w' ? 'Black' : 'White'} wins!`);
    } else if (game.isDraw()) {
      setGameStatus('Game is a draw!');
    } else if (game.isCheck()) {
      setGameStatus(`${game.turn() === 'w' ? 'White' : 'Black'} is in check!`);
    } else {
      setGameStatus(`${game.turn() === 'w' ? 'White' : 'Black'} to move`);
    }
  }, [game]);

  const makeEngineMove = useCallback((move: string) => {
    const gameCopy = new Chess(game.fen());
    
    try {
      const moveObj = gameCopy.move({
        from: move.slice(0, 2) as Square,
        to: move.slice(2, 4) as Square,
        promotion: move[4] as any // Handle pawn promotion
      });
      
      if (moveObj) {
        setGame(gameCopy);
        setGamePosition(gameCopy.fen());
        setMoveHistory(prev => [...prev, moveObj.san]);
      }
    } catch (error) {
      console.error('Invalid engine move:', error);
    }
  }, [game]);

  const makeRandomMove = useCallback(() => {
    const gameCopy = new Chess(game.fen());
    const possibleMoves = gameCopy.moves();
    
    if (possibleMoves.length > 0) {
      const randomIndex = Math.floor(Math.random() * possibleMoves.length);
      const move = gameCopy.move(possibleMoves[randomIndex]);
      
      if (move) {
        setGame(gameCopy);
        setGamePosition(gameCopy.fen());
        setMoveHistory(prev => [...prev, move.san]);
      }
    }
    setEngineThinking(false);
  }, [game]);

  const requestEngineMove = useCallback(() => {
    if (stockfish && !game.isGameOver() && game.turn() === 'b') {
      setEngineThinking(true);
      
      // Send position to Stockfish
      stockfish.postMessage(`position fen ${game.fen()}`);
      stockfish.postMessage(`go movetime ${difficulty}`);
    } else if (!stockfish && game.turn() === 'b') {
      // Fallback to random moves
      setEngineThinking(true);
      setTimeout(makeRandomMove, 500);
    }
  }, [stockfish, game, difficulty, makeRandomMove]);

  // Use correct PieceDropHandlerArgs signature for onPieceDrop
  const onPieceDrop = ({ sourceSquare, targetSquare, piece }: {
    sourceSquare: string;
    targetSquare: string | null;
    piece: { isSparePiece: boolean; pieceType: string; position: string };
  }) => {
    if (engineThinking || game.turn() !== 'w') {
      return false;
    }
    if (!sourceSquare || !targetSquare) {
      return false;
    }
    const gameCopy = new Chess(game.fen());
    try {
      const move = gameCopy.move({
        from: sourceSquare as Square,
        to: targetSquare as Square,
        promotion: 'q' // Always promote to queen for simplicity
      });
      if (move) {
        setGame(gameCopy);
        setGamePosition(gameCopy.fen());
        setMoveHistory(prev => [...prev, move.san]);
        // Request engine move after player move
        setTimeout(() => {
          requestEngineMove();
        }, 250);
        return true;
      }
    } catch (error) {
      return false;
    }
    return false;
  };

  const resetGame = () => {
    const newGame = new Chess();
    setGame(newGame);
    setGamePosition(newGame.fen());
    setMoveHistory([]);
    setEngineThinking(false);
    
    if (stockfish) {
      stockfish.postMessage('ucinewgame');
    }
  };

  // Chessboard options with onPieceDrop wired
  const chessboardOptions = {
    id: "chess-board",
    position: gamePosition,
    boardWidth: 560,
    darkSquareStyle: {
      backgroundColor: '#759454'
    },
    lightSquareStyle: {
      backgroundColor: '#ebebd0'
    },
    onPieceDrop,
  };

  const flipBoard = () => {
    // This would require state to track board orientation
    // For now, we'll implement a simple flip by changing perspective
  };

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="container mx-auto px-4">
        <h1 className="text-4xl font-bold text-center mb-8 text-gray-800">
          Chess vs Stockfish
        </h1>
        
        <div className="flex flex-col lg:flex-row gap-8 max-w-6xl mx-auto">
          {/* Chessboard */}
          <div className="flex-1">
            <div className="bg-white p-4 rounded-lg shadow-lg">
              {/* <Chessboard
                position={gamePosition}
                onPieceDrop={onDrop}
                customBoardStyle={{
                  borderRadius: '8px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                }}
                customDarkSquareStyle={{ backgroundColor: '#779952' }}
                customLightSquareStyle={{ backgroundColor: '#edeed1' }}
                boardWidth={Math.min(500, typeof window !== 'undefined' ? window.innerWidth - 100 : 500)}
              /> */}
              <Chessboard options={chessboardOptions} />
              
              {/* Game status */}
              <div className="mt-4 text-center">
                <p className="text-lg font-semibold text-gray-700">
                  {gameStatus}
                </p>
                {engineThinking && (
                  <p className="text-sm text-blue-600 mt-1">
                    🤔 Stockfish is thinking...
                  </p>
                )}
              </div>
            </div>
          </div>
          
          {/* Game controls and info */}
          <div className="lg:w-80">
            <div className="space-y-4">
              {/* Controls */}
              <div className="bg-white p-4 rounded-lg shadow-lg">
                <h3 className="text-lg font-semibold mb-4">Game Controls</h3>
                
                <div className="space-y-3">
                  <button
                    onClick={resetGame}
                    className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                  >
                    New Game
                  </button>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Difficulty (ms): {difficulty}
                    </label>
                    <input
                      type="range"
                      min="100"
                      max="5000"
                      step="100"
                      value={difficulty}
                      onChange={(e) => setDifficulty(Number(e.target.value))}
                      className="w-full"
                    />
                    <div className="text-xs text-gray-500 mt-1">
                      Lower = Easier, Higher = Harder
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Game info */}
              <div className="bg-white p-4 rounded-lg shadow-lg">
                <h3 className="text-lg font-semibold mb-4">Game Info</h3>
                
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>You play as:</span>
                    <span className="font-medium">White</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Engine:</span>
                    <span className="font-medium">
                      {stockfish ? 'Stockfish' : 'Random'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Moves played:</span>
                    <span className="font-medium">{moveHistory.length}</span>
                  </div>
                </div>
              </div>
              
              {/* Move history */}
              <div className="bg-white p-4 rounded-lg shadow-lg">
                <h3 className="text-lg font-semibold mb-4">Move History</h3>
                
                <div className="max-h-64 overflow-y-auto">
                  {moveHistory.length === 0 ? (
                    <p className="text-gray-500 text-sm">No moves yet</p>
                  ) : (
                    <div className="space-y-1">
                      {moveHistory.map((move, index) => (
                        <div key={index} className="flex items-center text-sm">
                          <span className="w-8 text-gray-500">
                            {Math.ceil((index + 1) / 2)}.
                          </span>
                          <span className={`font-medium ${
                            index % 2 === 0 ? 'text-blue-600' : 'text-red-600'
                          }`}>
                            {move}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Instructions */}
        <div className="mt-8 max-w-4xl mx-auto">
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <h3 className="text-lg font-semibold mb-4">How to Play</h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-700">
              <div>
                <h4 className="font-medium mb-2">🎯 Objective</h4>
                <p>Checkmate the Stockfish engine by capturing its king!</p>
              </div>
              <div>
                <h4 className="font-medium mb-2">🖱️ Controls</h4>
                <p>Drag and drop pieces to make your moves. You play as White.</p>
              </div>
              <div>
                <h4 className="font-medium mb-2">⚙️ Difficulty</h4>
                <p>Adjust the thinking time slider to change engine strength.</p>
              </div>
              <div>
                <h4 className="font-medium mb-2">🔄 New Game</h4>
                <p>Click "New Game" to reset the board and start over.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}