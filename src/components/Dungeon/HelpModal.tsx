import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Close, Notes } from 'pixelarticons/react';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import type { Marker } from '../../types/dungeon';
import { MARKER_META } from '../common/roomMeta';
import { MODIFIERS, modifierParams } from '../../core/battle/encounters';
import type { ModifierId } from '../../core/battle/encounters';
import { TRINKET_BY_ID, TRINKET_GROUPS } from '../../core/items/trinkets';
import { MarkerIcon, ModifierGlyph, Pix } from '../common/GameIcons';
import { TrinketGlyph } from '../common/ItemGlyph';
import styles from './Dungeon.module.css';

/**
 * 그림 한 칸의 뜻.
 * '.' 아직 어두운 칸, ' ' 밝혀진 빈칸, '#' 이미 놓인 블록, '+' 이번에 놓은 블록,
 * 'M' 몬스터, 'E' 엘리트, 'S' 상점, 'C' 캠프파이어, 'V' 이벤트, 'G' 보스 관문
 */
const MARKER_CHAR: Record<string, Marker> = {
  M: 'MONSTER', E: 'ELITE', S: 'SHOP', C: 'CAMP', V: 'EVENT',
};

/** 도움말에서 보여 주는 변형 규칙 차례. 엘리트에게 나오는 것부터 적는다. */
const HELP_MODIFIERS: ModifierId[] = ['PREVIEW_LOCK', 'HOLD_LOCK', 'HASTE', 'MIRROR', 'ARMOR', 'STICKY', 'T_ARMOR', 'HEX'];

