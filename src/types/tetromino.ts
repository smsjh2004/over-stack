export const TETROMINO_TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'] as const;
export type TetrominoType = (typeof TETROMINO_TYPES)[number];

/** 보드에 떨어지는 조각. CURSE는 주술사 변형 규칙의 5칸 저주 미노 */
export type PieceKind = TetrominoType | 'CURSE';
