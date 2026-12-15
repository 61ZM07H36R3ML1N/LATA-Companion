/**
 * Legacy zodiac compatibility bridge.
 *
 * New consumers should import from @lata/game-data.
 */
export {
  ZODIAC_SIGNS,
  ZODIAC_LIST,
  isZodiacSign,
  getZodiacInfo,
} from '@lata/game-data';

export type {
  ZodiacSign,
  ZodiacInfo,
} from '@lata/game-data';