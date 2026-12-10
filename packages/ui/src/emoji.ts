/** Pin emoji per category (Category.key). Feel free to swap them to your taste. */
export const CATEGORY_EMOJI: Record<string, string> = {
  asia_ethnic: '🌶️',
  bar: '🍸',
  bread: '🍞',
  cafe: '☕',
  chinese: '🥡',
  creative_innovative: '🍽️',
  curry: '🍛',
  french: '🍷',
  gyoza: '🥟',
  hamburger: '🍔',
  ice_gelato: '🍨',
  italian: '🍝',
  izakaya: '🏮',
  japanese: '🍱',
  kissaten: '🫖',
  okonomiyaki: '🥞',
  pizza: '🍕',
  ramen: '🍜',
  shokudo: '🍚',
  soba: '🥢',
  spanish: '🥘',
  steak: '🍖',
  sukiyaki_shabushabu: '🍲',
  sushi: '🍣',
  sweets: '🍰',
  tachinomi: '🍺',
  tempura: '🍤',
  tonkatsu: '🐷',
  toriryori: '🐔',
  udon: '🍥',
  unagi: '🐟',
  wagashi: '🍡',
  yakiniku: '🥩',
  yakitori: '🍢',
  yoshoku: '🍳',
}

export const FALLBACK_EMOJI = '📍'

export function categoryEmoji(category: string): string {
  return CATEGORY_EMOJI[category] ?? FALLBACK_EMOJI
}
