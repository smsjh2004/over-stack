# Execution Plan: Strict 7-Bag Rule Implementation

## Objective
Reimplement the piece generation logic to strictly follow the 7-bag rule, ensuring each sequence of 7 pieces contains exactly one of each Tetromino type (I, J, L, O, S, T, Z).

## Proposed Changes

### 1. Engine Refinement (`src/core/TetrisEngine.ts`)
- **`generateBag()`**: A dedicated private method to return a fresh, shuffled set of all 7 pieces.
- **`fillNextQueue()`**: 
    - Ensure it always maintains at least 14 pieces (two full bags) in the queue for the 5-piece preview and internal stability.
    - Strictly use the `generateBag()` method to refill.
- **`shuffle()`**: Ensure the Fisher-Yates shuffle is implemented correctly without any side effects or reference issues.

### 2. Verification
- Add a temporary log or internal check to verify that every 7 pieces pulled from the queue contain no duplicates.

## Execution Steps
1. **Refactor `TetrisEngine.ts`**: Clean up `shuffle` and `fillNextQueue`.
2. **Implement `generateBag`**: Explicitly define the bag generation.
3. **Log**: Update `update.md` in Korean.

## Verification Plan
- **Distribution Test**: Run the game and observe the Next queue. Verify that within any 7-piece window (offset correctly to bag boundaries), all 7 types appear exactly once.
