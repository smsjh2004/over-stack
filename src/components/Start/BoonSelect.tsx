import React, { useMemo } from 'react';
import { Coins, Heart, Skull, WarningDiamond } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { useRunStore } from '../../store/useRunStore';
import type { Boon } from '../../core/dungeon/boons';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { TrinketGlyph } from '../common/ItemGlyph';
import { ItemTip } from '../common/ItemTip';
import { FAMILY_META } from '../../core/battle/upgrades';
import type { Family } from '../../core/battle/upgrades';
import { tx } from '../../core/i18n';
import { pick } from '../../core/random';
import { Pix, type PixIconType } from '../common/GameIcons';
import { TileShape } from '../Dungeon/TileCardView';
import { makeCard } from '../../core/dungeon/cards';
import styles from './Start.module.css';

const BOON_ICON: Record<Boon['id'], PixIconType> = {
  GOLD: Coins,
  WEAK: Skull,
  RISK: WarningDiamond,
};

/** 문지기가 던지는 말. 들어갈 때마다 하나가 무작위로 나온다. */
const KEEPER_LINES: { KR: string; EN: string }[] = [
  { KR: '또 하나 내려가는군. 무엇을 지니고 가겠느냐.', EN: 'Another one goes down. What will you carry?' },
  { KR: '아래는 어둡다. 빈손으로는 오래 못 버틴다.', EN: 'It is dark below. Empty hands do not last.' },
  { KR: '돌아온 자는 드물다. 그래도 고르겠느냐.', EN: 'Few come back. Will you still choose?' },
  { KR: '값은 치러야 한다. 무엇을 택하겠느냐.', EN: 'Everything has its price. What do you take?' },
];

/** 특전 카드에 보여줄 요약. 얻는 것을 먼저, 치르는 대가를 뒤에 적는다. */
const effects = (boon: Boon, lang: 'KR' | 'EN') => {
  const rows: { good: boolean; text: string }[] = [];
  const add = (good: boolean, KR: string, EN: string) => rows.push({ good, text: tx(lang, KR, EN) });

  if (boon.gold) add(true, `골드 +${boon.gold}`, `+${boon.gold} gold`);
  if (boon.blocks && boon.blocks > 0) add(true, `블록 +${boon.blocks}개`, `+${boon.blocks} blocks`);
  if (boon.tickets) add(true, `무료 강화권 +${boon.tickets}장`, `+${boon.tickets} free ticket(s)`);
  if (boon.trinkets) add(true, `장신구 ${boon.trinkets}개`, `${boon.trinkets} trinket(s)`);
  if (boon.levels) {
    for (const [family, lv] of Object.entries(boon.levels)) {
      const name = FAMILY_META[family as Family].name[lang];
      add(true, `${name} Lv${lv}로 시작`, `${name} starts at Lv${lv}`);
    }
  }
  if (boon.base) {
    const lv = Object.values(boon.base)[0] ?? 0;
    add(true, `기본 강화 전부 Lv${lv}로 시작`, `All base upgrades start at Lv${lv}`);
  }
  if (boon.weakFoes) add(true, `처음 적 ${boon.weakFoes}마리 체력 1`, `First ${boon.weakFoes} foes at 1 HP`);
  if (boon.maxHp && boon.maxHp > 0) add(true, `최대 체력 +${boon.maxHp}`, `+${boon.maxHp} max HP`);

  if (boon.maxHp && boon.maxHp < 0) add(false, `최대 체력 ${boon.maxHp}`, `${boon.maxHp} max HP`);
  if (boon.hpRatio !== undefined) {
    add(false,
      boon.hpRatio <= 0 ? '체력 1로 시작' : `체력 ${Math.round(boon.hpRatio * 100)}%로 시작`,
      boon.hpRatio <= 0 ? 'Start at 1 HP' : `Start at ${Math.round(boon.hpRatio * 100)}% HP`);
  }
  if (boon.blocks && boon.blocks < 0) add(false, `블록 ${boon.blocks}개`, `${boon.blocks} blocks`);
  if (boon.curse) add(false, `저주 전투 ${boon.curse}번`, `${boon.curse} cursed fights`);
  if (boon.shopMarkup) add(false, `상점 값 +${Math.round((boon.shopMarkup - 1) * 100)}%`, `Shops cost +${Math.round((boon.shopMarkup - 1) * 100)}%`);
  if (boon.noCamp) add(false, '캠프파이어 사용 불가', 'Campfires do nothing');
  if (boon.extraGarbage) add(false, `전투마다 방해줄 +${boon.extraGarbage}`, `+${boon.extraGarbage} garbage every fight`);
  if (boon.noShopUntilAct) add(false, `${boon.noShopUntilAct - 1}막까지 상점 없음`, `No shops until act ${boon.noShopUntilAct}`);
  if (boon.topOutMult) add(false, `천장 충돌 피해 ${boon.topOutMult}배`, `Top-out damage x${boon.topOutMult}`);
  if (boon.lockHold) add(false, '홀드 사용 불가', 'Hold is locked');
  if (boon.previewLimit) add(false, `다음 블록 ${boon.previewLimit}개만 표시`, `Only ${boon.previewLimit} next pieces`);
  if (boon.gravityMult) add(false, `낙하 속도 ${boon.gravityMult}배`, `Gravity x${boon.gravityMult}`);
  return rows;
};

