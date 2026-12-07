import MainMenu from './components/MainMenu';
import SettingsMenu from './components/Settings/SettingsMenu';
import { DungeonScreen } from './components/Dungeon/DungeonScreen';
import { DuelBattle } from './components/Battle/DuelBattle';
import { EndScreen } from './components/EndScreen';
import { ModeSelect } from './components/Start/ModeSelect';
import { BoonSelect } from './components/Start/BoonSelect';
import { StatsScreen } from './components/Start/StatsScreen';
import { TrainingScreen } from './components/Start/TrainingScreen';
import { CodexScreen } from './components/Start/CodexScreen';
import { useEffect } from 'react';
import { useGameStore } from './store/useGameStore';
import { useRunStore } from './store/useRunStore';
import { playSound, playTap, resumeAudio, suspendAudio, unlockAudio } from './core/audio';
import { pauseMusic, resumeMusic, setMusic, unlockMusic } from './core/music';
import { KEEP, pickTrack } from './core/musicPlan';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { TouchNotice } from './components/common/TouchNotice';

/** 이벤트가 일어난 자리의 누를 수 있는 버튼. 비활성 버튼은 소리를 내지 않는다. */
const liveButton = (target: EventTarget | null) => {
  const button = (target as HTMLElement | null)?.closest?.('button');
  return button && !button.disabled ? button : null;
};

function App() {
  const status = useGameStore((state) => state.status);
  const act = useRunStore(s => s.act);
  const currentEncounter = useRunStore(s => s.currentEncounter);
  const modals = useRunStore(s => s.modals);

  // 화면이 바뀌면 그 화면의 배경음악으로 넘어간다 (musicPlan.ts)
  useEffect(() => {
    const track = pickTrack(status, { act, currentEncounter, modals });
    if (track !== KEEP) setMusic(track);
  }, [status, act, currentEncounter, modals]);

  // 버튼 소리: 누를 때, 그리고 마우스를 올릴 때 (작게)
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      unlockMusic();
    };
    const onPointerDown = (e: PointerEvent) => {
      unlock();
      if (e.button === 0 && liveButton(e.target)) playTap('press');
    };
    // 키보드(Enter, Space)로 누른 버튼은 click만 온다
    const onClick = (e: MouseEvent) => {
      if (e.detail === 0 && liveButton(e.target)) playTap('press');
    };
    const onOver = (e: MouseEvent) => {
      const button = liveButton(e.target);
      // 버튼 안의 글자나 아이콘 사이를 오갈 때는 다시 울리지 않는다
      if (!button || button.contains(e.relatedTarget as Node | null)) return;
      playTap('hover');
    };
    // 슬라이더(소리 크기, DAS, ARR 등)를 끌면 값이 한 칸 바뀔 때마다 "득". 이어지면 "드르륵"이 된다.
    // 값이 클수록 조금 높게 내서, 소리만 들어도 올리는지 내리는지 알 수 있게 한다.
    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement | null;
      if (!el || el.type !== 'range') return;
      const min = Number(el.min || 0);
      const max = Number(el.max || 100);
      const ratio = max > min ? (Number(el.value) - min) / (max - min) : 0;
      playSound('tick', 0.85 + ratio * 0.35);
    };
    const onVisible = () => {
      if (document.hidden) {
        suspendAudio();
        pauseMusic();
      } else {
        resumeAudio();
        resumeMusic();
      }
    };
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('click', onClick);
    window.addEventListener('mouseover', onOver);
    window.addEventListener('input', onInput);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('click', onClick);
      window.removeEventListener('mouseover', onOver);
      window.removeEventListener('input', onInput);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return (
    <div className="app">
      <ErrorBoundary>
        {status === 'MENU' && <MainMenu />}
        {status === 'SETTINGS' && <SettingsMenu />}
        {status === 'STATS' && <StatsScreen />}
        {status === 'TRAINING' && <TrainingScreen />}
        {status === 'CODEX' && <CodexScreen />}
        {status === 'MODE' && <ModeSelect />}
        {status === 'BOON' && <BoonSelect />}
        {status === 'DUNGEON' && <DungeonScreen />}
        {status === 'BATTLE' && <DuelBattle />}
        {status === 'GAMEOVER' && <EndScreen victory={false} />}
        {status === 'VICTORY' && <EndScreen victory />}
      </ErrorBoundary>
      <TouchNotice />
    </div>
  );
}

export default App;
