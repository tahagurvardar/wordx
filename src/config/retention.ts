export const RETENTION = {
  emailDeliveryEventsDays: 30,
  expiredAuthRecordsGraceDays: 7,
  rateLimitRowsHours: 24,
  structuredLogsDays: 30,
  userOwnedGameData: "until-account-deletion",
  progressionData: "until-account-deletion",
  accountExports: "stream-only",
  guestData: "browser-controlled",
} as const;
