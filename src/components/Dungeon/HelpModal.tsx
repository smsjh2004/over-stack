import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Close, Notes } from 'pixelarticons/react';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import type { Marker } from '../../types/dungeon';
import { MARKER_META } from '../common/roomMeta';
import { MarkerIcon, Pix } from '../common/GameIcons';
import styles from './Dungeon.module.css';

/**
 * 그림 한 칸의 뜻.
 * '.' 아직 어두운 칸, ' ' 밝혀진 빈칸, '#' 이미 놓인 블록, '+' 이번에 놓은 블록,
 * 'M' 몬스터, 'E' 엘리트, 'S' 상점, 'C' 캠프파이어, 'V' 이벤트, 'G' 보스 관문
 */
const MARKER_CHAR: Record<string, Marker> = {
  M: 'MONSTER', E: 'ELITE', S: 'SHOP', C: 'CAMP', V: 'EVENT',
};

const MiniGrid: React.FC<{ rows: string[] }> = ({ rows }) => (
  <div className={styles.helpGrid} style={{ gridTemplateColumns: `repeat(${rows[0].length}, 1fr)` }} aria-hidden="true">
    {rows.flatMap((row, y) => row.split('').map((ch, x) => {
      const marker = MARKER_CHAR[ch];
      const cls = [styles.helpCell];
      if (ch === '.') cls.push(styles.helpDark);
      if (ch === '#') cls.push(styles.helpFilled);
      if (ch === '+') cls.push(styles.helpNew);
      if (ch === 'G') cls.push(styles.helpGate);
      if (marker) cls.push(styles.helpMarker);
      return (
        <div key={`${y}-${x}`} className={cls.join(' ')}>
          {marker && <MarkerIcon marker={marker} />}
        </div>
      );
    }))}
  </div>
);

type Page = {
  title: [string, string];
  art: React.ReactNode;
  caption: [string, string];
  points: [string, string][];
};

const pagesFor = (lang: Language): Page[] => [
  {
    title: ['던전 개척', 'Exploring the dungeon'],
    art: <MiniGrid rows={[
      '.... ....',
      '.. ++  M.',
      '.  ++   .',
      '..  #  ..',
      '....  ...',
    ]} />,
    caption: ['밝혀진 빈칸에 블록을 놓으면 주변 2칸이 새로 밝혀져요.', 'Place a block on a lit empty cell to light up cells within 2.'],
    points: [
      ['블록은 1회용이에요. 놓으면 사라지고, 전투 보상으로 다시 모아요.', 'Blocks are single use. You collect more from battle rewards.'],
      ['블록을 놓는 것이 한 턴이에요. 강화는 턴을 쓰지 않아요.', 'Placing a block takes a turn. Upgrading never does.'],
      ['블록이 떨어지거나 놓을 곳이 없으면 고립되어 런이 끝나요. 새 막에 들어가면 블록 3개를 받아요.', 'If you run out of blocks or have nowhere to place them, you are stranded and the run ends. Each new act gives 3 blocks.'],
      ['보스 관문 앞 두 열은 표식이 없는 통로예요.', 'The two columns before the boss gate are a clear corridor.'],
    ],
  },
  {
    title: ['표식 읽기', 'Reading the markers'],
    art: (
      <ul className={styles.helpLegend}>
        {(Object.keys(MARKER_META) as Marker[]).map(m => (
          <li key={m}>
            <MarkerIcon marker={m} />
            <span><b>{MARKER_META[m].name[lang]}</b> {MARKER_META[m].desc[lang]}</span>
          </li>
        ))}
      </ul>
    ),
    caption: ['블록이 덮은 표식이 발동해요.', 'Markers covered by your block trigger.'],
    points: [
      ['몬스터와 엘리트는 전투로 이어져요. 이기면 골드와 블록을 받아요.', 'Monsters and elites start a fight. Winning gives gold and blocks.'],
      ['상점, 캠프파이어, 이벤트는 별도 화면으로 넘어가요.', 'Shops, campfires and events open their own screen.'],
    ],
  },
  {
    title: ['합쳐지는 방', 'Merged rooms'],
    art: <MiniGrid rows={[
      '..     ..',
      '. M+++S .',
      '.  +++  .',
      '.  V C  .',
      '....   ..',
    ]} />,
    caption: ['블록 하나로 표식 여러 개를 한 번에 덮으면 하나의 방으로 합쳐져요.', 'Cover several markers with one block and they merge into a single room.'],
    points: [
      ['적이 여러 마리면 한 전투로 합쳐져요. 적 1마리가 늘 때마다 체력이 크게 오르고 공격 줄도 늘어요.', 'Several foes become one fight: more HP and more attack lines per extra foe.'],
      ['대신 보상도 같이 커져요. 골드가 적 수만큼 배로 늘고, 드랍도 그만큼 더 굴려요.', 'The loot grows too: gold multiplies by the number of foes, and drops roll that many times.'],
      ['상점, 캠프, 이벤트가 같이 덮이면 전투를 이긴 뒤 이어서 열려요. 상점은 30% 할인, 캠프는 회복 2배예요.', 'Shops, camps and events open after you win: 30% off, double healing.'],
      ['전투 시작 전 설명 화면에서 이 방이 주는 효과를 미리 볼 수 있어요.', 'The briefing screen before the fight lists what the room does.'],
    ],
  },
  {
    title: ['열 공명', 'Column resonance'],
    art: <MiniGrid rows={[
      '..#  ....',
      '. #+ .M..',
      '. #+   ..',
      '. #+  ...',
      '..#+ ....',
    ]} />,
    caption: ['세로 한 줄이 블록으로 모두 차면 공명이 일어나요.', 'Filling a whole column makes it resonate.'],
    points: [
      ['공명하면 골드와 블록을 바로 받아요. 1열은 골드 30~50, 4열은 200~260이에요. 체력 회복은 캠프파이어에서만 해요.', 'Resonance instantly gives gold and blocks: 30-50 gold for one column, 200-260 for four. Healing only happens at campfires.'],
      ['3열부터는 무료 강화권도 나와요. 4열이면 최소 1장은 확정이에요.', 'From three columns you can also get free upgrade tickets. Four columns always gives at least one.'],
      ['공명한 열의 적은 체력 30%가 깎인 채로 시작하고, 그 열의 상점은 할인돼요.', 'Foes in that column start at -30% HP and its shop is discounted.'],
      ['한 번에 4열을 채우면 테트리스예요. 보상이 가장 큽니다.', 'Four columns at once is a Tetris: the biggest reward.'],
    ],
  },
  {
    title: ['보스 관문', 'The boss gate'],
    art: <MiniGrid rows={[
      '....  .G.',
      '.. ### G.',
      '.  ###+G.',
      '.. ##  G.',
      '....  .G.',
    ]} />,
    caption: ['오른쪽 끝 관문에 블록이 닿으면 보스전이 시작돼요.', 'Touch the gate on the right with a block to start the boss fight.'],
    points: [
      ['관문을 부순 배치는 그 방의 다른 표식 효과를 건너뛰고 보스전만 치러요.', 'Breaking the gate skips the other markers in that placement.'],
      ['보스전이 길어지면 보스가 광폭화해요. 공격 간격이 절반이 되고 방해줄이 2줄 늘어요.', 'A long boss fight enrages the boss: twice the attack speed and +2 garbage lines.'],
    ],
  },
  {
    title: ['전투와 강화', 'Fighting and upgrades'],
    art: <MiniGrid rows={[
      '#### ####',
      '### ..###',
      '##  ..  #',
      '#+  ..  #',
      '#+++ ####',
    ]} />,
    caption: ['줄을 지우면 적에게 데미지가 들어가요. 지우지 못하고 놓으면 방해줄이 올라와요.', 'Clearing lines damages the foe. Locking without a clear raises garbage.'],
    points: [
      ['계열 강화는 맡은 공격 하나를 올려요. 드릴은 테트리스, 시공은 T-스핀, 수호는 더블, 광전사는 싱글, 연금술은 트리플이에요.', 'Each family boosts one clear: Drill/Tetris, Chrono/T-Spin, Guard/Double, Berserker/Single, Alchemy/Triple.'],
      ['5레벨마다 전직해서 스킬이 열려요. 그 계열 칸을 지워 게이지를 채우고, 그 계열 블록을 놓으면 자동으로 터져요.', 'Every 5 levels unlocks a skill. Clear that family\'s cells to charge it; it fires when you lock that family\'s piece.'],
      ['블록이 천장 가까이 쌓이면 화면이 붉어져요. 새 블록이 나올 자리가 막히면 체력을 크게 잃어요.', 'The screen reddens when the stack is high. If a new piece cannot spawn you lose a lot of HP.'],
      ['공격별 데미지는 던전의 [내 정보]에서 확인할 수 있어요.', 'Check each attack\'s damage in [My info] in the dungeon.'],
    ],
  },
];

