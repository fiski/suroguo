import type { Level } from '../lib/levels';

// Access phrases: change one together with the clue that points to it.
// Each value is the SHA-256 hex of the normalized password (trimmed of spaces, punctuation and quotes at the ends, single spaces, UPPERCASE).
// Make a new hash with:
//   node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "YOUR PASSWORD"
export const PASSWORD_HASHES: Record<Level, string> = {
  CREW: '10512985045f15069b65de0a5e76c387e15d032ef3f6372a4f7b2e6f2bdb903f',
  OFFICER: 'e8a3210329d7bb5b3b8fbc7057fa108c9b080b10f5d6536abf25c79ab72f231e',
  BOARD: '2cdbd30bc335698091b6353885a7be509773f4cd1ebc344e2140d673feca668f',
};

// TEMPORARY: owner's own key while the real phrases are lost. Opens BOARD (everything). Remove before going live.
export const TEMP_BOARD_HASH = 'b8ab96eac8fcaaf4822b994158af2febf643f0a24c127cc16af207fef1f7893a'; // "tyty"
