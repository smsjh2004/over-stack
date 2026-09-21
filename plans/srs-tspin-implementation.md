# Execution Plan: SRS & T-Spin System

## Objective
Implement the full Tetris Guideline SRS (Super Rotation System) kick tables and T-Spin detection (3-Corner Rule).

## Proposed Changes

### 1. SRS Kick Tables (`src/core/constants.ts` or new `src/core/srsData.ts`)
- Define the standard 0, 1, 2, 3 rotation states.
- Implement the 5-point kick table for J, L, S, T, Z pieces.
- Implement the specialized kick table for the I piece.
- Define rotation transitions (e.g., 0->1, 1->0, 1->2, etc.).

### 2. Engine Refactoring (`src/core/TetrisEngine.ts`)
- **`rotationState`**: Add a state property to `Piece` to track 0, 1, 2, 3.
- **`rotateSRS()`**: A new rotation method that:
    1. Determines the target rotation state.
    2. Retrieves the corresponding kick offsets.
    3. Tests each offset using `checkCollision`.
    4. If successful, records if the last move was a "Rotation" for T-Spin detection.
- **T-Spin Detection (`checkTSpin`)**:
    - Triggered only when the last move was a rotation of a T-piece.
    - **3-Corner Rule**: Check the 4 corners relative to the T-piece center.
    - If at least 3 corners are occupied (grid or wall), it's a T-Spin.
    - Determine if it's a "Mini" based on the "pointing" corners.

### 3. State & Scoring Integration
- Update `clearLines` to return not just the count, but the type of clear (Single, Double, Triple, Tetris, T-Spin Single/Double/Triple).

## Execution Steps
1. **Define SRS Data**: Create constants for all 8 transitions and their offsets.
2. **Update Engine**: Integrate SRS into the rotation logic.
3. **Implement T-Spin Logic**: Add corner-checking and classification.
4. **Log**: Update `update.md` in Korean.

## Verification Plan
- **SRS Test**: Perform a "T-Spin Triple" setup and verify the piece kicks into the hole.
- **I-Piece Kick**: Verify I-piece can kick over a 1-block height at the wall.
- **T-Spin Detection**: Verify console/state logs "T-Spin" when the 3-corner rule is met.
