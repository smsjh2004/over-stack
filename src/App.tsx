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
import { useGameStore } from './store/useGameStore';
import { useEffect } from 'react';
import { playSound } from './core/audio';

function App() {
  const status = useGameStore((state) => state.status);

  // 버튼을 누를 때마다 짧은 소리를 낸다. 누른 것이 먹혔는지 손끝으로 알 수 있다.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) playSound('ui');
    };
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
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
