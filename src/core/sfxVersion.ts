// scripts/make-sfx.mjs가 소리를 만들 때 함께 적는다. 직접 고치지 않는다.
// 소리 파일 내용이 바뀌면 값도 바뀌어서, 브라우저가 옛 소리를 쓰지 않게 된다.
export const SFX_VERSION: Record<string, string> = {
  click: '7b13d2b0',
  hover: '6223b5fc',
  tick: '555b223c',
  move: '1e58188f',
  place: '9d35bcc3',
  lock: '3d95dda7',
  clear1: '68818801',
  clear2: '40aaa43b',
  clear3: '988cdf34',
  tetris: 'd9caceae',
  combo: '60049976',
  perfect: '127d8d6e',
  topout: 'ece4f105',
  garbage: '8aba382e',
  curse: '3f7fc87d',
  count: '01d1d032',
  go: '8d422b36',
  shield: 'd2c46814',
  win: 'cecc5448',
  lose: '5908eeaf',
  enrage: '6e839913',
  buy: '05c1f3f0'
};
