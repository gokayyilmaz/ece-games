/**
 * Ece'nin Oyun Dünyası — Kalıcı İlerleme, Tercihler ve Çıkartmalar
 */
const STORAGE_KEY = 'ece_games_v1';

export const STICKERS = [
  { id: 'butterfly', emoji: '🦋', name: 'Mor Kelebek', cost: 5, color: '#d8b4fe' },
  { id: 'fox', emoji: '🦊', name: 'Tilki Çanta', cost: 15, color: '#fed7aa' },
  { id: 'rainbow', emoji: '🌈', name: 'Gökkuşağı', cost: 30, color: '#bae6fd' },
  { id: 'star', emoji: '⭐', name: 'Süper Yıldız', cost: 50, color: '#fef08a' },
  { id: 'crown', emoji: '👑', name: 'Masal Tacı', cost: 75, color: '#fbcfe8' },
  { id: 'unicorn', emoji: '🦄', name: 'Tekboynuz', cost: 100, color: '#e9d5ff' },
  { id: 'fish', emoji: '🐠', name: 'Altın Balık', cost: 130, color: '#a5f3fc' },
  { id: 'car', emoji: '🚗', name: 'Süper Araba', cost: 165, color: '#fecaca' },
  { id: 'rocket', emoji: '🚀', name: 'Uzay Roketi', cost: 200, color: '#c7d2fe' },
];

const DEFAULT_STATE = {
  totalStars: 0,
  bestScores: {
    forest: 0,
    butterfly: 0,
    tower: 0,
    fishing: 0,
    road: 0,
    space: 0,
  },
  mode: 'stressfree', // 'stressfree' | 'hearts'
  character: 'ece', // 'ece' | 'aziz'
  soundEnabled: true,
  unlockedStickers: [],
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      bestScores: {
        ...DEFAULT_STATE.bestScores,
        ...(parsed.bestScores || {}),
      },
      unlockedStickers: Array.isArray(parsed.unlockedStickers)
        ? parsed.unlockedStickers
        : [],
      mode: parsed.mode === 'hearts' ? 'hearts' : 'stressfree',
      character: parsed.character === 'aziz' ? 'aziz' : 'ece',
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage kapalıysa sessizce devam et
  }
}

export function getState() {
  return state;
}

export function setMode(mode) {
  state.mode = mode === 'hearts' ? 'hearts' : 'stressfree';
  save();
}

export function setCharacter(characterId) {
  state.character = characterId === 'aziz' ? 'aziz' : 'ece';
  save();
}

export function setSoundEnabled(enabled) {
  state.soundEnabled = Boolean(enabled);
  save();
}

export function updateBestScore(gameKey, score) {
  if (score > (state.bestScores[gameKey] || 0)) {
    state.bestScores[gameKey] = score;
    save();
    return true;
  }
  return false;
}

/**
 * Toplam yıldıza ekleme yapar ve yeni açılan çıkartmaları döndürür.
 */
export function addStars(gameKey, count, currentRunScore) {
  if (count > 0) {
    state.totalStars += count;
  }
  if (typeof currentRunScore === 'number' && currentRunScore > (state.bestScores[gameKey] || 0)) {
    state.bestScores[gameKey] = currentRunScore;
  }
  const newlyUnlocked = [];
  for (const sticker of STICKERS) {
    if (
      state.totalStars >= sticker.cost &&
      !state.unlockedStickers.includes(sticker.id)
    ) {
      state.unlockedStickers.push(sticker.id);
      newlyUnlocked.push(sticker);
    }
  }
  save();
  return newlyUnlocked;
}

/**
 * Toplanan yıldızları, oyun rekorlarını ve açılan kupaları/çıkartmaları sıfırlar.
 * Karakter, oyun modu ve ses tercihlerini korur.
 */
export function resetProgress() {
  state.totalStars = 0;
  state.bestScores = structuredClone(DEFAULT_STATE.bestScores);
  state.unlockedStickers = [];
  save();
}
