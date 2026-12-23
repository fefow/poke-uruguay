// Postes indicadores de rumbo (los carteles de flecha de los cruces de camino, ver fingerposts.ts).
// Un poste lleva una tablita por cada rumbo al que apunta: el casillero dice cuáles (máscara de bits n=1, e=2, s=4,
// w=8), así el dibujo 2D y el modelo 3D salen del carácter solo. Son 15 caracteres seguidos desde U+16A0.
export const POST_BASE = 0x16a0;
export const POST_BITS = { n: 1, e: 2, s: 4, w: 8 } as const;
export type PostDir = keyof typeof POST_BITS;
export const POST_DIRS: PostDir[] = ['n', 'e', 's', 'w'];
export const POST_ARROW: Record<PostDir, string> = { n: '↑', e: '→', s: '↓', w: '←' };
/** El carácter del poste que apunta a esos rumbos (máscara 1..15). */
export const postChar = (mask: number) => String.fromCharCode(POST_BASE + mask - 1);
/** La máscara de rumbos de un carácter de poste, o 0 si no es un poste. */
export const postMask = (c: string | undefined | null) => {
  const k = c ? c.charCodeAt(0) - POST_BASE + 1 : 0;
  return c && c.length === 1 && k >= 1 && k <= 15 ? k : 0;
};
export const POST_CHARS: string[] = Array.from({ length: 15 }, (_, i) => postChar(i + 1));
