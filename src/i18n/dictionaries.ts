import type { SupportedLocale } from "@/domain/types";

export interface Dictionary {
  localeName: string;
  navigation: {
    primary: string;
    home: string;
    play: string;
    howToPlay: string;
    switchLanguage: string;
    signIn: string;
    createAccount: string;
    account: string;
    signOut: string;
    signingOut: string;
    signOutError: string;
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
      daily: { name: string; summary: string; meta: string };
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
    dailyDescription: string;
    classicDetails: readonly string[];
    quickRushDetails: readonly string[];
    dailyDetails: readonly string[];
    statusNote: string;
    startClassic: string;
    startQuickRush: string;
    startDaily: string;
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
  quickRush: {
    title: string;
    intro: string;
    startAction: string;
    resumeTitle: string;
    resumeBody: string;
    resumeAction: string;
    discardAction: string;
    time: string;
    seconds: string;
    score: string;
    correctCount: string;
    skippedCount: string;
    incorrectCount: string;
    wordProgress: string;
    clue: string;
    category: string;
    answerLength: string;
    letters: string;
    maskedStatus: string;
    answerLabel: string;
    answerPlaceholder: string;
    submit: string;
    skip: string;
    invalidEmpty: string;
    invalidSpace: string;
    invalidCharacter: string;
    incorrectFeedback: string;
    correctFeedback: string;
    skippedFeedback: string;
    timerThirty: string;
    timerTen: string;
    timerFive: string;
    timerExpired: string;
    correct: string;
    skipped: string;
    timedOut: string;
    resolvedAnswer: string;
    sessionSeed: string;
    summaryTitle: string;
    summaryIntro: string;
    completionReason: string;
    timerReason: string;
    poolReason: string;
    sessionDuration: string;
    correctAnswers: string;
    skippedWords: string;
    incorrectAttempts: string;
    accuracy: string;
    accuracyDetail: string;
    averageCorrectTime: string;
    fastestCorrectTime: string;
    noCorrectAnswers: string;
    wordsAttempted: string;
    wordResults: string;
    newGame: string;
    replaySeed: string;
    returnModes: string;
    playClassic: string;
  };
  account: {
    signInTitle: string;
    signInIntro: string;
    signUpTitle: string;
    signUpIntro: string;
    checkEmail: string;
    signUpVerificationHelp: string;
    email: string;
    password: string;
    confirmPassword: string;
    signIn: string;
    createAccount: string;
    accountCreated: string;
    invalidCredentials: string;
    validationError: string;
    passwordMismatch: string;
    passwordPolicy: string;
    verifyEmail: string;
    verificationIntro: string;
    verificationEmailSent: string;
    resendVerificationEmail: string;
    emailVerified: string;
    emailNotVerified: string;
    invalidVerificationLink: string;
    verificationLinkExpired: string;
    forgotPassword: string;
    forgotPasswordIntro: string;
    resetPassword: string;
    resetPasswordIntro: string;
    passwordResetEmailSent: string;
    passwordChanged: string;
    signInAgain: string;
    serviceTemporarilyUnavailable: string;
    tooManyRequests: string;
    tryAgainLater: string;
    emailDeliveryDelayed: string;
    sessionExpired: string;
    unavailable: string;
    publicAccountsUnavailable: string;
    overviewTitle: string;
    overviewIntro: string;
    history: string;
    settings: string;
    memberSince: string;
    totalCompleted: string;
    classicPlayed: string;
    quickRushPlayed: string;
    dailyCompleted: string;
    bestClassic: string;
    bestQuickRush: string;
    currentStreak: string;
    bestStreak: string;
    preferredLocale: string;
    saveSettings: string;
    progressSaved: string;
    savingFailed: string;
    deviceLocal: string;
    crossDevice: string;
    importTitle: string;
    importBody: string;
    importAction: string;
    importCancel: string;
    importCompleted: string;
    imported: string;
    alreadyExists: string;
    rejected: string;
    noGames: string;
    allModes: string;
    allLocales: string;
    filter: string;
    score: string;
    completedAt: string;
    nextPage: string;
    previousPage: string;
    classic: string;
    quickRush: string;
    daily: string;
    englishLanguage: string;
    turkishLanguage: string;
    overviewNav: string;
    progress: string;
    security: string;
    privacy: string;
    signOut: string;
    dataExport: string;
    exportExplanation: string;
    exportExcludes: string;
    downloadData: string;
    exportFailed: string;
    deleteAccount: string;
    permanentDeletion: string;
    deleteExplanation: string;
    downloadRecommended: string;
    openDeletion: string;
    deleteDialogTitle: string;
    deleteConfirmation: string;
    confirmDeletionCheck: string;
    deleteFinal: string;
    cancel: string;
    reauthenticationFailed: string;
    deleteFailed: string;
    accountDeleted: string;
    accountDeletedBody: string;
    activeSessions: string;
    securityIntro: string;
    currentSession: string;
    created: string;
    updated: string;
    expires: string;
    device: string;
    unknownDevice: string;
    revokeSession: string;
    revokeOthers: string;
    confirmRevokeOthers: string;
    sessionRevoked: string;
    sessionsRevoked: string;
    sessionActionFailed: string;
    noOtherSessions: string;
    progressTitle: string;
    progressIntro: string;
    level: string;
    totalXp: string;
    xpUnit: string;
    xpToNext: string;
    maximumLevel: string;
    achievements: string;
    locked: string;
    unlocked: string;
    recentXp: string;
    noXp: string;
    totalTrustedGames: string;
    classicXp: string;
    quickRushXp: string;
    dailyXp: string;
    firstGame: string;
    firstGameCondition: string;
    firstClassic: string;
    firstClassicCondition: string;
    firstQuickRush: string;
    firstQuickRushCondition: string;
    firstDaily: string;
    firstDailyCondition: string;
    dailyStreak3: string;
    dailyStreak3Condition: string;
    dailyStreak7: string;
    dailyStreak7Condition: string;
    classicPerfect: string;
    classicPerfectCondition: string;
    quickAllWords: string;
    quickAllWordsCondition: string;
    tenGames: string;
    tenGamesCondition: string;
    fiftyGames: string;
    fiftyGamesCondition: string;
  };
  rules: {
    eyebrow: string;
    title: string;
    intro: string;
    classicTitle: string;
    classicBody: string;
    quickRushTitle: string;
    quickRushBody: string;
    dailyTitle: string;
    dailyBody: string;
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
    signIn: "Sign in",
    createAccount: "Create account",
    account: "Account",
    signOut: "Sign out",
    signingOut: "Signing out…",
    signOutError: "Could not sign out. Try again.",
  },
  landing: {
    eyebrow: "An original bilingual word puzzle",
    title: "Read the clue. Find the word.",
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
      daily: {
        name: "Daily Challenge",
        summary: "The same five server-selected words for everyone, refreshed each UTC day.",
        meta: "5 rounds · one official attempt",
      },
    },
  },
  play: {
    eyebrow: "Mode select",
    title: "Choose your pace",
    intro: "Choose the measured ten-round Classic game or the sixty-second Quick Rush.",
    availableNext: "Playable now",
    comingNext: "Playable now",
    classicDescription:
      "A measured ten-round game where careful clues, limited help, and timing shape your score.",
    quickRushDescription:
      "A compact race through as many distinct words as you can solve in one minute.",
    dailyDescription:
      "Five shared words, twenty-five seconds each, and one Reveal across the whole challenge.",
    classicDetails: ["10 rounds", "Reveal, Freeze, Risk Answer", "Bounded combo bonus"],
    quickRushDetails: ["60-second shared timer", "Skip costs 1 second", "No repeated words"],
    dailyDetails: ["Same UTC challenge", "5 × 25-second rounds", "Practice after completion"],
    statusNote: "Classic, Quick Rush, and Daily Challenge are playable in Turkish and English.",
    startClassic: "Start Classic",
    startQuickRush: "Start Quick Rush",
    startDaily: "Play Daily Challenge",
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
    riskConfirmBody: "A correct answer earns 1.5× points. A wrong answer immediately ends the round. Revealed letters can no longer be requested.",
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
  quickRush: {
    title: "Quick Rush",
    intro: "Solve as many distinct words as you can before the shared 60-second timer expires.",
    startAction: "Start Quick Rush",
    resumeTitle: "Saved Quick Rush",
    resumeBody: "A valid same-tab Quick Rush session is available. Resume it or start a new seeded session.",
    resumeAction: "Resume Quick Rush",
    discardAction: "Start new Quick Rush",
    time: "Time",
    seconds: "seconds",
    score: "Score",
    correctCount: "Correct",
    skippedCount: "Skipped",
    incorrectCount: "Incorrect attempts",
    wordProgress: "Word",
    clue: "Clue",
    category: "Category",
    answerLength: "Answer length",
    letters: "letters",
    maskedStatus: "{total}-letter word; all letters hidden",
    answerLabel: "Your answer",
    answerPlaceholder: "Type one word",
    submit: "Submit answer",
    skip: "Skip (−{seconds} second)",
    invalidEmpty: "Enter an answer before submitting.",
    invalidSpace: "Enter one word without spaces.",
    invalidCharacter: "Use letters only; punctuation is not accepted.",
    incorrectFeedback: "Not correct. The session loses {seconds} seconds.",
    correctFeedback: "Correct. You earned {points} points.",
    skippedFeedback: "Skipped answer: {answer}. The session loses {seconds} second.",
    timerThirty: "30 seconds remaining.",
    timerTen: "10 seconds remaining.",
    timerFive: "5 seconds remaining.",
    timerExpired: "Time expired.",
    correct: "Correct",
    skipped: "Skipped",
    timedOut: "Timed out",
    resolvedAnswer: "Answer",
    sessionSeed: "Session seed",
    summaryTitle: "Quick Rush complete",
    summaryIntro: "Your local speed session is complete.",
    completionReason: "Completion reason",
    timerReason: "The shared timer expired",
    poolReason: "All available words completed",
    sessionDuration: "Session duration",
    correctAnswers: "Correct answers",
    skippedWords: "Skipped words",
    incorrectAttempts: "Incorrect attempts",
    accuracy: "Accuracy",
    accuracyDetail: "Correct answers divided by all valid answer submissions.",
    averageCorrectTime: "Average correct-answer time",
    fastestCorrectTime: "Fastest correct answer",
    noCorrectAnswers: "No correct answers",
    wordsAttempted: "Words attempted",
    wordResults: "Word results",
    newGame: "New Quick Rush",
    replaySeed: "Replay same seed",
    returnModes: "Return to mode selection",
    playClassic: "Play Classic",
  },
  account: {
    signInTitle: "Welcome back", signInIntro: "Sign in to keep completed games and Daily progress across devices.",
    signUpTitle: "Create your account", signUpIntro: "Accounts are optional. Guest play remains available without registration.",
    checkEmail: "Check your email",
    signUpVerificationHelp: "Open the verification link in your email, then sign in. If you already verified this address, you can sign in now.",
    email: "Email", password: "Password", confirmPassword: "Confirm password", signIn: "Sign in", createAccount: "Create account",
    accountCreated: "Account created.", invalidCredentials: "Email or password is incorrect.", validationError: "Check the highlighted fields.",
    passwordMismatch: "Passwords do not match.", passwordPolicy: "Use 12–128 characters with uppercase, lowercase, and a number.",
    verifyEmail: "Verify email", verificationIntro: "Confirm your email address to strengthen your account security.", verificationEmailSent: "If the account can receive verification email, a new link has been sent.", resendVerificationEmail: "Resend verification email", emailVerified: "Email verified", emailNotVerified: "Email not verified", invalidVerificationLink: "This verification link is invalid.", verificationLinkExpired: "This verification link has expired.", forgotPassword: "Forgot password?", forgotPasswordIntro: "Enter your email. If an account exists, we will send a reset link.", resetPassword: "Reset password", resetPasswordIntro: "Choose a new password for your WordX account.", passwordResetEmailSent: "If an account exists for that email, a password reset link has been sent.", passwordChanged: "Password changed", signInAgain: "Sign in again with your new password.", serviceTemporarilyUnavailable: "Service temporarily unavailable.", tooManyRequests: "Too many requests.", tryAgainLater: "Try again later.", emailDeliveryDelayed: "Email delivery may be delayed.",
    sessionExpired: "Your session has expired. Please sign in again.", unavailable: "Account services are temporarily unavailable.", publicAccountsUnavailable: "Accounts are temporarily unavailable in this public demo. All game modes remain playable without an account.",
    overviewTitle: "Your account", overviewIntro: "Completed signed-in games are saved securely and available across devices.",
    history: "Game history", settings: "Settings", memberSince: "Member since", totalCompleted: "Games completed",
    classicPlayed: "Classic played", quickRushPlayed: "Quick Rush played", dailyCompleted: "Daily completed",
    bestClassic: "Best Classic", bestQuickRush: "Best Quick Rush", currentStreak: "Current streak", bestStreak: "Best streak",
    preferredLocale: "Preferred language", saveSettings: "Save settings", progressSaved: "Progress saved to your account.",
    savingFailed: "The game finished, but account progress could not be saved.", deviceLocal: "Guest progress stays on this device.",
    crossDevice: "Sign in before playing to save completed games across devices.", importTitle: "Import guest Daily progress",
    importBody: "Review and explicitly import valid official Daily completions from this browser. Local records are retained.",
    importAction: "Import progress", importCancel: "Not now", importCompleted: "Import complete", imported: "Imported",
    alreadyExists: "Already saved", rejected: "Rejected", noGames: "No completed games match these filters.",
    allModes: "All modes", allLocales: "All languages", filter: "Apply filters", score: "Score", completedAt: "Completed",
    nextPage: "Next page", previousPage: "Previous page", classic: "Classic", quickRush: "Quick Rush", daily: "Daily Challenge", englishLanguage: "English", turkishLanguage: "Turkish",
    overviewNav: "Overview", progress: "Progress", security: "Security", privacy: "Privacy", signOut: "Sign out",
    dataExport: "Data export", exportExplanation: "Download a versioned JSON copy of your account, preferences, game history, imported Daily records, XP ledger, and achievement unlocks.",
    exportExcludes: "The export excludes passwords, credentials, session tokens, cookies, verification tokens, secrets, and internal logs.", downloadData: "Download my data", exportFailed: "Export failed. Please try again.",
    deleteAccount: "Delete account", permanentDeletion: "Permanent deletion", deleteExplanation: "Permanently deletes your account, authentication sessions, game history, imported records, XP, and achievements. This cannot be undone.",
    downloadRecommended: "We recommend downloading your data first, but it is not required.", openDeletion: "Continue to account deletion", deleteDialogTitle: "Permanently delete account?", deleteConfirmation: "Enter your current password and confirm that you understand all account data will be permanently deleted.",
    confirmDeletionCheck: "I understand that this deletion is permanent.", deleteFinal: "Permanently delete my account", cancel: "Cancel", reauthenticationFailed: "Reauthentication failed.", deleteFailed: "Account deletion failed. No deletion was reported.", accountDeleted: "Account deleted", accountDeletedBody: "Your WordX account and its saved data have been permanently deleted. Guest play remains available.",
    activeSessions: "Active sessions", securityIntro: "Review sessions stored for your account and revoke access you no longer use.", currentSession: "Current session", created: "Created", updated: "Last updated", expires: "Expires", device: "Device", unknownDevice: "Saved browser session",
    revokeSession: "Revoke session", revokeOthers: "Revoke all other sessions", confirmRevokeOthers: "Revoke every other active session while keeping this one?", sessionRevoked: "Session revoked.", sessionsRevoked: "All other sessions revoked.", sessionActionFailed: "The session action could not be completed.", noOtherSessions: "No other active sessions.",
    progressTitle: "Your progress", progressIntro: "Private XP and achievements are derived only from trusted completed games and never affect gameplay access or difficulty.", level: "Level", totalXp: "Total XP", xpUnit: "XP", xpToNext: "XP to next level", maximumLevel: "Maximum level reached", achievements: "Achievements", locked: "Locked", unlocked: "Unlocked", recentXp: "Recent XP", noXp: "Complete a signed-in Classic, Quick Rush, or official Daily game to earn XP.", totalTrustedGames: "Trusted completed games", classicXp: "Classic completion", quickRushXp: "Quick Rush completion", dailyXp: "Daily completion",
    firstGame: "First game", firstGameCondition: "Complete one trusted game.", firstClassic: "Classic beginnings", firstClassicCondition: "Complete one Classic game.", firstQuickRush: "Quick start", firstQuickRushCondition: "Complete one Quick Rush game.", firstDaily: "Daily debut", firstDailyCondition: "Complete one official Daily Challenge.", dailyStreak3: "Three-day rhythm", dailyStreak3Condition: "Complete official Daily Challenges on three consecutive days.", dailyStreak7: "Seven-day rhythm", dailyStreak7Condition: "Complete official Daily Challenges on seven consecutive days.", classicPerfect: "Perfect Classic", classicPerfectCondition: "Answer all ten Classic rounds correctly.", quickAllWords: "Rush completionist", quickAllWordsCondition: "Correctly solve every available Quick Rush word.", tenGames: "Ten games", tenGamesCondition: "Complete ten trusted games.", fiftyGames: "Fifty games", fiftyGamesCondition: "Complete fifty trusted games.",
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
    dailyTitle: "Daily Challenge",
    dailyBody:
      "Play the same five words as everyone else for the current UTC date. Each round lasts twenty-five seconds, with one Reveal for the full challenge and one official browser attempt per language.",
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
      "Every action is keyboard reachable with a visible focus ring. Timer milestones and score changes are announced through screen-reader status regions, warnings use icons and text as well as color, and reduced-motion preferences are respected.",
  },
  footer: {
    disclaimer:
      "WordX is an original word game and is not affiliated with any television programme or commercial word-game brand.",
    phase: "v2.0 · Lexical Arena",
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
    signIn: "Giriş yap",
    createAccount: "Hesap oluştur",
    account: "Hesap",
    signOut: "Çıkış yap",
    signingOut: "Çıkış yapılıyor…",
    signOutError: "Çıkış yapılamadı. Tekrar dene.",
  },
  landing: {
    eyebrow: "Özgün ve iki dilli bir kelime bulmacası",
    title: "İpucunu oku. Kelimeyi bul.",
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
      daily: {
        name: "Günlük Görev",
        summary: "Her UTC gününde yenilenen, herkes için aynı beş sunucu seçimi kelime.",
        meta: "5 tur · tek resmî deneme",
      },
    },
  },
  play: {
    eyebrow: "Mod seçimi",
    title: "Temponu seç",
    intro: "On turluk dengeli Classic'i veya altmış saniyelik Hızlı Seri'yi seç.",
    availableNext: "Şimdi oynanabilir",
    comingNext: "Şimdi oynanabilir",
    classicDescription:
      "İpuçlarının, sınırlı yardımların ve sürenin puanını biçimlendirdiği on turluk dengeli oyun.",
    quickRushDescription:
      "Bir dakika içinde çözebildiğin kadar farklı kelimeyi bulduğun kısa yarış.",
    dailyDescription:
      "Beş ortak kelime, her biri için yirmi beş saniye ve tüm görevde tek Harf Açma hakkı.",
    classicDetails: ["10 tur", "Harf Açma, Dondur, Riskli Yanıt", "Sınırlı seri bonusu"],
    quickRushDetails: ["60 saniyelik ortak süre", "Pas 1 saniye götürür", "Kelime tekrarı yok"],
    dailyDetails: ["Aynı UTC görevi", "5 × 25 saniyelik tur", "Bitirdikten sonra alıştırma"],
    statusNote: "Classic, Hızlı Seri ve Günlük Görev Türkçe ve İngilizce oynanabilir.",
    startClassic: "Classic'i başlat",
    startQuickRush: "Hızlı Seri'yi başlat",
    startDaily: "Günlük Görevi oyna",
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
    riskConfirmBody: "Doğru yanıt 1,5 kat puan kazandırır. Yanlış yanıt turu hemen bitirir. Artık yeni harf açılamaz.",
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
  quickRush: {
    title: "Hızlı Seri",
    intro: "Ortak 60 saniyelik süre dolmadan olabildiğince çok farklı kelime çöz.",
    startAction: "Hızlı Seri'yi başlat",
    resumeTitle: "Kayıtlı Hızlı Seri",
    resumeBody: "Bu sekmede geçerli bir Hızlı Seri oturumu bulundu. Devam et veya yeni bir tohumla başla.",
    resumeAction: "Hızlı Seri'ye devam et",
    discardAction: "Yeni Hızlı Seri başlat",
    time: "Süre",
    seconds: "saniye",
    score: "Puan",
    correctCount: "Doğru",
    skippedCount: "Pas",
    incorrectCount: "Yanlış deneme",
    wordProgress: "Kelime",
    clue: "İpucu",
    category: "Kategori",
    answerLength: "Yanıt uzunluğu",
    letters: "harf",
    maskedStatus: "{total} harfli kelime; tüm harfler gizli",
    answerLabel: "Yanıtın",
    answerPlaceholder: "Tek kelime yaz",
    submit: "Yanıtı gönder",
    skip: "Pas geç (−{seconds} saniye)",
    invalidEmpty: "Göndermeden önce bir yanıt yaz.",
    invalidSpace: "Boşluk kullanmadan tek kelime yaz.",
    invalidCharacter: "Yalnızca harf kullan; noktalama işaretleri kabul edilmez.",
    incorrectFeedback: "Yanlış yanıt. Oturum süresinden {seconds} saniye düştü.",
    correctFeedback: "Doğru. {points} puan kazandın.",
    skippedFeedback: "Pas geçilen yanıt: {answer}. Oturum süresinden {seconds} saniye düştü.",
    timerThirty: "30 saniye kaldı.",
    timerTen: "10 saniye kaldı.",
    timerFive: "5 saniye kaldı.",
    timerExpired: "Süre doldu.",
    correct: "Doğru",
    skipped: "Pas",
    timedOut: "Süre doldu",
    resolvedAnswer: "Yanıt",
    sessionSeed: "Oturum tohumu",
    summaryTitle: "Hızlı Seri tamamlandı",
    summaryIntro: "Yerel hız oturumun tamamlandı.",
    completionReason: "Tamamlanma nedeni",
    timerReason: "Ortak süre doldu",
    poolReason: "Tüm mevcut kelimeler tamamlandı",
    sessionDuration: "Oturum süresi",
    correctAnswers: "Doğru yanıtlar",
    skippedWords: "Pas geçilen kelimeler",
    incorrectAttempts: "Yanlış denemeler",
    accuracy: "Doğruluk",
    accuracyDetail: "Doğru yanıtların tüm geçerli yanıt gönderimlerine oranı.",
    averageCorrectTime: "Ortalama doğru yanıt süresi",
    fastestCorrectTime: "En hızlı doğru yanıt",
    noCorrectAnswers: "Doğru yanıt yok",
    wordsAttempted: "Denenen kelimeler",
    wordResults: "Kelime sonuçları",
    newGame: "Yeni Hızlı Seri",
    replaySeed: "Aynı tohumu yeniden oyna",
    returnModes: "Mod seçimine dön",
    playClassic: "Classic oyna",
  },
  account: {
    signInTitle: "Tekrar hoş geldin", signInIntro: "Tamamlanan oyunları ve Günlük ilerlemeyi cihazlar arasında saklamak için giriş yap.",
    signUpTitle: "Hesabını oluştur", signUpIntro: "Hesap isteğe bağlıdır. Kayıt olmadan misafir olarak oynamaya devam edebilirsin.",
    checkEmail: "E-postanı kontrol et",
    signUpVerificationHelp: "E-postandaki doğrulama bağlantısını aç, ardından giriş yap. Bu adresi daha önce doğruladıysan şimdi giriş yapabilirsin.",
    email: "E-posta", password: "Parola", confirmPassword: "Parolayı doğrula", signIn: "Giriş yap", createAccount: "Hesap oluştur",
    accountCreated: "Hesap oluşturuldu.", invalidCredentials: "E-posta veya parola yanlış.", validationError: "İşaretli alanları kontrol et.",
    passwordMismatch: "Parolalar eşleşmiyor.", passwordPolicy: "Büyük harf, küçük harf ve sayı içeren 12–128 karakter kullan.",
    verifyEmail: "E-postayı doğrula", verificationIntro: "Hesap güvenliğini güçlendirmek için e-posta adresini onayla.", verificationEmailSent: "Hesap doğrulama e-postası alabiliyorsa yeni bir bağlantı gönderildi.", resendVerificationEmail: "Doğrulama e-postasını yeniden gönder", emailVerified: "E-posta doğrulandı", emailNotVerified: "E-posta doğrulanmadı", invalidVerificationLink: "Bu doğrulama bağlantısı geçersiz.", verificationLinkExpired: "Bu doğrulama bağlantısının süresi doldu.", forgotPassword: "Parolanı mı unuttun?", forgotPasswordIntro: "E-posta adresini gir. Bir hesap varsa sıfırlama bağlantısı göndereceğiz.", resetPassword: "Parolayı sıfırla", resetPasswordIntro: "WordX hesabın için yeni bir parola seç.", passwordResetEmailSent: "Bu e-posta için bir hesap varsa parola sıfırlama bağlantısı gönderildi.", passwordChanged: "Parola değiştirildi", signInAgain: "Yeni parolanla yeniden giriş yap.", serviceTemporarilyUnavailable: "Hizmet geçici olarak kullanılamıyor.", tooManyRequests: "Çok fazla istek gönderildi.", tryAgainLater: "Daha sonra yeniden dene.", emailDeliveryDelayed: "E-posta teslimatı gecikebilir.",
    sessionExpired: "Oturumunun süresi doldu. Yeniden giriş yap.", unavailable: "Hesap hizmetleri geçici olarak kullanılamıyor.", publicAccountsUnavailable: "Bu herkese açık demoda hesap özellikleri geçici olarak kullanılamıyor. Tüm oyun modları hesap olmadan oynanabilir.",
    overviewTitle: "Hesabın", overviewIntro: "Giriş yaptıktan sonra tamamlanan oyunlar güvenle saklanır ve cihazlar arasında kullanılabilir.",
    history: "Oyun geçmişi", settings: "Ayarlar", memberSince: "Üyelik tarihi", totalCompleted: "Tamamlanan oyun",
    classicPlayed: "Classic oyunu", quickRushPlayed: "Hızlı Seri oyunu", dailyCompleted: "Günlük görev",
    bestClassic: "En iyi Classic", bestQuickRush: "En iyi Hızlı Seri", currentStreak: "Güncel seri", bestStreak: "En iyi seri",
    preferredLocale: "Tercih edilen dil", saveSettings: "Ayarları kaydet", progressSaved: "İlerleme hesabına kaydedildi.",
    savingFailed: "Oyun tamamlandı ancak hesap ilerlemesi kaydedilemedi.", deviceLocal: "Misafir ilerlemesi bu cihazda kalır.",
    crossDevice: "Tamamlanan oyunları cihazlar arasında saklamak için oynamadan önce giriş yap.", importTitle: "Misafir Günlük ilerlemesini içe aktar",
    importBody: "Bu tarayıcıdaki geçerli resmî Günlük tamamlamalarını inceleyip açıkça içe aktar. Yerel kayıtlar korunur.",
    importAction: "İlerlemeyi içe aktar", importCancel: "Şimdi değil", importCompleted: "İçe aktarma tamamlandı", imported: "Aktarıldı",
    alreadyExists: "Zaten kayıtlı", rejected: "Reddedildi", noGames: "Bu filtrelere uyan tamamlanmış oyun yok.",
    allModes: "Tüm modlar", allLocales: "Tüm diller", filter: "Filtreleri uygula", score: "Puan", completedAt: "Tamamlandı",
    nextPage: "Sonraki sayfa", previousPage: "Önceki sayfa", classic: "Classic", quickRush: "Hızlı Seri", daily: "Günlük Görev", englishLanguage: "İngilizce", turkishLanguage: "Türkçe",
    overviewNav: "Genel bakış", progress: "İlerleme", security: "Güvenlik", privacy: "Gizlilik", signOut: "Çıkış yap",
    dataExport: "Veri dışa aktarma", exportExplanation: "Hesabının, tercihlerinin, oyun geçmişinin, içe aktarılan Günlük kayıtlarının, XP defterinin ve başarımlarının sürümlü JSON kopyasını indir.",
    exportExcludes: "Dışa aktarma; parolaları, kimlik bilgilerini, oturum belirteçlerini, çerezleri, doğrulama belirteçlerini, gizli anahtarları ve iç günlükleri içermez.", downloadData: "Verilerimi indir", exportFailed: "Dışa aktarma başarısız oldu. Lütfen yeniden dene.",
    deleteAccount: "Hesabı sil", permanentDeletion: "Kalıcı silme", deleteExplanation: "Hesabını, kimlik doğrulama oturumlarını, oyun geçmişini, içe aktarılan kayıtları, XP'yi ve başarımları kalıcı olarak siler. Bu işlem geri alınamaz.",
    downloadRecommended: "Önce verilerini indirmeni öneririz; ancak bu zorunlu değildir.", openDeletion: "Hesap silme işlemine devam et", deleteDialogTitle: "Hesap kalıcı olarak silinsin mi?", deleteConfirmation: "Güncel parolanı gir ve tüm hesap verilerinin kalıcı olarak silineceğini anladığını doğrula.",
    confirmDeletionCheck: "Bu silme işleminin kalıcı olduğunu anlıyorum.", deleteFinal: "Hesabımı kalıcı olarak sil", cancel: "Vazgeç", reauthenticationFailed: "Yeniden kimlik doğrulama başarısız oldu.", deleteFailed: "Hesap silinemedi. Silme işlemi başarılı olarak bildirilmedi.", accountDeleted: "Hesap silindi", accountDeletedBody: "WordX hesabın ve kayıtlı verileri kalıcı olarak silindi. Misafir olarak oynamaya devam edebilirsin.",
    activeSessions: "Etkin oturumlar", securityIntro: "Hesabında kayıtlı oturumları incele ve artık kullanmadığın erişimleri iptal et.", currentSession: "Geçerli oturum", created: "Oluşturuldu", updated: "Son güncelleme", expires: "Sona erme", device: "Cihaz", unknownDevice: "Kayıtlı tarayıcı oturumu",
    revokeSession: "Oturumu iptal et", revokeOthers: "Diğer tüm oturumları iptal et", confirmRevokeOthers: "Bu oturumu koruyup diğer tüm etkin oturumlar iptal edilsin mi?", sessionRevoked: "Oturum iptal edildi.", sessionsRevoked: "Diğer tüm oturumlar iptal edildi.", sessionActionFailed: "Oturum işlemi tamamlanamadı.", noOtherSessions: "Başka etkin oturum yok.",
    progressTitle: "İlerlemen", progressIntro: "Özel XP ve başarımlar yalnızca güvenilir tamamlanmış oyunlardan türetilir; oyun erişimini veya zorluğunu etkilemez.", level: "Seviye", totalXp: "Toplam XP", xpUnit: "XP", xpToNext: "Sonraki seviyeye kalan XP", maximumLevel: "En yüksek seviyeye ulaşıldı", achievements: "Başarımlar", locked: "Kilitli", unlocked: "Açıldı", recentXp: "Son XP hareketleri", noXp: "XP kazanmak için giriş yaptıktan sonra Classic, Hızlı Seri veya resmî Günlük oyununu tamamla.", totalTrustedGames: "Güvenilir tamamlanan oyunlar", classicXp: "Classic tamamlaması", quickRushXp: "Hızlı Seri tamamlaması", dailyXp: "Günlük tamamlaması",
    firstGame: "İlk oyun", firstGameCondition: "Bir güvenilir oyunu tamamla.", firstClassic: "Classic başlangıcı", firstClassicCondition: "Bir Classic oyununu tamamla.", firstQuickRush: "Hızlı başlangıç", firstQuickRushCondition: "Bir Hızlı Seri oyununu tamamla.", firstDaily: "Günlük başlangıç", firstDailyCondition: "Bir resmî Günlük Görevi tamamla.", dailyStreak3: "Üç günlük ritim", dailyStreak3Condition: "Üç ardışık günde resmî Günlük Görev tamamla.", dailyStreak7: "Yedi günlük ritim", dailyStreak7Condition: "Yedi ardışık günde resmî Günlük Görev tamamla.", classicPerfect: "Kusursuz Classic", classicPerfectCondition: "On Classic turunun tamamını doğru yanıtla.", quickAllWords: "Seri tamamlayıcı", quickAllWordsCondition: "Mevcut tüm Hızlı Seri kelimelerini doğru çöz.", tenGames: "On oyun", tenGamesCondition: "On güvenilir oyun tamamla.", fiftyGames: "Elli oyun", fiftyGamesCondition: "Elli güvenilir oyun tamamla.",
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
    dailyTitle: "Günlük Görev",
    dailyBody:
      "Geçerli UTC tarihi için herkesle aynı beş kelimeyi çöz. Her tur yirmi beş saniyedir; tüm görevde tek Harf Açma ve dil başına tarayıcıda tek resmî deneme bulunur.",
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
      "Tüm eylemlere klavyeyle ve görünür odak halkasıyla erişilir. Süre eşikleri ve puan değişimleri ekran okuyucu durum alanlarında duyurulur; uyarılar renkle birlikte simge ve metinle de gösterilir ve azaltılmış hareket tercihi korunur.",
  },
  footer: {
    disclaimer:
      "WordX özgün bir kelime oyunudur; herhangi bir televizyon programı veya ticari kelime oyunu markasıyla bağlantılı değildir.",
    phase: "v2.0 · Lexical Arena",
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