/**
 * 던전에 들어가기 전, 문지기가 지니고 갈 것을 하나 고르게 한다.
 * 화면 전체를 던전 입구로 꾸며서 여기서부터 모험이 시작된다는 느낌을 준다.
 */
export const BoonSelect: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const boons = useRunStore(s => s.boons);
  const chooseBoon = useRunStore(s => s.chooseBoon);
  const hand = useRunStore(s => s.hand);
  const line = useMemo(() => pick(KEEPER_LINES), []);

  return (
    <div className={styles.gate}>
      {/* 입구 안쪽에서 새어 나오는 빛과 발치에 깔린 안개 */}
      <div className={styles.gateLight} aria-hidden="true" />
      <div className={styles.gateMist} aria-hidden="true" />
      <div className={styles.gateFloor} aria-hidden="true" />

      <header className={styles.keeperRow}>
        {/* 어둠 속에 선 문지기. 얼굴은 보이지 않고 눈만 빛난다. */}
        <div className={styles.keeper} aria-hidden="true">
          <span className={styles.keeperHood} />
          <span className={styles.keeperEyes}>
            <i /><i />
          </span>
        </div>
        <div className={styles.speech} role="status">
          <span className={styles.speechWho}>{tx(lang, '문지기', 'The Keeper')}</span>
          <p className={styles.speechLine}>{line[lang]}</p>
        </div>
      </header>

      <div className={styles.relics}>
        {boons.map((boon, i) => (
          <button
            key={`${boon.id}-${i}`}
            className={`${styles.relic} ${boon.id === 'RISK' ? styles.relicCursed : ''}`}
            onClick={() => chooseBoon(i)}
          >
            <span className={styles.relicGlow} aria-hidden="true" />
            <div className={styles.relicArt}>
              <Pix icon={BOON_ICON[boon.id]} size={48} color={boon.id === 'RISK' ? '#ff8f80' : 'var(--gold)'} />
              {!!boon.blocks && boon.blocks > 0 && (
                <span className={styles.blockPreview}>
                  <TileShape card={makeCard('T')} cell={12} />
                  <TileShape card={makeCard('L')} cell={12} />
                </span>
              )}
            </div>
            <b className={styles.relicName}>{boon.name[lang]}</b>
            <span className={styles.relicDesc}>{boon.desc[lang]}</span>
            {/* 정해진 장신구는 그림으로 보여주고, 가리키면 무엇을 하는지 알려 준다 */}
            {boon.trinket && TRINKET_BY_ID[boon.trinket] && (
              <span className={styles.relicGear}>
                <ItemTip
                  name={TRINKET_BY_ID[boon.trinket].name[lang]}
                  desc={TRINKET_BY_ID[boon.trinket].desc[lang]}
                  rarity={TRINKET_BY_ID[boon.trinket].rarity}
                  cursed={TRINKET_BY_ID[boon.trinket].cursed}
                  lang={lang}
                  side="up"
                >
                  <span className={styles.relicGearSlot}>
                    <TrinketGlyph id={boon.trinket} size={24} />
                  </span>
                </ItemTip>
                <b>{TRINKET_BY_ID[boon.trinket].name[lang]}</b>
              </span>
            )}
            <ul className={styles.effects}>
              {effects(boon, lang).map((row, n) => (
                <li key={n} className={row.good ? styles.good : styles.bad}>
                  {!row.good && <Pix icon={Heart} size={12} color="var(--danger)" />}
                  {row.text}
                </li>
              ))}
            </ul>
            {boon.id === 'RISK' && (
              <span className={styles.relicCursedTag}>{tx(lang, '대가가 따른다', 'It takes its due')}</span>
            )}
          </button>
        ))}
      </div>

      <footer className={styles.gateHand}>
        <span className={styles.gateHandLabel}>{tx(lang, '지니고 가는 블록', 'Blocks you carry')}</span>
        {hand.map(card => <TileShape key={card.id} card={card} cell={12} />)}
      </footer>
    </div>
  );
};
