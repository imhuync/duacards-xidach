import React, { useState, useRef, useCallback } from 'react';
import { Plus, Trash2, Crown, Check, RotateCcw, Users, Calculator, Trophy } from 'lucide-react';

type Player = {
  id: string;
  name: string;
  score: number;
};

type HistoryEntry = {
  id: string;
  timestamp: string;
  roundNumber: number;
  playerName: string;
  amount: number;
  isDealer: boolean;
};

function SwipeablePlayerItem({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const currentX = useRef(0);
  const isDragging = useRef(false);
  const [offset, setOffset] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const DELETE_THRESHOLD = 80;

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    isDragging.current = true;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging.current) return;
    currentX.current = e.touches[0].clientX;
    const diff = currentX.current - startX.current;

    if (isRevealed) {
      // Already revealed: allow dragging back to the right
      const newOffset = Math.min(0, Math.max(-DELETE_THRESHOLD, -DELETE_THRESHOLD + diff));
      setOffset(newOffset);
    } else {
      // Only allow swipe left (negative diff)
      if (diff < 0) {
        setOffset(Math.max(-DELETE_THRESHOLD - 20, diff));
      }
    }
  }, [isRevealed]);

  const handleTouchEnd = useCallback(() => {
    isDragging.current = false;
    if (isRevealed) {
      // If swiped back to close
      if (offset > -DELETE_THRESHOLD / 2) {
        setOffset(0);
        setIsRevealed(false);
      } else {
        setOffset(-DELETE_THRESHOLD);
      }
    } else {
      if (offset < -DELETE_THRESHOLD / 2) {
        setOffset(-DELETE_THRESHOLD);
        setIsRevealed(true);
      } else {
        setOffset(0);
      }
    }
  }, [isRevealed, offset]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    startX.current = e.clientX;
    isDragging.current = true;
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging.current) return;
    currentX.current = e.clientX;
    const diff = currentX.current - startX.current;
    if (isRevealed) {
      const newOffset = Math.min(0, Math.max(-DELETE_THRESHOLD, -DELETE_THRESHOLD + diff));
      setOffset(newOffset);
    } else {
      if (diff < 0) {
        setOffset(Math.max(-DELETE_THRESHOLD - 20, diff));
      }
    }
  }, [isRevealed]);

  const handleMouseUp = useCallback(() => {
    if (!isDragging.current) return;
    isDragging.current = false;
    if (isRevealed) {
      if (offset > -DELETE_THRESHOLD / 2) {
        setOffset(0);
        setIsRevealed(false);
      } else {
        setOffset(-DELETE_THRESHOLD);
      }
    } else {
      if (offset < -DELETE_THRESHOLD / 2) {
        setOffset(-DELETE_THRESHOLD);
        setIsRevealed(true);
      } else {
        setOffset(0);
      }
    }
  }, [isRevealed, offset]);

  const handleMouseLeave = useCallback(() => {
    if (isDragging.current) {
      handleMouseUp();
    }
  }, [handleMouseUp]);

  return (
    <div ref={containerRef} className="relative overflow-hidden rounded-xl">
      {/* Delete button behind */}
      <div
        className="absolute inset-y-0 right-0 flex items-center justify-center bg-red-500/80 rounded-r-xl overflow-hidden"
        style={{
          width: offset < 0 ? `${Math.abs(offset)}px` : '0px',
          transition: isDragging.current ? 'none' : 'width 0.3s ease-out',
        }}
      >
        <button
          onClick={onDelete}
          className="flex flex-col items-center gap-1 text-white w-20 shrink-0"
        >
          <Trash2 className="w-5 h-5" />
          <span className="text-[10px] font-medium">Xóa</span>
        </button>
      </div>

      {/* Foreground content */}
      <div
        className="relative z-10"
        style={{
          transform: `translateX(${offset}px)`,
          transition: isDragging.current ? 'none' : 'transform 0.3s ease-out',
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      >
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [dealerId, setDealerId] = useState<string | null>(null);
  const [roundInputs, setRoundInputs] = useState<Record<string, string>>({});
  const [newPlayerName, setNewPlayerName] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [roundCount, setRoundCount] = useState(0);

  const handleSetDealer = (id: string) => {
    if (dealerId !== id) {
      setDealerId(id);
    }
  };

  const addPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;
    const newPlayer = { id: Date.now().toString(), name: newPlayerName.trim(), score: 0 };
    const newPlayers = [...players, newPlayer];
    setPlayers(newPlayers);
    if (!dealerId) setDealerId(newPlayer.id);
    setNewPlayerName('');
  };

  const removePlayer = (id: string) => {
    const newPlayers = players.filter(p => p.id !== id);
    setPlayers(newPlayers);
    if (dealerId === id) {
      setDealerId(newPlayers.length > 0 ? newPlayers[0].id : null);
    }
    const newInputs = { ...roundInputs };
    delete newInputs[id];
    setRoundInputs(newInputs);
  };

  const handleScoreChange = (id: string, value: string) => {
    // Only allow numbers and minus sign
    if (value === '' || value === '-' || !isNaN(Number(value))) {
      setRoundInputs(prev => ({ ...prev, [id]: value }));
    }
  };

  const modifyScore = (id: string, amount: number) => {
    const current = parseInt(roundInputs[id] || '0', 10) || 0;
    setRoundInputs(prev => ({ ...prev, [id]: String(current + amount) }));
  };

  const applyScores = () => {
    if (!dealerId) return;

    let dealerScoreChange = 0;
    const playerChanges: Record<string, number> = {};
    const newHistoryEntries: HistoryEntry[] = [];
    const timestamp = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const currentRound = roundCount + 1;

    players.forEach(p => {
      if (p.id !== dealerId) {
        const change = parseInt(roundInputs[p.id] || '0', 10);
        if (!isNaN(change) && change !== 0) {
          playerChanges[p.id] = change;
          dealerScoreChange -= change;

          newHistoryEntries.push({
            id: Math.random().toString(36).substr(2, 9),
            timestamp,
            roundNumber: currentRound,
            playerName: p.name,
            amount: change,
            isDealer: false
          });
        }
      }
    });

    if (Object.keys(playerChanges).length === 0) return;

    // Add dealer entry
    const dealer = players.find(p => p.id === dealerId);
    if (dealer) {
      newHistoryEntries.push({
        id: Math.random().toString(36).substr(2, 9),
        timestamp,
        roundNumber: currentRound,
        playerName: dealer.name,
        amount: dealerScoreChange,
        isDealer: true
      });
    }

    setPlayers(players.map(p => {
      if (p.id === dealerId) {
        return { ...p, score: p.score + dealerScoreChange };
      }
      if (playerChanges[p.id] !== undefined) {
        return { ...p, score: p.score + playerChanges[p.id] };
      }
      return p;
    }));

    setHistory(prev => [...newHistoryEntries, ...prev].slice(0, 100));
    setRoundCount(currentRound);
    setRoundInputs({});
  };

  const resetGame = () => {
    if (window.confirm('Bạn có chắc chắn muốn làm mới toàn bộ điểm số và lịch sử?')) {
      setPlayers(players.map(p => ({ ...p, score: 0 })));
      setRoundInputs({});
      setHistory([]);
      setRoundCount(0);
    }
  };

  const totalSystemScore = players.reduce((sum, p) => sum + p.score, 0);

  return (
    <div className="min-h-screen p-3 sm:p-4 md:p-8 max-w-5xl mx-auto space-y-4 sm:space-y-8">
      <header className="text-center space-y-1 py-2 sm:py-4">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight drop-shadow-lg" style={{ fontFamily: "'Russo One', sans-serif" }}>
          DUACARDS
        </h1>
        <p className="text-white/80 font-medium text-sm sm:text-base" style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}>Tính điểm Xì Dách</p>
      </header>

      <div className="flex flex-col gap-4 sm:gap-8">
        {/* Section 1: Tính điểm ván hiện tại */}
        <section className="glass-panel p-4 sm:p-6 min-h-[300px] sm:min-h-[400px] flex flex-col">
          <div className="flex items-center gap-2 mb-6">
            <Calculator className="w-6 h-6" />
            <h2 className="text-xl font-semibold">Ván Hiện Tại</h2>
          </div>

          {!dealerId ? (
            <div className="flex-1 flex items-center justify-center text-white/50 text-center p-4 sm:p-8 bg-black/10 rounded-xl border border-white/5 text-sm sm:text-base">
              Hãy thêm người chơi và chọn một Nhà Cái để bắt đầu tính điểm.
            </div>
          ) : players.length < 2 ? (
            <div className="flex-1 flex items-center justify-center text-white/50 text-center p-4 sm:p-8 bg-black/10 rounded-xl border border-white/5 text-sm sm:text-base">
              Cần ít nhất 2 người chơi.
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <div className="space-y-3 sm:space-y-4 flex-1 overflow-y-auto pr-1 sm:pr-2 custom-scrollbar mb-4 sm:mb-6">
                {players.filter(p => p.id !== dealerId).map(player => (
                  <div key={player.id} className="glass-item flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 p-3 sm:p-4">
                    <span className="font-medium text-base sm:text-lg truncate max-w-[150px]">{player.name}</span>
                    <div className="flex items-center gap-1.5 sm:gap-2 justify-center">
                      <button
                        onClick={() => modifyScore(player.id, -5)}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-red-400/20 text-red-200 hover:bg-red-400/40 transition-colors font-bold text-sm sm:text-base"
                      >-5</button>
                      <button
                        onClick={() => modifyScore(player.id, -1)}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-red-400/10 text-red-200 hover:bg-red-400/30 transition-colors font-bold text-sm sm:text-base"
                      >-1</button>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={roundInputs[player.id] || ''}
                        onChange={(e) => handleScoreChange(player.id, e.target.value)}
                        placeholder="0"
                        className="glass-input w-16 sm:w-20 text-center text-lg sm:text-xl font-bold px-1 sm:px-2"
                      />
                      <button
                        onClick={() => modifyScore(player.id, 1)}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-green-400/10 text-green-200 hover:bg-green-400/30 transition-colors font-bold text-sm sm:text-base"
                      >+1</button>
                      <button
                        onClick={() => modifyScore(player.id, 5)}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-green-400/20 text-green-200 hover:bg-green-400/40 transition-colors font-bold text-sm sm:text-base"
                      >+5</button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 sm:pt-6 border-t border-white/10 mt-auto">
                <div className="flex flex-col sm:flex-row justify-between items-center mb-3 sm:mb-4 text-xs sm:text-sm text-white/70 gap-1.5 sm:gap-2 text-center sm:text-left">
                  <span>* Nhập số điểm thắng/thua của người chơi.</span>
                  <span className="bg-white/10 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full">Nhà cái sẽ tự động được tính.</span>
                </div>
                <button
                  onClick={applyScores}
                  className="w-full glass-button bg-gradient-to-r from-green-400/40 to-emerald-500/40 hover:from-green-400/50 hover:to-emerald-500/50 py-3 sm:py-4 text-base sm:text-lg shadow-[0_0_20px_rgba(52,211,153,0.3)] border-green-400/30"
                >
                  <Check className="w-5 h-5 sm:w-6 sm:h-6" /> Chốt Sổ Ván Này
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Quản lý người chơi & Bảng điểm */}
        <section className="glass-panel p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-6 h-6" />
            <h2 className="text-xl font-semibold">Người Chơi</h2>
          </div>

          <form onSubmit={addPlayer} className="flex gap-2 mb-6">
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="Tên người chơi..."
              className="glass-input flex-1"
              maxLength={20}
            />
            <button type="submit" className="glass-button bg-white/20 hover:bg-white/30" disabled={!newPlayerName.trim()}>
              <Plus className="w-5 h-5" />
            </button>
          </form>

          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {players.length === 0 ? (
              <p className="text-center text-white/50 py-4">Chưa có người chơi nào</p>
            ) : (
              players.map(player => (
                <div key={player.id}>
                  <SwipeablePlayerItem onDelete={() => removePlayer(player.id)}>
                    <div className="glass-item flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleSetDealer(player.id)}
                          className={`p-2 rounded-full transition-all ${dealerId === player.id
                            ? 'bg-yellow-400/30 text-yellow-200 shadow-[0_0_15px_rgba(250,204,21,0.5)]'
                            : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/80'
                            }`}
                          title="Đặt làm Nhà Cái"
                        >
                          <Crown className="w-5 h-5" />
                        </button>
                        <p className="font-semibold text-lg flex items-center gap-2">
                          {player.name}
                          {dealerId === player.id && (
                            <span className="text-xs font-medium bg-yellow-400/20 text-yellow-200 px-2 py-0.5 rounded-full border border-yellow-400/30">
                              Nhà Cái
                            </span>
                          )}
                        </p>
                      </div>

                      <div className={`px-3 py-1 rounded-lg border font-bold text-center min-w-[60px] ${player.score > 0 ? 'bg-green-400/10 border-green-400/30 text-green-300' :
                        player.score < 0 ? 'bg-red-400/10 border-red-400/30 text-red-300' :
                          'bg-white/5 border-white/10 text-white/60'
                        }`}>
                        {player.score > 0 ? '+' : ''}{player.score}
                      </div>
                    </div>
                  </SwipeablePlayerItem>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 3: Lịch Sử Biến Động */}
        <section className="glass-panel p-4 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-6 h-6" />
              <h2 className="text-xl font-semibold">Lịch Sử Biến Động</h2>
            </div>
            <button onClick={resetGame} className="glass-button text-xs py-1 px-2 hover:bg-red-500/20 hover:text-red-200" title="Làm mới tất cả">
              Xóa hết
            </button>
          </div>

          <div className="flex-1 space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
            {history.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-white/20 text-sm">Chưa có lịch sử ván đấu</p>
              </div>
            ) : (
              // Group by round number
              Array.from(new Set(history.map(h => h.roundNumber))).sort((a, b) => (b as number) - (a as number)).map(roundNum => (
                <div key={roundNum} className="space-y-2 pb-4 border-b border-white/5 last:border-0">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold bg-white/10 px-2 py-0.5 rounded text-white/60">
                      VÁN #{roundNum}
                    </span>
                    <span className="text-[10px] text-white/30 italic">
                      {history.find(h => h.roundNumber === roundNum)?.timestamp}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {history.filter(h => h.roundNumber === roundNum).map(entry => (
                      <div key={entry.id} className="flex items-center justify-between p-2 bg-white/5 rounded-lg text-sm border border-white/5">
                        <span className="font-medium flex items-center gap-1.5">
                          {entry.isDealer && <Crown className="w-3 h-3 text-yellow-400" />}
                          {entry.playerName}
                        </span>
                        <span className={`font-bold ${entry.amount > 0 ? 'text-green-300' : entry.amount < 0 ? 'text-red-300' : 'text-white/60'}`}>
                          {entry.amount > 0 ? '+' : ''}{entry.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {totalSystemScore !== 0 && (
            <p className="text-red-300 text-[10px] mt-4 text-center bg-red-400/10 p-1.5 rounded border border-red-400/20">
              ⚠ Hệ số lỗi: {totalSystemScore}
            </p>
          )}
        </section>
      </div>

      <footer className="text-center py-4 sm:py-6 text-white/30 text-xs sm:text-sm" style={{ fontFamily: "'Be Vietnam Pro', sans-serif" }}>
        © 2026 DuaCards. Made by Huyy Đầu Dứa :D
      </footer>
    </div>
  );
}