/** 던전 규칙을 장을 넘기며 보는 도움말 */
export const HelpModal: React.FC<{ lang: Language; onClose: () => void }> = ({ lang, onClose }) => {
  const pages = pagesFor(lang);
  const [index, setIndex] = useState(0);
  const page = pages[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex(i => Math.min(pages.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex(i => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, pages.length]);

  return (
    <div className={`${styles.overlay} ${styles.overlayTop}`} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={`${styles.modal} ${styles.modalWide}`} role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div className={styles.modalHead}>
          <div className={styles.modalIcon} style={{ color: 'var(--accent)' }}><Pix icon={Notes} size={36} /></div>
          <div style={{ flex: 1 }}>
            <h3 id="help-title" className={styles.modalTitle}>{page.title[lang === 'KR' ? 0 : 1]}</h3>
            <p className={styles.modalMeta}>{tx(lang, `도움말 ${index + 1} / ${pages.length}`, `Help ${index + 1} / ${pages.length}`)}</p>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label={tx(lang, '닫기', 'Close')}>
            <Pix icon={Close} />
          </button>
        </div>

        <div className={styles.helpArt}>{page.art}</div>
        <p className={styles.helpCaption}>{page.caption[lang === 'KR' ? 0 : 1]}</p>
        <ul className={styles.helpPoints}>
          {page.points.map(point => <li key={point[1]}>{point[lang === 'KR' ? 0 : 1]}</li>)}
        </ul>

        <div className={styles.helpFoot}>
          <button className="btn btn-ghost" disabled={index === 0} onClick={() => setIndex(i => i - 1)}>
            <Pix icon={ArrowLeft} /> {tx(lang, '이전', 'Back')}
          </button>
          <div className={styles.helpDots} aria-hidden="true">
            {pages.map((p, i) => (
              <button
                key={p.title[1]}
                className={`${styles.helpDot} ${i === index ? styles.helpDotOn : ''}`}
                onClick={() => setIndex(i)}
                aria-label={p.title[lang === 'KR' ? 0 : 1]}
              />
            ))}
          </div>
          {index < pages.length - 1 ? (
            <button className="btn btn-primary" onClick={() => setIndex(i => i + 1)}>
              {tx(lang, '다음', 'Next')} <Pix icon={ArrowRight} />
            </button>
          ) : (
            <button className="btn btn-primary" onClick={onClose}>{tx(lang, '닫기', 'Close')}</button>
          )}
        </div>
      </div>
    </div>
  );
};
