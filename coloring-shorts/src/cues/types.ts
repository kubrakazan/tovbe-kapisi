/** Şarkıdaki bir renk ifadesinin zamanlaması (saniye). */
export type PaletteCue = {
  /** Paletin ekranda belirdiği an (sn). */
  start: number;
  /** Paletin kaybolmaya başladığı an (sn). */
  end: number;
  /** Renk adları, örn. ["red", "yellow", "blue"]. NAMED_COLORS içinde olmalı. */
  colors: string[];
};

/** İngilizce renk adı -> hex. Video ingilizce olduğu için etiketler de ingilizce. */
export const NAMED_COLORS: Record<string, string> = {
  red: '#E63946',
  orange: '#FF8C1A',
  yellow: '#FFD23F',
  green: '#4CAF50',
  blue: '#2D7FF9',
  purple: '#8E44AD',
  pink: '#FF6FA3',
  brown: '#8B5A2B',
  black: '#2B2630',
  white: '#FFFFFF',
};
