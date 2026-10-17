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
import { playSound, preloadSounds, resumeAudio, suspendAudio, unlockAudio } from './core/audio';

function App() {
  const status = useGameStore((state) => state.status);

  // 첫 입력에서 오디오를 깨운다. 브라우저가 그전에는 소리를 막는다.
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      // 바로 쓰는 소리부터 미리 받아 둔다
      preloadSounds(['click', 'deny', 'move', 'rotate', 'harddrop', 'lock', 'place']);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // 버튼을 누를 때마다 짧은 소리를 낸다. 못 누르는 버튼은 다른 소리가 난다.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const button = (e.target as HTMLElement | null)?.closest('button');
      if (!button) return;
      playSound(button.hasAttribute('disabled') ? 'deny' : 'click');
    };
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, []);

  // 탭이 뒤로 가면 소리를 멈춘다
  useEffect(() => {
    const onVisible = () => (document.hidden ? suspendAudio() : resumeAudio());
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return (
    <div className="app">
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
    </div>
  );
}

export default App;
