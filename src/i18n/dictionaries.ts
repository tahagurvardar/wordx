import type { SupportedLocale } from "@/domain/types";

export interface Dictionary {
  localeName: string;
  navigation: {
    primary: string;
    home: string;
    play: string;
    howToPlay: string;
    switchLanguage: string;
  };
  landing: {
    eyebrow: string;
    title: string;
    tagline: string;
    intro: string;
    playAction: string;
    learnAction: string;
    modeHeading: string;
    modes: {
      classic: { name: string; summary: string; meta: string };
      quickRush: { name: string; summary: string; meta: string };
    };
  };
  play: {
    eyebrow: string;
    title: string;
    intro: string;
    availableNext: string;
    comingNext: string;
    classicDescription: string;
    quickRushDescription: string;
    classicDetails: readonly string[];
    quickRushDetails: readonly string[];
    statusNote: string;
    startClassic: string;
    unavailable: string;
  };
  classic: {
    resumeTitle: string;
    resumeBody: string;
    resumeAction: string;
    discardAction: string;
    round: string;
    of: string;
    score: string;
    combo: string;
    time: string;
    seconds: string;
    clue: string;
    answerLength: string;
    letters: string;
    maskedStatus: string;
    answerLabel: string;
    answerPlaceholder: string;
    submit: string;
    reveal: string;
    freeze: string;
    freezeUsed: string;
    freezeActive: string;
    risk: string;
    riskMode: string;
    riskConfirmTitle: string;
    riskConfirmBody: string;
    riskConfirmAction: string;
    cancel: string;
    invalidEmpty: string;
    invalidSpace: string;
    invalidCharacter: string;
    incorrectFeedback: string;
    revealFeedback: string;
    freezeFeedback: string;
    riskFeedback: string;
    timerTen: string;
    timerFive: string;
    timerExpired: string;
    correct: string;
    riskFailed: string;
    timedOut: string;
    correctAnswer: string;
    baseScore: string;
    revealPenalty: string;
    incorrectPenalty: string;
    timeBonus: string;
    comboBonus: string;
    riskMultiplier: string;
    roundScore: string;
    cumulativeScore: string;
    nextRound: string;
    viewResults: string;
    summaryTitle: string;
    summaryIntro: string;
    correctRounds: string;
    failedRounds: string;
    timedOutRounds: string;
    averageResponse: string;
    totalReveals: string;
    freezeStatus: string;
    used: string;
    unused: string;
    riskAttempts: string;
    riskCorrect: string;
    bestCombo: string;
    sessionSeed: string;
    roundResults: string;
    newGame: string;
    replaySeed: string;
    returnModes: string;
  };
  rules: {
    eyebrow: string;
    title: string;
    intro: string;
    classicTitle: string;
    classicBody: string;
    quickRushTitle: string;
    quickRushBody: string;
    mechanicsTitle: string;
    revealTitle: string;
    revealBody: string;
    freezeTitle: string;
    freezeBody: string;
    riskTitle: string;
    riskBody: string;
    scoringTitle: string;
    scoringBody: string;
    accessTitle: string;
    accessBody: string;
  };
  footer: {
    disclaimer: string;
    phase: string;
  };
}