/** 도움말 그림으로 쓰는 장신구 몇 개 (갈래마다 하나씩) */
const HELP_TRINKETS = ['measuring_tape', 'master_whetstone', 'great_breakwater', 'resonant_stone', 'cursed_skull'];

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
    title: ['던전 라인 클리어 보상', 'Line clear rewards'],
    art: <MiniGrid rows={[
      '..#  ....',
      '. #+ .M..',
      '. #+   ..',
      '. #+  ...',
      '..#+ ....',
    ]} />,
    caption: ['세로 한 줄이 블록으로 모두 차면 그 줄이 지워져요.', 'Filling a whole column clears it.'],
    points: [
      ['지운 줄 수만큼 보상 뽑기를 해요. 1줄이면 1회, 4줄이면 4회예요.', 'You draw once per cleared line: one line, one draw; four lines, four draws.'],
      ['뽑기마다 카드 세 장이 깔려요. 골드, 무료 강화권, 장신구 중 하나를 고르면 돼요.', 'Each draw lays out three cards: gold, free tickets or trinkets. Pick one.'],
      ['한 번에 많이 지울수록 높은 등급 카드가 자주 깔려요. 4줄이면 3등급이 35%로 나와요.', 'More lines at once mean better cards: four lines gives tier 3 a 35% chance.'],
      ['무엇을 고르든 블록 1개가 덤으로 따라와요.', 'Whatever you pick, one block comes with it.'],
      ['지운 열의 적은 체력 30%가 깎인 채로 시작하고, 그 열의 상점은 할인돼요.', 'Foes in that column start at -30% HP and its shop is discounted.'],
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
  {
    title: ['장신구', 'Trinkets'],
    art: (
      <ul className={styles.helpLegend}>
        {HELP_TRINKETS.map(id => (
          <li key={id}>
            <TrinketGlyph id={id} size={24} />
            <span><b>{TRINKET_BY_ID[id].name[lang]}</b> {TRINKET_BY_ID[id].desc[lang]}</span>
          </li>
        ))}
      </ul>
    ),
    caption: ['한 번 얻으면 런이 끝날 때까지 남아서 계속 일해요.', 'Once gained, a trinket works for the rest of the run.'],
    points: [
      [`${TRINKET_GROUPS.map(g => g.name.KR).join(', ')} 다섯 갈래로 나뉘어요. 지금 지닌 것은 던전 화면 위쪽에 줄지어 보여요.`,
        `They come in five kinds: ${TRINKET_GROUPS.map(g => g.name.EN).join(', ')}. Your belt is shown at the top of the dungeon.`],
      ['엘리트와 보스를 이기거나, 상점에서 사거나, 이벤트와 라인 클리어 뽑기에서 얻어요.', 'You get them from elites and bosses, shops, events and line clear draws.'],
      ['얻을 때마다 무엇을 얻었는지 창이 떠요. 효과는 바로 걸려요.', 'A popup names every trinket you gain, and it takes effect at once.'],
      ['저주 장신구는 힘이 센 대신 대가가 따라요. 칸 테두리가 붉어요.', 'Cursed trinkets are strong but take their due. Their slot has a red border.'],
      ['장신구가 올려 준 데미지는 [내 정보]의 공격별 데미지에 함께 들어가요. 전체 목록은 메인 화면 도감에서 봐요.', 'Their damage shows in [My info], and the full list is in the Codex on the main menu.'],
    ],
  },
  {
    title: ['변형 규칙', 'Battle modifiers'],
    art: (
      <ul className={styles.helpLegend}>
        {HELP_MODIFIERS.map(id => (
          <li key={id}>
            <ModifierGlyph id={id} size={24} />
            <span><b>{MODIFIERS[id].name[lang]}</b> {MODIFIERS[id].desc(modifierParams(3))[lang]}</span>
          </li>
        ))}
      </ul>
    ),
    caption: ['엘리트와 보스는 판 자체를 바꾸는 규칙을 달고 나와요.', 'Elites and bosses twist the board itself.'],
    points: [
      ['엘리트는 규칙 하나를 달고 나와요. 보스는 둘 이상이고, 막이 오를수록 수치가 세져요.', 'An elite carries exactly one rule. Bosses carry two or more, and later acts hit harder.'],
      ['T갑옷과 주술사는 보스만 써요. 갑옷은 싱글과 더블만 막고, 스킬 데미지는 막지 못해요.', 'T-Armour and Hexer are boss only. Armour blocks singles and doubles, never skill damage.'],
      ['전투 전 설명 화면에 그 적이 가진 규칙이 적혀 있어요. 들어가기 전에 꼭 읽어 보세요.', 'The briefing before a fight lists the rules. Read it before you go in.'],
      ['전투가 길어지면 20초마다 낙하가 10%씩 빨라져요 (최대 2배). 오래 끌수록 불리해요.', 'The longer a fight runs, the faster pieces fall: +10% every 20s, up to double.'],
    ],
  },
  {
    title: ['저주 미노', 'Cursed pieces'],
    art: <MiniGrid rows={[
      '  ##     ',
      ' ###  ## ',
      '  #   ## ',
      '#### ####',
      '#### ####',
    ]} />,
    caption: ['주술사 규칙이 붙으면 다섯 칸짜리 저주 미노가 섞여 들어와요.', 'The Hexer rule mixes five-cell cursed pieces into your bag.'],
    points: [
      ['NEXT 칸에 보라색 물음표로 나와요. 모양은 내려올 때 정해져요.', 'They show as a purple question mark in NEXT. The shape is decided as it spawns.'],
      ['다른 블록처럼 홀드할 수 있어요. 놓을 자리가 없으면 넣어 두고 다음 블록을 쓰세요.', 'You can hold them like any piece. Stash one when it does not fit.'],
      ['저주 미노 칸은 칸 보너스도, 스킬 게이지도 주지 않아요. 빨리 지워 없애는 편이 좋아요.', 'Cursed cells give no cell bonus and no skill charge. Clear them away early.'],
      ['연금술 스킬로 저주 칸을 쓸 만한 칸으로 바꿀 수 있어요.', 'Alchemy skills turn cursed cells into useful ones.'],
      ['시련에서 저주를 받거나, 일부 시작 특전을 고르면 몇 전투 동안 저주 미노가 섞여요.', 'Failing a trial, or some risky boons, mixes cursed pieces into the next few fights.'],
    ],
  },
  {
    title: ['모드와 무한 막', 'Modes and endless acts'],
    art: <MiniGrid rows={[
      '.G.  ....',
      '.G. #####',
      '.G.+#####',
      '.G. #####',
      '.G.  ....',
    ]} />,
    caption: ['일반 모드는 5막에서 공허의 화신을 쓰러뜨리면 끝나요.', 'A normal run ends when you beat the Void Incarnate in act 5.'],
    points: [
      ['무한 모드는 5막을 지나도 막이 계속 이어져요. 한 막마다 적 체력이 35% 오르고, 공격 주기가 짧아져요.', 'Endless keeps going past act 5: +35% foe HP each act and shorter attack intervals.'],
      ['무한 모드에서는 계열 강화를 전부 Lv20까지, 기본 강화를 Lv30까지 올릴 수 있어요.', 'In endless, every family goes to Lv20 and base upgrades go to Lv30.'],
      ['6막부터 보스가 변형 규칙을 한 개씩 더 달고 나와요.', 'From act 6 each boss carries one extra modifier.'],
      ['일반 모드에서는 가장 먼저 Lv15에 닿은 계열 하나만 Lv20까지 열려요.', 'In a normal run only the first family to reach Lv15 opens up to Lv20.'],
      ['훈련장에서 F4를 누르면 규칙 없는 연습 판이 열려요. 강화를 올려 가며 데미지를 재 볼 수 있어요.', 'Press F4 in the Training room for a rule-free board where you can test upgrades and damage.'],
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
    <div className={`${styles.overlay} ${styles.overlayTop}`}>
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
