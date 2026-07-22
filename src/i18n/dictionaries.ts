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
    intro:
      "The game engine arrives in Phase 1. This preview shows the modes without pretending unfinished actions work.",
    availableNext: "Available in Phase 1",
    comingNext: "Coming after Classic",
    classicDescription:
      "A measured ten-round game where careful clues, limited help, and timing shape your score.",
    quickRushDescription:
      "A compact race through as many distinct words as you can solve in one minute.",
    classicDetails: ["10 rounds", "Reveal, Freeze, Risk Answer", "Bounded combo bonus"],
    quickRushDetails: ["60-second session", "Skip permitted", "No repeated words"],
    statusNote:
      "Phase 0 establishes the rules, content model, and interface. No playable session is presented yet.",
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
    phase: "Phase 0 · Product foundation",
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
    intro:
      "Oyun motoru Faz 1'de geliyor. Bu önizleme, tamamlanmamış eylemleri çalışıyormuş gibi göstermeden modları tanıtır.",
    availableNext: "Faz 1'de hazır",
    comingNext: "Klasik moddan sonra",
    classicDescription:
      "İpuçlarının, sınırlı yardımların ve sürenin puanını biçimlendirdiği on turluk dengeli oyun.",
    quickRushDescription:
      "Bir dakika içinde çözebildiğin kadar farklı kelimeyi bulduğun kısa yarış.",
    classicDetails: ["10 tur", "Harf Açma, Dondur, Riskli Yanıt", "Sınırlı seri bonusu"],
    quickRushDetails: ["60 saniyelik oyun", "Pas hakkı", "Kelime tekrarı yok"],
    statusNote:
      "Faz 0; kuralları, içerik modelini ve arayüzü kurar. Henüz oynanabilir bir oturum sunulmaz.",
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
    phase: "Faz 0 · Ürün temeli",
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