const en: Dictionary = {
  localeName: "English",
  navigation: {
    primary: "Primary navigation",
    home: "Home",
    play: "Play",
    howToPlay: "How to play",
    switchLanguage: "Türkçe",
  },
  landing: {
    eyebrow: "An original bilingual word puzzle",
    title: "Every clue has a word waiting.",
    tagline: "Think Fast. Find the Word.",
    intro:
      "Read the clue, weigh the risk, and find the answer before time runs out. Play in English or Turkish.",
    playAction: "Choose a mode",
    learnAction: "How to play",
    modeHeading: "Two ways to think fast",
    modes: {
      classic: {
        name: "Classic",
        summary:
          "Ten carefully paced rounds with reveals, a one-use Freeze, and a high-stakes Risk Answer.",
        meta: "10 rounds · tactical play",
      },
      quickRush: {
        name: "Quick Rush",
        summary:
          "A sixty-second sprint where quick answers build points and every skip has a cost.",
        meta: "60 seconds · rapid play",
      },
    },
  },
  play: {
    eyebrow: "Mode select",
    title: "Choose your pace",
    intro: "Choose Classic for a complete ten-round game in your selected language.",
    availableNext: "Playable now",
    comingNext: "Coming after Classic",
    classicDescription:
      "A measured ten-round game where careful clues, limited help, and timing shape your score.",
    quickRushDescription:
      "A compact race through as many distinct words as you can solve in one minute.",
    classicDetails: ["10 rounds", "Reveal, Freeze, Risk Answer", "Bounded combo bonus"],
    quickRushDetails: ["60-second session", "Skip permitted", "No repeated words"],
    statusNote: "Classic is playable in Phase 1. Quick Rush remains unavailable.",
    startClassic: "Start Classic",
    unavailable: "Unavailable",
  },
  classic: {
    resumeTitle: "Saved Classic game",
    resumeBody: "A valid same-tab session is available. Resume it or start a new seeded game.",
    resumeAction: "Resume game",
    discardAction: "Start new game",
    round: "Round",
    of: "of",
    score: "Score",
    combo: "Combo",
    time: "Time",
    seconds: "seconds",
    clue: "Clue",
    answerLength: "Answer length",
    letters: "letters",
    maskedStatus: "{revealed} of {total} letters revealed",
    answerLabel: "Your answer",
    answerPlaceholder: "Type one word",
    submit: "Submit answer",
    reveal: "Reveal a letter",
    freeze: "Freeze for 5 seconds",
    freezeUsed: "Freeze has already been used",
    freezeActive: "Freeze active: {seconds} seconds",
    risk: "Risk Answer",
    riskMode: "Risk mode active",
    riskConfirmTitle: "Activate Risk Answer?",
    riskConfirmBody: "A correct answer earns multiplied score. A wrong answer immediately ends the round. Revealed letters can no longer be requested.",
    riskConfirmAction: "Activate Risk Answer",
    cancel: "Cancel",
    invalidEmpty: "Enter an answer before submitting.",
    invalidSpace: "Enter one word without spaces.",
    invalidCharacter: "Use letters only; punctuation is not accepted.",
    incorrectFeedback: "Not correct. {points} points removed from the available round score.",
    revealFeedback: "One letter revealed. {points} points removed from the available round score.",
    freezeFeedback: "Freeze activated for exactly five seconds.",
    riskFeedback: "Risk mode is active. Reveal is now locked for this round.",
    timerTen: "10 seconds remaining.",
    timerFive: "5 seconds remaining.",
    timerExpired: "Time expired.",
    correct: "Correct",
    riskFailed: "Risk Answer failed",
    timedOut: "Time expired",
    correctAnswer: "Correct answer",
    baseScore: "Base score",
    revealPenalty: "Reveal penalty",
    incorrectPenalty: "Incorrect-guess penalties",
    timeBonus: "Time bonus",
    comboBonus: "Combo bonus",
    riskMultiplier: "Risk multiplier",
    roundScore: "Round score",
    cumulativeScore: "Game score",
    nextRound: "Next round",
    viewResults: "View results",
    summaryTitle: "Classic complete",
    summaryIntro: "Your ten-round local session is complete.",
    correctRounds: "Correct rounds",
    failedRounds: "Failed Risk rounds",
    timedOutRounds: "Timed-out rounds",
    averageResponse: "Average response time",
    totalReveals: "Letters revealed",
    freezeStatus: "Freeze",
    used: "Used",
    unused: "Unused",
    riskAttempts: "Risk Answers attempted",
    riskCorrect: "Risk Answers correct",
    bestCombo: "Best combo",
    sessionSeed: "Session seed",
    roundResults: "Round results",
    newGame: "New game",
    replaySeed: "Replay same seed",
    returnModes: "Return to mode selection",
  },
  rules: {
    eyebrow: "How to play",
    title: "Clarity first. Speed second.",
    intro:
      "Each round gives you one original clue and asks for a single-word answer. Scores never fall below zero, and bonuses and penalties are capped.",
    classicTitle: "Classic",
    classicBody:
      "Solve ten non-repeating words across mixed lengths and non-linear difficulty. Remaining time and consecutive correct answers can add bounded bonuses.",
    quickRushTitle: "Quick Rush",
    quickRushBody:
      "Solve as many non-repeating words as possible in sixty seconds. Wrong answers or skips apply a small, capped cost.",
    mechanicsTitle: "Your strategic tools",
    revealTitle: "Reveal",
    revealBody:
      "Uncovers one deterministic hidden letter. Each reveal reduces the maximum score available for that round.",
    freezeTitle: "Freeze",
    freezeBody:
      "Pauses the Classic round timer for five seconds. You may use it once per game.",
    riskTitle: "Risk Answer",
    riskBody:
      "Locks out further reveals and submits a guess for a score multiplier. A wrong answer ends the round immediately.",
    scoringTitle: "Scoring principles",
    scoringBody:
      "Word length and difficulty set the base. Reveals and wrong guesses reduce it; time and combos may add capped bonuses. A correct Risk Answer multiplies the bounded subtotal.",
    accessTitle: "Keyboard and accessibility",
    accessBody:
      "All actions will be keyboard reachable with visible focus. Timer and score changes will use screen-reader status regions, and reduced-motion preferences are respected.",
  },
  footer: {
    disclaimer:
      "WordX is an original word game and is not affiliated with any television programme or commercial word-game brand.",
    phase: "Phase 1 · Playable Classic",
  },
};

