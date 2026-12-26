/**
 * Ece & Aziz'in Oyun Dünyası — Karakter Kayıt Defteri
 */
export const CHARACTER_ORDER = ['ece', 'aziz'];

export const CHARACTERS = {
  ece: {
    id: 'ece',
    name: 'Ece',
    possessiveTitle: "Ece'nin Oyun Dünyası",
    pageTitle: "Ece'nin Oyun Dünyası ✨",
    waveAria: "Ece'ye el salla!",
    idleAlt: 'El sallayan Ece karakteri',
    happyAlt: 'Mutlu Ece',
    greeting: 'Merhaba Ece! Hadi oynayalım!',
    praisePhrases: [
      'Harika Ece!',
      'Aferin Ece!',
      'Süper!',
      'Yaşasın Ece!',
      'Çok güzel!',
      'Harikasın!',
    ],
    roundTitle: 'Harika Oynadın Ece! 🌟',
    roundVoice: 'Harika oynadın Ece!',
    stickerVoice: (stickerName) => `Yaşasın Ece! ${stickerName} kazandın!`,
    milestoneToast: (score) => `Harika Ece! ${score} yıldız!`,
    sparkleIcons: ['🦋', '✨', '💖', '⭐', '🌸'],
    sprites: {
      idle: 'assets/ece-idle.png',
      run1: 'assets/ece-run-1.png',
      jump: 'assets/ece-jump.png',
      fly: 'assets/ece-fly.png',
    },
  },
  aziz: {
    id: 'aziz',
    name: 'Aziz',
    possessiveTitle: "Aziz'in Oyun Dünyası",
    pageTitle: "Aziz'in Oyun Dünyası ✨",
    waveAria: "Aziz'e el salla!",
    idleAlt: 'El sallayan Aziz karakteri',
    happyAlt: 'Mutlu Aziz',
    greeting: 'Merhaba Aziz! Hadi oynayalım!',
    praisePhrases: [
      'Harika Aziz!',
      'Aferin Aziz!',
      'Süper!',
      'Yaşasın Aziz!',
      'Çok güzel!',
      'Harikasın!',
    ],
    roundTitle: 'Harika Oynadın Aziz! 🌟',
    roundVoice: 'Harika oynadın Aziz!',
    stickerVoice: (stickerName) => `Yaşasın Aziz! ${stickerName} kazandın!`,
    milestoneToast: (score) => `Harika Aziz! ${score} yıldız!`,
    sparkleIcons: ['🚗', '⚡', '⭐', '🦋', '🌟'],
    sprites: {
      idle: 'assets/aziz-idle.png',
      run1: 'assets/aziz-run-1.png',
      jump: 'assets/aziz-run-1.png',
      fly: 'assets/aziz-run-1.png',
    },
  },
};

export function getCharacter(id) {
  return CHARACTERS[id] || CHARACTERS.ece;
}
