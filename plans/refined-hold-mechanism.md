# Execution Plan: Refined Hold Mechanism (Competitive Rules)

## Objective
Refactor the Hold feature to strictly adhere to competitive Tetris standards: once-per-turn limit, default rotation reset, and coordinate reset.

## Proposed Changes

### 1. Engine Logic (`src/core/TetrisEngine.ts`)
- **`spawnPiece(type?: TetrominoType, isNatural?: boolean)`**:
    - If `isNatural` is true (spawn after lock-down), set `this.canHold = true`.
    - If `isNatural` is false (swapping via hold), do NOT reset `this.canHold`.
    - Always use the default shape from `TETROMINOS` to ensure rotation is reset.
    - Always calculate starting `x, y` coordinates.
- **`hold(currentType: TetrominoType)`**:
    - Returns the `prevHold` piece if allowed, otherwise throws/returns error.
    - Sets `this.canHold = false` immediately.

### 2. Hook Logic (`src/core/useTetris.ts`)
- **`hold()` callback**:
    - Check `engine.current.canHold`.
    - If true, call `engine.current.hold(piece.type)`.
    - Call `spawn(swappedType, false)` to bring the new piece into play without resetting the hold flag.
- **Input Handling**:
    - Support both `Shift` and `C` keys for Hold.

### 3. State Synchronization
- Ensure the UI (Hold box) updates correctly after the swap.
- Ensure the Ghost Piece is recalculated for the new swapped piece.

## Execution Steps
1. **Refactor Engine**: Update `spawnPiece` and `hold` with the `isNatural` flag logic.
2. **Update Hook**: Update the `hold` function and `spawn` calls.
3. **Key Support**: Add `Shift` key to the event listener.
4. **Log**: Update `update.md` in Korean with the specific rules implemented.

## Verification Plan
- **Rule 1 (Once-per-turn)**: Hold once, verify you cannot hold again until the current piece is locked.
- **Rule 2 (Rotation Reset)**: Rotate a piece, then hold. Hold it back out later and verify it's in its default (0 degree) state.
- **Rule 3 (Coordinate Reset)**: Verify swapped pieces start at the top center.
- **Rule 4 (Empty Box)**: Verify that holding with an empty box pulls from the Next queue.
