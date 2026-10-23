import React from 'react';
import { ArrowBarUp, Castle, Coins, Fire, Heart, Infinity as InfinityIcon, Lock, Shield, Skull, Sword, Zap } from 'pixelarticons/react';
import type { Marker, Rarity, TileCard } from '../../types/dungeon';
import type { Language } from '../../types/game';
import type { ShapeId } from '../../core/dungeon/shapes';
import { tx } from '../../core/i18n';
import { ARCHETYPES, MODIFIERS, modifierParams } from '../../core/battle/encounters';
import type { Archetype, EncounterKind, EnemyIconId, ModifierId } from '../../core/battle/encounters';
import { FAMILIES, FAMILY_META, skillCharge, tierOf } from '../../core/battle/upgrades';
import type { Family } from '../../core/battle/upgrades';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { EnemyGlyph, FamilyGlyph, MarkerIcon, ModifierGlyph, Pix } from '../common/GameIcons';
import type { PixIconType } from '../common/GameIcons';
import { HpBar } from '../common/HpBar';
import { TrinketGlyph } from '../common/ItemGlyph';
import { RARITY_COLOR } from '../common/itemIcons';
import { TileCardView, TileShape } from './TileCardView';
import styles from './Dungeon.module.css';
import battle from '../Battle/Battle.module.css';
import start from '../Start/Start.module.css';

/**
 * 도움말 그림 (2026-10-19).
 *
 * 예전 도움말은 네모 칸만 늘어놓은 그림이라 실제 화면과 이어지지 않았다.
 * 이제 던전 지도, 손패 카드, 적 정보 막대, 보상 상자를 게임에서 쓰는 모양 그대로 그린다.
 * 그림은 보여 주기만 하므로 눌러도 아무 일이 없다.
 */

type L = { KR: string; EN: string };

const MARK: Record<string, Marker> = { M: 'MONSTER', E: 'ELITE', S: 'SHOP', C: 'CAMP', V: 'EVENT' };

/**
 * 던전 지도 조각. 글자 하나가 칸 하나다.
 * '.' 어두운 칸, ' ' 밝혀진 바닥, '#' 이미 놓은 블록, '+' 지금 놓는 블록, 'x' 놓을 수 없는 자리,
 * 대문자 M E S C V 바닥 위 표식(몬스터, 엘리트, 상점, 캠프, 이벤트), 소문자는 지금 놓는 블록이 덮은 표식.
 * 오른쪽 끝에는 관문 벽이 붙고, gateRows 줄은 보스 관문이다.
 */
export const HelpMap: React.FC<{
  rows: string[];
  cell?: number;
  gateRows?: number[];
  /** 관문까지 블록이 닿은 줄 */
  gateHit?: number[];
  /** 라인 클리어로 정화된 열 */
  purified?: number[];
  headers?: boolean;
}> = ({ rows, cell = 30, gateRows = [], gateHit = [], purified = [], headers = false }) => {
  const cols = rows[0].length;
  const grid = { gridTemplateColumns: `repeat(${cols}, var(--cell)) var(--gate)` };
  return (
    <div
      className={`${styles.mapFrame} ${styles.helpMapFrame}`}
      style={{ '--cell': `${cell}px`, '--gate': `${cell}px`, '--cols': cols } as React.CSSProperties}
      aria-hidden="true"
    >
      {headers && (
        <div className={styles.colHeaders} style={grid}>
          {Array.from({ length: cols }, (_, c) => (
            <div key={c} className={`${styles.colHeader} ${purified.includes(c) ? styles.colPurified : ''}`}>{c + 1}</div>
          ))}
          <div />
        </div>
      )}
      <div className={styles.map} style={grid}>
        {rows.map((row, r) => [
          ...row.split('').map((ch, c) => {
            const cls = [styles.cell];
            let bg: string | undefined;
            let content: React.ReactNode = null;
            const upper = ch.toUpperCase();
            const marker = MARK[upper];
            const covering = marker && ch !== upper;
            if (ch === '.') cls.push(styles.fog);
            else if (ch === '#' || ch === '+' || covering) {
              cls.push(styles.tile);
              bg = 'var(--placed)';
              if (ch !== '#') cls.push(styles.previewOk);
              if (covering) content = <MarkerIcon marker={marker} color="#fff" />;
            } else {
              cls.push(styles.floor);
              if (ch === 'x') cls.push(styles.previewBad);
              if (marker) content = <MarkerIcon marker={marker} />;
            }
            if (purified.includes(c)) cls.push(styles.purified);
            return <div key={`${r}-${c}`} className={cls.join(' ')} style={{ backgroundColor: bg }}>{content}</div>;
          }),
          gateRows.includes(r)
            ? <div key={`g${r}`} className={`${styles.gate} ${gateHit.includes(r) ? styles.gateHit : ''}`}><Pix icon={Castle} /></div>
            : <div key={`g${r}`} className={styles.gateWall} />,
        ])}
      </div>
    </div>
  );
};

