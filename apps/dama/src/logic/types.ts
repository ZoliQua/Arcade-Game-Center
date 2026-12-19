export type Variant = 'hu8' | 'intl10';
export type Side = 'white' | 'black';
export type Piece = { side: Side; king: boolean };

/**
 * `squares` holds one entry per dark square (32 / 50), numbered row by row from
 * black's side as in standard draughts notation (index 0 = top-left dark square).
 */
export type Board = { variant: Variant; size: 8 | 10; squares: (Piece | null)[] };
