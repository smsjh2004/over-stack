# Execution Plan: Rotation & Timing Refinement

## Objective
Implement Counter-Clockwise (CCW) rotation triggered by the `Ctrl` key and adjust the Lock Delay to 1.5 seconds.

## Proposed Changes

### 1. Engine Logic (`src/core/TetrisEngine.ts`)
- **`rotate(piece: Piece, direction: 'CW' | 'CCW')`**:
    - Refactor the rotation method to accept a direction.
    - Implement CCW rotation logic: `newShape[size - 1 - x][y] = piece.shape[y][x]`.
- **`getKickOffsets(type: string, direction: 'CW' | 'CCW')`**:
    - (Optional but recommended) Ensure kick offsets work logically for both directions. For now, we will use the same basic offsets as they are symmetrical.

### 2. Hook Logic (`src/core/useTetris.ts`)
- **`lockTimer`**: Change the timeout from `2000` to `1500` ms.
- **`rotatePiece(direction: 'CW' | 'CCW')`**:
    - Update the callback to handle direction.
- **Input Handling**:
    - Add `ControlLeft` and `ControlRight` (Ctrl keys) to trigger `rotatePiece('CCW')`.
    - Ensure `ArrowUp` triggers `rotatePiece('CW')`.

## Execution Steps
1. **Update Engine**: Refactor `rotate` to support `CCW`.
2. **Update Hook**: 
    - Adjust `lockTimer` duration.
    - Update `rotatePiece` calls.
    - Add `Ctrl` key listeners.
3. **Log**: Update `update.md` in Korean.

## Verification Plan
- **CCW Test**: Press `Ctrl` and verify the piece rotates counter-clockwise with wall kicks.
- **Lock Delay Test**: Verify the piece locks after 1.5 seconds of floor contact.
- **Standard CW**: Verify `ArrowUp` still works correctly.
