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

function App() {
  const status = useGameStore((state) => state.status);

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