const card = (shape: ShapeId, rarity: Rarity = 'COMMON'): TileCard => ({ id: `help-${shape}-${rarity}`, shape, rarity });

/** 던전 아래쪽 손패. selected 칸이 고른 블록이다. */
export const HelpHand: React.FC<{
  lang: Language;
  shapes: ShapeId[];
  selected?: number;
  counts?: number[];
  rarities?: Rarity[];
}> = ({ lang, shapes, selected, counts = [], rarities = [] }) => (
  <div className={styles.helpHand} aria-hidden="true">
    {shapes.map((shape, i) => (
      <TileCardView
        key={`${shape}-${i}`}
        card={card(shape, rarities[i])}
        lang={lang}
        selected={i === selected}
        hotkey={String(i + 1)}
        count={counts[i] ?? 1}
      />
    ))}
  </div>
);

const ARCH_ICON: Record<Archetype, PixIconType> = {
  STANDARD: Sword, TANK: Shield, SWIFT: Zap, STRIKER: Sword,
  REGEN: Heart, FRENZY: Fire, IRONCLAD: Shield, BOMBER: ArrowBarUp,
};

const KIND_LABEL: Record<EncounterKind, L> = {
  NORMAL: { KR: '전투', EN: 'BATTLE' },
  ELITE: { KR: '엘리트', EN: 'ELITE' },
  BOSS: { KR: '보스', EN: 'BOSS' },
};

