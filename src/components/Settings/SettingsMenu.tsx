import React, { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import styles from './SettingsMenu.module.css';
import type { KeyBindings, GridStyle, EffectLevel } from '../../types/game';
import { TRANSLATIONS, tx } from '../../core/i18n';
import { Close, Reload } from 'pixelarticons/react';
import { Pix } from '../common/GameIcons';

type TabType = 'GAME' | 'CONTROLS' | 'SOUND' | 'LANGUAGE';

type Props = {
  /** 다른 화면 안에 끼워 넣는 모드. 전체 화면 틀과 닫기 버튼을 뺀다. */
  embedded?: boolean;
};

const SettingsMenu: React.FC<Props> = ({ embedded = false }) => {
  const { settings, updateSettings, closeSettings, resetSettings } = useGameStore();
  const t = TRANSLATIONS[settings.language];
  const [activeTab, setActiveTab] = useState<TabType>('GAME');
  const [rebindingKey, setRebindingKey] = useState<keyof KeyBindings | null>(null);

  const formatKey = (code: string) => {
    return code
      .replace('Key', '')
      .replace('Digit', '')
      .replace('ArrowLeft', '←')
      .replace('ArrowRight', '→')
      .replace('ArrowUp', '↑')
      .replace('ArrowDown', '↓')
      .replace('Space', 'SPACE')
      .replace('ControlLeft', 'L-CTRL')
      .replace('ControlRight', 'R-CTRL')
      .replace('ShiftLeft', 'L-SHIFT')
      .replace('ShiftRight', 'R-SHIFT');
  };

  const handleKeyRebind = (action: keyof KeyBindings) => {
    setRebindingKey(action);
    const listener = (e: KeyboardEvent) => {
      e.preventDefault();
      updateSettings({ keys: { ...settings.keys, [action]: e.code } });
      setRebindingKey(null);
      window.removeEventListener('keydown', listener);
    };
    window.addEventListener('keydown', listener);
  };

  const lang = settings.language;
  const volumeText = (v: number) => (v === 0 ? tx(lang, '끔', 'Off') : `${v}%`);

  /** 소리 탭: 전체 켜기/끄기, 효과음 크기, 배경음악 크기 */
  const renderSoundSettings = () => (
    <div className={styles.tabContent}>
      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{tx(lang, '소리', 'Sound')}</span>
          <span className={styles.value}>{tx(lang, '효과음과 배경음악을 한 번에 켜고 꺼요', 'Turns all effects and music on or off')}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.soundOn}
          className={`${styles.toggle} ${settings.soundOn ? styles.toggleOn : ''}`}
          onClick={() => updateSettings({ soundOn: !settings.soundOn })}
        >
          <span className={styles.toggleKnob} aria-hidden="true" />
          <span className={styles.toggleText}>{settings.soundOn ? tx(lang, '켜짐', 'On') : tx(lang, '꺼짐', 'Off')}</span>
        </button>
      </div>

      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{tx(lang, '효과음 크기', 'Effects volume')}</span>
          <span className={`${styles.value} num`}>{volumeText(settings.sfxVolume)}</span>
        </div>
        <input type="range" min="0" max="100" step="5" value={settings.sfxVolume} disabled={!settings.soundOn}
          aria-label={tx(lang, '효과음 크기', 'Effects volume')}
          onChange={(e) => updateSettings({ sfxVolume: parseInt(e.target.value) })} className={styles.slider} />
      </div>

      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{tx(lang, '배경음악 크기', 'Music volume')}</span>
          <span className={`${styles.value} num`}>{volumeText(settings.musicVolume)}</span>
        </div>
        <input type="range" min="0" max="100" step="5" value={settings.musicVolume} disabled={!settings.soundOn}
          aria-label={tx(lang, '배경음악 크기', 'Music volume')}
          onChange={(e) => updateSettings({ musicVolume: parseInt(e.target.value) })} className={styles.slider} />
      </div>
    </div>
  );

  /** 설정 묶음의 머리: 제목 옆으로 구분선이 이어지고, 아래에 한 줄 설명이 붙는다 */
  const section = (title: string, desc: string) => (
    <div className={styles.sectionHead}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <p className={styles.sectionDesc}>{desc}</p>
    </div>
  );

  /** 게임 설정 탭: 조작(DAS, ARR, 소프트 드롭), 이펙트, 그리드 */
  const renderGameSettings = () => (
    <div className={styles.tabContent}>
      {section(tx(lang, '게임 설정', 'Handling'), tx(lang, '블록이 옆으로 움직이고 아래로 떨어지는 빠르기예요', 'How fast pieces shift sideways and drop'))}
      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{t.dasLabel}</span>
          <span className={`${styles.value} num`}>{settings.das}ms</span>
        </div>
        <input type="range" min="50" max="300" step="5" value={settings.das}
          onChange={(e) => updateSettings({ das: parseInt(e.target.value) })} className={styles.slider} />
      </div>

      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{t.arrLabel}</span>
          <span className={`${styles.value} num`}>{settings.arr}ms</span>
        </div>
        <input type="range" min="0" max="100" step="1" value={settings.arr}
          onChange={(e) => updateSettings({ arr: parseInt(e.target.value) })} className={styles.slider} />
      </div>

      <div className={styles.settingGroup}>
        <div className={styles.labelRow}><span className={styles.label}>{t.sdrLabel}</span></div>
        <div className={styles.radioGroup}>
          {[40, 20, 10, 5, 0].map((val) => (
            <label key={val} className={styles.radioLabel}>
              <input type="radio" name="sdr" value={val} checked={settings.sdr === val}
                onChange={() => updateSettings({ sdr: val })} className={styles.radioInput} />
              <span className={styles.radioText}>{t.sdrOptions[val as keyof typeof t.sdrOptions]}</span>
            </label>
          ))}
        </div>
      </div>

      {section(tx(lang, '이펙트', 'Effects'), tx(lang, '화면이 흔들리고 번쩍이는 연출의 세기예요', 'How strong the shakes and flashes are'))}
      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{t.effectsLabel}</span>
          <span className={styles.value}>{t.effectsHint}</span>
        </div>
        <div className={styles.radioGroup}>
          {(['HIGH', 'MEDIUM', 'LOW'] as EffectLevel[]).map((level) => (
            <label key={level} className={styles.radioLabel}>
              <input type="radio" name="effects" value={level} checked={settings.effects === level}
                onChange={() => updateSettings({ effects: level })} className={styles.radioInput}
                disabled={settings.effects === 'OFF'} />
              <span className={styles.radioText}>{t.effectLevels[level]}</span>
            </label>
          ))}
        </div>
      </div>

      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{t.effectsOff}</span>
          <span className={styles.value}>{t.effectsOffHint}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.effects === 'OFF'}
          className={`${styles.toggle} ${settings.effects === 'OFF' ? styles.toggleOn : ''}`}
          onClick={() => updateSettings({ effects: settings.effects === 'OFF' ? 'HIGH' : 'OFF' })}
        >
          <span className={styles.toggleKnob} aria-hidden="true" />
          <span className={styles.toggleText}>{settings.effects === 'OFF' ? t.effectsOffState : t.effectsOn}</span>
        </button>
      </div>

      {section(tx(lang, '그리드', 'Grid'), tx(lang, '전투 판에 그려지는 격자의 모양과 색이에요', 'The lines drawn on the battle board'))}
      <div className={styles.settingGroup}>
        <div className={styles.labelRow}><span className={styles.label}>{t.gridStyleLabel}</span></div>
        <div className={styles.radioGroup}>
          {(['NONE', 'STANDARD', 'VERTICAL', 'FULL'] as GridStyle[]).map((style) => (
            <label key={style} className={styles.radioLabel}>
              <input type="radio" name="gridStyle" value={style} checked={settings.gridStyle === style}
                onChange={() => updateSettings({ gridStyle: style })} className={styles.radioInput} />
              <span className={styles.radioText}>{t.gridStyles[style]}</span>
            </label>
          ))}
        </div>
      </div>

      <div className={styles.settingGroup}>
        <div className={styles.labelRow}><span className={styles.label}>{t.gridColorLabel}</span></div>
        <div className={styles.colorGroup}>
          {[
            { l: t.gridColors.white, v: 'rgba(255, 255, 255, 0.1)' },
            { l: t.gridColors.gold, v: 'rgba(255, 215, 0, 0.15)' },
            { l: t.gridColors.blue, v: 'rgba(0, 191, 255, 0.15)' },
            { l: t.gridColors.green, v: 'rgba(50, 205, 50, 0.15)' },
            { l: t.gridColors.red, v: 'rgba(255, 69, 0, 0.15)' },
          ].map((option) => (
            <button key={option.v} className={`${styles.colorButton} ${settings.gridColor === option.v ? styles.activeColor : ''}`}
              style={{ backgroundColor: option.v.replace('0.1', '1').replace('0.15', '1') }}
              onClick={() => updateSettings({ gridColor: option.v })} title={option.l} />
          ))}
        </div>
      </div>

      <div className={styles.settingGroup}>
        <div className={styles.labelRow}>
          <span className={styles.label}>{t.gridThicknessLabel}</span>
          <span className={`${styles.value} num`}>{settings.gridThickness.toFixed(1)}px</span>
        </div>
        <input type="range" min="0.5" max="3.0" step="0.1" value={settings.gridThickness}
          onChange={(e) => updateSettings({ gridThickness: parseFloat(e.target.value) })} className={styles.slider} />
      </div>
    </div>
  );

  const renderControlSettings = () => {
    const actions: { label: string; key: keyof KeyBindings }[] = [
      { label: t.moveLeft, key: 'moveLeft' },
      { label: t.moveRight, key: 'moveRight' },
      { label: t.softDrop, key: 'softDrop' },
      { label: t.hardDrop, key: 'hardDrop' },
      { label: t.rotateCCW, key: 'rotateCCW' },
      { label: t.rotateCW, key: 'rotateCW' },
      { label: t.hold, key: 'hold' },
    ];
    return (
      <div className={styles.tabContent}>
        <div className={styles.keybindList}>
          {actions.map(({ label, key }) => (
            <div key={key} className={styles.keybindRow}>
              <span className={styles.keyLabel}>{label}</span>
              <button className={`${styles.keyButton} ${rebindingKey === key ? styles.rebinding : ''}`}
                onClick={() => handleKeyRebind(key)}>
                {rebindingKey === key ? t.waitingInput : formatKey(settings.keys[key])}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderLanguageSettings = () => (
    <div className={styles.tabContent}>
      <div className={styles.settingGroup}>
        <div className={styles.labelRow}><span className={styles.label}>Language / 언어</span></div>
        <div className={styles.radioGroup}>
          <label className={styles.radioLabel}>
            <input type="radio" name="language" value="KR" checked={settings.language === 'KR'}
              onChange={() => updateSettings({ language: 'KR' })} className={styles.radioInput} />
            <span className={styles.radioText}>한국어</span>
          </label>
          <label className={styles.radioLabel}>
            <input type="radio" name="language" value="EN" checked={settings.language === 'EN'}
              onChange={() => updateSettings({ language: 'EN' })} className={styles.radioInput} />
            <span className={styles.radioText}>English</span>
          </label>
        </div>
      </div>
    </div>
  );

  const card = (
      <div className={`${styles.card} ${embedded ? styles.embedded : ''}`}>
        <div className={styles.cardHead}>
          <h1 className={styles.title}>{t.settings}</h1>
          {!embedded && (
            <button className="btn btn-ghost btn-icon" onClick={closeSettings} aria-label={tx(settings.language, '닫기', 'Close')}>
              <Pix icon={Close} />
            </button>
          )}
        </div>
        <div className={styles.tabHeader} role="tablist">
          <button role="tab" aria-selected={activeTab === 'GAME'} className={`${styles.tabButton} ${activeTab === 'GAME' ? styles.active : ''}`} onClick={() => setActiveTab('GAME')}>{t.tabGame}</button>
          <button role="tab" aria-selected={activeTab === 'CONTROLS'} className={`${styles.tabButton} ${activeTab === 'CONTROLS' ? styles.active : ''}`} onClick={() => setActiveTab('CONTROLS')}>{t.tabControls}</button>
          <button role="tab" aria-selected={activeTab === 'SOUND'} className={`${styles.tabButton} ${activeTab === 'SOUND' ? styles.active : ''}`} onClick={() => setActiveTab('SOUND')}>{tx(lang, '소리', 'Sound')}</button>
          <button role="tab" aria-selected={activeTab === 'LANGUAGE'} className={`${styles.tabButton} ${activeTab === 'LANGUAGE' ? styles.active : ''}`} onClick={() => setActiveTab('LANGUAGE')}>{t.tabLanguage}</button>
        </div>
        <div className={styles.body}>
          {activeTab === 'GAME' && renderGameSettings()}
          {activeTab === 'CONTROLS' && renderControlSettings()}
          {activeTab === 'SOUND' && renderSoundSettings()}
          {activeTab === 'LANGUAGE' && renderLanguageSettings()}
        </div>
        {/* 아래 줄: 왼쪽에 기본값으로, 오른쪽에 완료 */}
        {(!embedded || activeTab !== 'LANGUAGE') && (
          <div className={styles.footer}>
            {activeTab !== 'LANGUAGE' && (
              <button
                className="btn"
                onClick={resetSettings}
                title={tx(lang, '설정은 이 브라우저에 저장돼요.', 'Settings are saved in this browser.')}
              >
                <Pix icon={Reload} /> {tx(lang, '기본값으로', 'Restore defaults')}
              </button>
            )}
            {!embedded && (
              <button className={`btn btn-primary ${styles.footerDone}`} onClick={closeSettings}>{t.applyReturn}</button>
            )}
          </div>
        )}
      </div>
  );

  return embedded ? card : <div className={styles.container}>{card}</div>;
};

export default SettingsMenu;