const tr: Dictionary = {
  localeName: "Türkçe",
  navigation: {
    primary: "Ana gezinme",
    home: "Ana sayfa",
    play: "Oyna",
    howToPlay: "Nasıl oynanır",
    switchLanguage: "English",
  },
  landing: {
    eyebrow: "Özgün ve iki dilli bir kelime bulmacası",
    title: "Her ipucunda bulunmayı bekleyen bir kelime var.",
    tagline: "Hızlı düşün, kelimeyi bul.",
    intro:
      "İpucunu oku, riski tart ve süre dolmadan yanıtı bul. Türkçe veya İngilizce oyna.",
    playAction: "Modunu seç",
    learnAction: "Nasıl oynanır",
    modeHeading: "Hızlı düşünmenin iki yolu",
    modes: {
      classic: {
        name: "Klasik",
        summary:
          "Harf Açma, tek kullanımlık Dondur ve yüksek riskli Riskli Yanıt ile on dengeli tur.",
        meta: "10 tur · taktik oyun",
      },
      quickRush: {
        name: "Hızlı Seri",
        summary:
          "Hızlı yanıtların puan kazandırdığı ve her pasın bedeli olduğu altmış saniyelik yarış.",
        meta: "60 saniye · hızlı oyun",
      },
    },
  },
  play: {
    eyebrow: "Mod seçimi",
    title: "Temponu seç",
    intro: "Seçtiğin dilde on turluk eksiksiz bir oyun için Classic'i seç.",
    availableNext: "Şimdi oynanabilir",
    comingNext: "Klasik moddan sonra",
    classicDescription:
      "İpuçlarının, sınırlı yardımların ve sürenin puanını biçimlendirdiği on turluk dengeli oyun.",
    quickRushDescription:
      "Bir dakika içinde çözebildiğin kadar farklı kelimeyi bulduğun kısa yarış.",
    classicDetails: ["10 tur", "Harf Açma, Dondur, Riskli Yanıt", "Sınırlı seri bonusu"],
    quickRushDetails: ["60 saniyelik oyun", "Pas hakkı", "Kelime tekrarı yok"],
    statusNote: "Classic Faz 1'de oynanabilir. Hızlı Seri henüz kullanılamıyor.",
    startClassic: "Classic'i başlat",
    unavailable: "Kullanılamıyor",
  },
  classic: {
    resumeTitle: "Kayıtlı Classic oyunu",
    resumeBody: "Bu sekmede geçerli bir oturum bulundu. Devam et veya yeni bir tohumla oyuna başla.",
    resumeAction: "Oyuna devam et",
    discardAction: "Yeni oyun başlat",
    round: "Tur",
    of: "/",
    score: "Puan",
    combo: "Seri",
    time: "Süre",
    seconds: "saniye",
    clue: "İpucu",
    answerLength: "Yanıt uzunluğu",
    letters: "harf",
    maskedStatus: "{total} harfin {revealed} tanesi açık",
    answerLabel: "Yanıtın",
    answerPlaceholder: "Tek kelime yaz",
    submit: "Yanıtı gönder",
    reveal: "Bir harf aç",
    freeze: "5 saniye dondur",
    freezeUsed: "Dondur hakkı kullanıldı",
    freezeActive: "Dondurma etkin: {seconds} saniye",
    risk: "Riskli Yanıt",
    riskMode: "Risk modu etkin",
    riskConfirmTitle: "Riskli Yanıt etkinleştirilsin mi?",
    riskConfirmBody: "Doğru yanıt katlı puan kazandırır. Yanlış yanıt turu hemen bitirir. Artık yeni harf açılamaz.",
    riskConfirmAction: "Riskli Yanıtı etkinleştir",
    cancel: "Vazgeç",
    invalidEmpty: "Göndermeden önce bir yanıt yaz.",
    invalidSpace: "Boşluk kullanmadan tek kelime yaz.",
    invalidCharacter: "Yalnızca harf kullan; noktalama işaretleri kabul edilmez.",
    incorrectFeedback: "Yanlış yanıt. Turda alınabilecek puandan {points} puan düştü.",
    revealFeedback: "Bir harf açıldı. Turda alınabilecek puandan {points} puan düştü.",
    freezeFeedback: "Dondur tam beş saniyeliğine etkinleştirildi.",
    riskFeedback: "Risk modu etkin. Bu turda Harf Açma artık kilitli.",
    timerTen: "10 saniye kaldı.",
    timerFive: "5 saniye kaldı.",
    timerExpired: "Süre doldu.",
    correct: "Doğru",
    riskFailed: "Riskli Yanıt başarısız",
    timedOut: "Süre doldu",
    correctAnswer: "Doğru yanıt",
    baseScore: "Taban puan",
    revealPenalty: "Harf Açma cezası",
    incorrectPenalty: "Yanlış yanıt cezaları",
    timeBonus: "Süre bonusu",
    comboBonus: "Seri bonusu",
    riskMultiplier: "Risk çarpanı",
    roundScore: "Tur puanı",
    cumulativeScore: "Oyun puanı",
    nextRound: "Sonraki tur",
    viewResults: "Sonuçları gör",
    summaryTitle: "Classic tamamlandı",
    summaryIntro: "On turluk yerel oturumun tamamlandı.",
    correctRounds: "Doğru turlar",
    failedRounds: "Başarısız Risk turları",
    timedOutRounds: "Süresi dolan turlar",
    averageResponse: "Ortalama yanıt süresi",
    totalReveals: "Açılan harfler",
    freezeStatus: "Dondur",
    used: "Kullanıldı",
    unused: "Kullanılmadı",
    riskAttempts: "Denenen Riskli Yanıt",
    riskCorrect: "Doğru Riskli Yanıt",
    bestCombo: "En iyi seri",
    sessionSeed: "Oturum tohumu",
    roundResults: "Tur sonuçları",
    newGame: "Yeni oyun",
    replaySeed: "Aynı tohumu yeniden oyna",
    returnModes: "Mod seçimine dön",
  },
  rules: {
    eyebrow: "Nasıl oynanır",
    title: "Önce doğru düşün. Sonra hızlan.",
    intro:
      "Her turda özgün bir ipucu verilir ve tek kelimelik yanıt aranır. Puan sıfırın altına düşmez; bonus ve cezalar sınırlıdır.",
    classicTitle: "Klasik",
    classicBody:
      "Farklı uzunluklarda ve doğrusal olmayan zorlukta, tekrarsız on kelime çöz. Kalan süre ve art arda doğru yanıtlar sınırlı bonuslar kazandırabilir.",
    quickRushTitle: "Hızlı Seri",
    quickRushBody:
      "Altmış saniyede olabildiğince çok tekrarsız kelime çöz. Yanlış yanıt veya pas küçük ve sınırlı bir bedel getirir.",
    mechanicsTitle: "Stratejik araçların",
    revealTitle: "Harf Açma",
    revealBody:
      "Gizli harflerden birini belirli bir sırayla açar. Her açılan harf, turdan alınabilecek en yüksek puanı azaltır.",
    freezeTitle: "Dondur",
    freezeBody:
      "Klasik tur sayacını beş saniye durdurur. Her oyunda bir kez kullanılabilir.",
    riskTitle: "Riskli Yanıt",
    riskBody:
      "Yeni harf açmayı kilitler ve puan çarpanı için yanıtını gönderir. Yanlış yanıt turu hemen bitirir.",
    scoringTitle: "Puanlama ilkeleri",
    scoringBody:
      "Kelime uzunluğu ve zorluk tabanı belirler. Açılan harfler ve yanlışlar puanı azaltır; süre ve seri sınırlı bonus ekler. Doğru Riskli Yanıt, sınırlı ara toplamı çarpar.",
    accessTitle: "Klavye ve erişilebilirlik",
    accessBody:
      "Tüm eylemlere klavyeyle ve görünür odakla erişilebilecek. Süre ve puan değişimleri ekran okuyucu durum alanlarında duyurulacak; azaltılmış hareket tercihi korunacak.",
  },
  footer: {
    disclaimer:
      "WordX özgün bir kelime oyunudur; herhangi bir televizyon programı veya ticari kelime oyunu markasıyla bağlantılı değildir.",
    phase: "Faz 1 · Oynanabilir Classic",
  },
};

export const dictionaries: Record<SupportedLocale, Dictionary> = { en, tr };

export const supportedLocales = Object.freeze([
  "tr",
  "en",
] as const satisfies readonly SupportedLocale[]);

export function isSupportedLocale(value: string): value is SupportedLocale {
  return supportedLocales.some((locale) => locale === value);
}

export function getDictionary(locale: SupportedLocale): Dictionary {
  return dictionaries[locale];
}