/** 전투 화면 위쪽의 적 정보 막대 */
export const HelpEnemy: React.FC<{
  lang: Language;
  kind: EncounterKind;
  name: L;
  icon: EnemyIconId;
  hp: number;
  max: number;
  lines: string;
  seconds: number;
  gauge: number;
  archetype?: Archetype;
  mods?: ModifierId[];
  act?: number;
  title?: L;
  enrage?: L;
}> = ({ lang, kind, name, icon, hp, max, lines, seconds, gauge, archetype, mods = [], act = 3, title, enrage }) => {
  const params = modifierParams(act);
  const arch = archetype && archetype !== 'STANDARD' ? ARCHETYPES[archetype] : null;
  return (
    <section className={`${battle.enemyBar} ${styles.helpEnemy}`} aria-hidden="true">
      <div className={battle.enemyIcon}><EnemyGlyph id={icon} size={48} /></div>
      <div className={battle.enemyInfo}>
        <div className={battle.enemyTitle}>
          <span className={`${battle.kindTag} ${battle[`kind${kind}`] ?? ''}`}>{(title ?? KIND_LABEL[kind])[lang]}</span>
          <h1 className={battle.enemyName}>{name[lang]}</h1>
        </div>
        <HpBar hp={hp} max={max} color="var(--danger)" height={21} />
        <div className={battle.attackRow}>
          <Pix icon={Sword} size={12} />
          <span className={battle.attackText}>{tx(lang, `${lines}줄 공격`, `${lines}-line attack`)}</span>
          <div className={battle.gaugeTrack}>
            <div className={battle.gaugeFill} style={{ transform: `scaleX(${gauge})` }} />
          </div>
          <span className={`${battle.attackTime} tnum`}>{seconds.toFixed(1)}s</span>
        </div>
        {enrage && (
          <div className={battle.enrageRow}><Pix icon={Fire} size={12} />{enrage[lang]}</div>
        )}
        {(arch || mods.length > 0) && (
          <div className={battle.modifiers}>
            {arch && archetype && (
              <span className={`${battle.modChip} ${battle.archChip}`}>
                <Pix icon={ARCH_ICON[archetype]} size={12} />
                <b>{arch.name[lang]}</b>
                <span>{arch.desc[lang]}</span>
              </span>
            )}
            {mods.map(m => (
              <span key={m} className={battle.modChip}>
                <ModifierGlyph id={m} />
                <b>{MODIFIERS[m].name[lang]}</b>
                <span>{MODIFIERS[m].desc(params)[lang]}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

/**
 * 적 막대 아래에 붙는 칩 목록. 몬스터 유형은 갈색, 변형 규칙은 보라색으로 전투 화면과 똑같이 그린다.
 * note는 칩 옆에 붙는 짧은 말 (몇 막부터 나오는지 등)이다.
 */
export const HelpChips: React.FC<{
  lang: Language;
  archetypes?: Archetype[];
  mods?: ModifierId[];
  act?: number;
  note?: (id: string) => string;
}> = ({ lang, archetypes = [], mods = [], act = 3, note }) => {
  const params = modifierParams(act);
  return (
    <div className={styles.helpChips} aria-hidden="true">
      {archetypes.map(a => (
        <div key={a} className={styles.helpChipRow}>
          <span className={`${battle.modChip} ${battle.archChip}`}>
            <Pix icon={ARCH_ICON[a]} size={12} />
            <b>{ARCHETYPES[a].name[lang]}</b>
            <span>{ARCHETYPES[a].desc[lang]}</span>
          </span>
          {note && <em>{note(a)}</em>}
        </div>
      ))}
      {mods.map(m => (
        <div key={m} className={styles.helpChipRow}>
          <span className={battle.modChip}>
            <ModifierGlyph id={m} />
            <b>{MODIFIERS[m].name[lang]}</b>
            <span>{MODIFIERS[m].desc(params)[lang]}</span>
          </span>
          {note && <em>{note(m)}</em>}
        </div>
      ))}
    </div>
  );
};

/** 라인 클리어 보상 상자 세 개. 가운데 하나를 연 모습이다. */
export const HelpDraw: React.FC<{ lang: Language }> = ({ lang }) => {
  const rarity: Rarity = 'RARE';
  return (
    <div className={`${styles.drawCards} ${styles.helpDraw}`} aria-hidden="true">
      {[0, 1, 2].map(i => (
        <div
          key={i}
          className={`${styles.drawCard} ${i === 1 ? styles.drawOpen : ''}`}
          style={{ '--rare': RARITY_COLOR[rarity] } as React.CSSProperties}
        >
          <span className={styles.drawBack}><span className={styles.drawMark}>?</span></span>
          <span className={styles.drawFace}>
            <span className={`${styles.drawTier} ${styles.drawTier2}`}>{tx(lang, '2등급', 'Tier 2')}</span>
            <span className={styles.drawArt}><Pix icon={Coins} size={48} color="var(--gold)" /></span>
            <b className={styles.drawName}>{tx(lang, '골드 120', '120 gold')}</b>
            <span className={styles.drawBlock}>
              <TileShape card={card('T')} cell={11} />
              <em>{tx(lang, '블록도 같이', 'Block included')}</em>
            </span>
          </span>
        </div>
      ))}
    </div>
  );
};

/** 계열별 첫 전직 스킬. 전투 화면 오른쪽 SKILL 칸과 같은 정보다. */
export const HelpSkills: React.FC<{ lang: Language }> = ({ lang }) => (
  <ul className={styles.helpLegend}>
    {FAMILIES.map(f => (
      <li key={f}>
        <FamilyGlyph id={f} size={24} />
        <span>
          <b>{FAMILY_META[f].name[lang]}</b> {tx(lang, 'Lv5', 'Lv5')} {FAMILY_META[f].skills[0][lang]}: {FAMILY_META[f].skillDesc[0][lang]}
        </span>
      </li>
    ))}
  </ul>
);

/** 예시 강화 상태: [레벨, 지금 게이지] */
const SAMPLE_SKILLS: Record<Family, [number, number]> = {
  DRILL: [7, 2], CHRONO: [5, 3], GUARD: [3, 0], BERSERK: [10, 4], ALCHEMY: [0, 0],
};

/** 전투 화면 오른쪽의 SKILL 칸. 계열마다 레벨, 스킬 이름, 게이지가 보인다. */
export const HelpSkillBox: React.FC<{ lang: Language }> = ({ lang }) => (
  <div className={`${battle.box} ${styles.helpSkillBox}`} aria-hidden="true">
    <div className={battle.boxTitle}>SKILL</div>
    <div className={battle.skillList}>
      {FAMILIES.map(f => {
        const [level, charge] = SAMPLE_SKILLS[f];
        const tier = tierOf(level);
        const need = skillCharge(f, tier);
        const ready = need > 0 && charge >= need;
        const meta = FAMILY_META[f];
        return (
          <div key={f} className={`${battle.skill} ${ready ? battle.skillReady : ''}`}>
            <FamilyGlyph id={f} size={12} color={tier ? undefined : 'var(--text-3)'} />
            <span className={battle.skillName}>{tier > 0 ? meta.skills[tier - 1][lang] : `${meta.name[lang]} Lv${level}`}</span>
            {tier > 0 && (
              <span className={battle.skillCharge}>
                <span style={{ transform: `scaleX(${Math.min(1, charge / need)})` }} />
              </span>
            )}
          </div>
        );
      })}
    </div>
  </div>
);

/** 모드 선택 화면의 카드 세 장과, 난이도 모드의 단계 고르기 칸 */
export const HelpModes: React.FC<{ lang: Language }> = ({ lang }) => {
  const modes: { icon: PixIconType; name: L; desc: L; color: string }[] = [
    { icon: Sword, name: { KR: '일반 모드', EN: 'Normal' }, desc: { KR: '5막을 지나 공허의 화신을 쓰러뜨린다', EN: 'Clear 5 acts and beat the Void Incarnate' }, color: 'var(--accent)' },
    { icon: InfinityIcon, name: { KR: '무한 모드', EN: 'Endless' }, desc: { KR: '5막을 지나도 막이 이어진다', EN: 'Acts keep coming past the fifth' }, color: 'var(--accent)' },
    { icon: Skull, name: { KR: '난이도 모드', EN: 'Ascension' }, desc: { KR: '1~10단계. 단계마다 가혹해진다', EN: 'Steps 1-10, each one harsher' }, color: 'var(--danger)' },
  ];
  return (
    <div className={styles.helpModes} aria-hidden="true">
      <div className={start.cards}>
        {modes.map(m => (
          <div key={m.name.EN} className={start.card}>
            <div className={start.cardArt}><Pix icon={m.icon} size={48} color={m.color} /></div>
            <b className={start.cardName}>{m.name[lang]}</b>
            <span className={start.cardDesc}>{m.desc[lang]}</span>
          </div>
        ))}
      </div>
      <div className={start.ascGrid}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
          <div key={n} className={`${start.ascStep} ${n <= 2 ? start.ascStepDone : ''} ${n === 3 ? start.ascStepOn : ''}`}>
            <b>{n}</b>
            {n > 3 && <Pix icon={Lock} size={12} />}
          </div>
        ))}
      </div>
    </div>
  );
};

/** 던전 화면 위쪽의 장신구 줄 */
export const HelpBelt: React.FC<{ lang: Language; ids: string[] }> = ({ lang, ids }) => (
  <div className={`${styles.beltRow} ${styles.helpBelt}`} aria-hidden="true">
    <span className={styles.beltLabel}>{tx(lang, '장신구', 'Trinkets')}</span>
    {ids.map(id => (
      <span key={id} className={`${styles.beltSlot} ${TRINKET_BY_ID[id]?.cursed ? styles.beltCursed : ''}`}>
        <TrinketGlyph id={id} size={24} />
      </span>
    ))}
  </div>
);

/** 아이콘과 짧은 글이 한 줄씩 붙은 목록 */
export const HelpList: React.FC<{ items: { icon: React.ReactNode; name: string; desc: string; bad?: boolean }[] }> = ({ items }) => (
  <ul className={styles.helpLegend}>
    {items.map(item => (
      <li key={item.name} className={item.bad ? styles.helpBad : undefined}>
        {item.icon}
        <span><b>{item.name}</b> {item.desc}</span>
      </li>
    ))}
  </ul>
);

/**
 * 합쳐지는 방 조합표. 덮은 표식 아이콘을 "+"로 잇고, 화살표 뒤에 열리는 방 이름을 적는다.
 * 묶음마다 색을 달리한다: 전투(붉게), 전투 뒤 시설(금색), 적 없는 방(초록).
 */
export const HelpCombos: React.FC<{
  groups: {
    title: string;
    tone: 'fight' | 'after' | 'calm';
    items: { markers: { marker: Marker; times?: string }[]; name: string; desc: string }[];
  }[];
}> = ({ groups }) => (
  <div className={styles.helpCombos} aria-hidden="true">
    {groups.map(group => (
      <section key={group.title} className={`${styles.helpComboGroup} ${styles[`helpCombo_${group.tone}`]}`}>
        <h4>{group.title}</h4>
        <ul>
          {group.items.map(item => (
            <li key={item.name}>
              <span className={styles.helpComboMarks}>
                {item.markers.map((m, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <i>+</i>}
                    <span className={styles.helpComboMark}>
                      <MarkerIcon marker={m.marker} size={20} />
                      {m.times && <em>{m.times}</em>}
                    </span>
                  </React.Fragment>
                ))}
              </span>
              <span className={styles.helpComboArrow}>→</span>
              <span className={styles.helpComboText}>
                <b>{item.name}</b>
                <span>{item.desc}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
);

/** 고립 경고: 블록이 맞는 자리가 없을 때 던전에 뜨는 막 */
export const HelpStranded: React.FC<{ lang: Language }> = ({ lang }) => (
  <div className={styles.helpStrand} aria-hidden="true">
    <Pix icon={Lock} size={24} />
    <b>{tx(lang, '고립되었다', 'Stranded')}</b>
    <span>{tx(lang, '더 이상 탐험을 진행할 수 없다.', 'You cannot go any further.')}</span>
  </div>
);

/** 그림 여러 개를 위아래로 쌓는다 */
export const HelpStack: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className={styles.helpStack}>{children}</div>
);

/** 그림 여러 개를 옆으로 늘어놓는다 (좁으면 아래로) */
export const HelpRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className={styles.helpRow}>{children}</div>
);

/** 그림 위에 붙이는 작은 이름표 */
export const HelpTag: React.FC<{ children: React.ReactNode; tone?: 'good' | 'bad' }> = ({ children, tone }) => (
  <span className={`${styles.helpTag} ${tone === 'bad' ? styles.helpTagBad : tone === 'good' ? styles.helpTagGood : ''}`}>{children}</span>
);
