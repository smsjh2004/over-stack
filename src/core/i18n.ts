export const TRANSLATIONS = {
  KR: {
    // Main Menu
    startRun: '런 시작',
    settings: '설정',
    prototype: '프로토타입',
    
    // Settings Tabs
    tabGame: '게임 설정',
    tabControls: '컨트롤',
    tabLanguage: '언어',
    tabStats: '통계',
    
    // Game Settings
    dasLabel: 'DAS (입력 지연)',
    arrLabel: 'ARR (자동 반복 속도)',
    sdrLabel: '소프트 드롭 속도',
    effectsLabel: '이펙트 강도',
    effectsHint: '사양이 낮거나 녹화할 때는 보통이나 낮음을 쓰세요',
    effectsOff: '이펙트 효과 끄기',
    effectsOffHint: '켜면 꾸미는 연출을 모두 끄고 게임에 필요한 표시만 남겨요',
    effectsOn: '이펙트 켜짐',
    effectsOffState: '이펙트 꺼짐',
    effectLevels: {
      HIGH: '높음',
      MEDIUM: '보통',
      LOW: '낮음',
      OFF: '끄기',
    },
    gridStyleLabel: '그리드 스타일',
    gridColorLabel: '그리드 색상',
    gridThicknessLabel: '그리드 두께',
    
    sdrOptions: {
      40: '느림',
      20: '중간',
      10: '빠름',
      5: '매우빠름',
      0: '즉시'
    },
    
    gridStyles: {
      NONE: '없음',
      STANDARD: '표준',
      VERTICAL: '세로',
      FULL: '전체'
    },
    
    gridColors: {
      white: '화이트',
      gold: '골드',
      blue: '블루',
      green: '그린',
      red: '레드'
    },
    
    // Controls Settings
    moveLeft: '왼쪽 이동',
    moveRight: '오른쪽 이동',
    softDrop: '소프트 드롭',
    hardDrop: '하드 드롭',
    rotateCCW: '왼쪽 회전',
    rotateCW: '오른쪽 회전',
    hold: '홀드',
    waitingInput: '입력 대기 중...',
    
    // Buttons
    applyReturn: '완료',
    giveUp: '포기하기',
    choose: '선택',
    
    // Game UI
    holdLabel: 'HOLD',
    nextLabel: 'NEXT',
    statsLabel: 'STATS',
    stageProgress: '스테이지 진행도',
    scoreLabel: '점수',
    linesLabel: '라인',
    attackLabel: '공격',
    comboLabel: '콤보',
    menuButton: '메뉴',
    
    // Dungeon UI
    dungeonTitle: '던전 아키텍트',
    deckTitle: '보유 덱 (선택하여 배치)',
    missionSuccess: '미션 성공!',
    rewardInfo: '라인 완성 보상 블록을 선택하세요',
    ready: '준비됨',
    instruction: {
      select: '덱에서 블록을 선택하여 던전 개척을 시작하세요',
      move: '방향키: 이동 | R: 회전 | Space: 배치'
    },
    warnings: {
      selectFirst: '먼저 덱에서 블록을 선택해주세요!',
      invalidPos: '이 위치에는 블록을 배치할 수 없습니다!'
    }
  },
  EN: {
    // Main Menu
    startRun: 'Start run',
    settings: 'Settings',
    prototype: 'PROTOTYPE',
    
    // Settings Tabs
    tabGame: 'Game',
    tabControls: 'Controls',
    tabLanguage: 'Language',
    tabStats: 'Stats',
    
    // Game Settings
    dasLabel: 'DAS (Delayed Auto Shift)',
    arrLabel: 'ARR (Auto Repeat Rate)',
    sdrLabel: 'Soft Drop Speed',
    effectsLabel: 'Effects',
    effectsHint: 'Use Medium or Low on slower machines or while recording',
    effectsOff: 'Turn effects off',
    effectsOffHint: 'Drops every decorative effect and keeps only what the game needs',
    effectsOn: 'Effects on',
    effectsOffState: 'Effects off',
    effectLevels: {
      HIGH: 'High',
      MEDIUM: 'Medium',
      LOW: 'Low',
      OFF: 'Off',
    },
    gridStyleLabel: 'Grid Style',
    gridColorLabel: 'Grid Color',
    gridThicknessLabel: 'Grid Thickness',
    
    sdrOptions: {
      40: 'Slow',
      20: 'Medium',
      10: 'Fast',
      5: 'Very Fast',
      0: 'Instant'
    },
    
    gridStyles: {
      NONE: 'None',
      STANDARD: 'Standard',
      VERTICAL: 'Vertical',
      FULL: 'Full'
    },
    
    gridColors: {
      white: 'White',
      gold: 'Gold',
      blue: 'Blue',
      green: 'Green',
      red: 'Red'
    },
    
    // Controls Settings
    moveLeft: 'Move Left',
    moveRight: 'Move Right',
    softDrop: 'Soft Drop',
    hardDrop: 'Hard Drop',
    rotateCCW: 'Rotate Left',
    rotateCW: 'Rotate Right',
    hold: 'Hold',
    waitingInput: 'Waiting...',
    
    // Buttons
    applyReturn: 'Done',
    giveUp: 'GIVE UP',
    choose: 'CHOOSE',
    
    // Game UI
    holdLabel: 'HOLD',
    nextLabel: 'NEXT',
    statsLabel: 'STATS',
    stageProgress: 'Stage Progress',
    scoreLabel: 'Score',
    linesLabel: 'Lines',
    attackLabel: 'Attack',
    comboLabel: 'Combo',
    menuButton: 'MENU',
    
    // Dungeon UI
    dungeonTitle: 'DUNGEON ARCHITECT',
    deckTitle: 'YOUR DECK',
    missionSuccess: 'MISSION SUCCESS!',
    rewardInfo: 'Choose a reward block for line clear',
    ready: 'READY',
    instruction: {
      select: 'Select a block from deck to start',
      move: 'Arrows: Move | R: Rotate | Space: Place'
    },
    warnings: {
      selectFirst: 'Please select a block first!',
      invalidPos: 'Cannot place block here!'
    }
  }
};

export type Localized = { KR: string; EN: string };

/** 인라인 번역 헬퍼: tx(lang, '한국어', 'English') */
export const tx = (lang: 'KR' | 'EN', KR: string, EN: string) => (lang === 'KR' ? KR : EN);
