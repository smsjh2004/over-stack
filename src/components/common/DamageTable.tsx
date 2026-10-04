import React from 'react';
import { DAMAGE, DAMAGE_PER_GARBAGE_LINE, familyDamage, lineBase, perfectBonus } from '../../core/battle/damage';
import { BASE_EFFECT, CLEAR_KIND_NAME, FAMILY_FOR_KIND, FAMILY_META } from '../../core/battle/upgrades';
import type { BaseLevels, ClearKind, Levels } from '../../core/battle/upgrades';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import styles from './DamageTable.module.css';

type Row = {
  kind: ClearKind;
  /** 표에 쓰는 줄 수 (T-스핀은 1~3) */
  lines: number;
  tspin: boolean;
  label: string;
};

const rowsFor = (lang: Language): Row[] => [
  { kind: 'SINGLE', lines: 1, tspin: false, label: tx(lang, '싱글', 'Single') },
  { kind: 'DOUBLE', lines: 2, tspin: false, label: tx(lang, '더블', 'Double') },
  { kind: 'TRIPLE', lines: 3, tspin: false, label: tx(lang, '트리플', 'Triple') },
  { kind: 'TETRIS', lines: 4, tspin: false, label: tx(lang, '테트리스', 'Tetris') },
  { kind: 'TSPIN', lines: 1, tspin: true, label: tx(lang, 'T-스핀 싱글', 'T-Spin single') },
  { kind: 'TSPIN', lines: 2, tspin: true, label: tx(lang, 'T-스핀 더블', 'T-Spin double') },
  { kind: 'TSPIN', lines: 3, tspin: true, label: tx(lang, 'T-스핀 트리플', 'T-Spin triple') },
];

type Props = {
  levels: Levels;
  baseLevels: BaseLevels;
  lang: Language;
  /** 콤보를 곱한 값도 같이 보여준다 */
  combo?: number;
  /** 장신구가 공격 종류마다 더해 주는 데미지 */
  flat?: Record<ClearKind, number>;
  /** 장신구가 더해 주는 콤보 1당 비율 */
  comboBonus?: number;
  /** 장신구가 더해 주는 퍼펙트 클리어 보너스 */
  perfect?: number;
  /** 좁은 자리에서는 계산 과정을 빼고 합계만 보여준다 */
  compact?: boolean;
};

/** 지금 강화 기준으로 공격별 데미지를 보여주는 표 */
export const DamageTable: React.FC<Props> = React.memo(({ levels, baseLevels, lang, combo = 0, flat, comboBonus = 0, perfect = 0, compact }) => {
  const comboRate = DAMAGE.COMBO_RATE + baseLevels.COMBO * BASE_EFFECT.COMBO_PER_LEVEL + comboBonus;
  const comboMult = 1 + Math.max(0, combo) * comboRate;

  return (
    <div className={`${styles.wrap} ${compact ? styles.compact : ''}`}>
      <ul className={styles.rows}>
        {rowsFor(lang).map(row => {
          const base = lineBase(row.lines, row.tspin, 0, baseLevels);
          const bonus = familyDamage(levels, row.kind);
          // 장신구가 이 공격에 더해 주는 몫
          const gear = flat?.[row.kind] ?? 0;
          const family = FAMILY_META[FAMILY_FOR_KIND[row.kind]].name[lang];
          const total = Math.round((base + bonus + gear) * comboMult);
          return (
            <li key={row.label} className={styles.row}>
              <span className={styles.name}>{row.label}</span>
              {!compact && (
                <span className={styles.parts}>
                  {base}
                  {bonus > 0 && <em className={styles.bonus}>+{bonus} {family}</em>}
                  {gear > 0 && <em className={styles.gear}>+{gear} {tx(lang, '장신구', 'trinket')}</em>}
                </span>
              )}
              <b className={`${styles.total} num`}>{total}</b>
            </li>
          );
        })}
      </ul>

      <ul className={styles.notes}>
        <li>
          {tx(lang, '콤보 배수', 'Combo rate')}
          <b className="num">+{Math.round(comboRate * 100)}%{tx(lang, ' / 콤보', ' per combo')}</b>
        </li>
        {combo > 0 && (
          <li>
            {tx(lang, `지금 콤보 ${combo}`, `Current combo ${combo}`)}
            <b className="num">x{comboMult.toFixed(2)}</b>
          </li>
        )}
        <li hidden={compact}>
          {tx(lang, '퍼펙트 클리어 보너스', 'Perfect clear bonus')}
          <b className="num">+{perfectBonus(perfect)}</b>
        </li>
        <li hidden={compact}>
          {tx(lang, '방해줄 1줄 상쇄', 'Cancel 1 garbage row')}
          <b className="num">{DAMAGE_PER_GARBAGE_LINE}</b>
        </li>
        <li className={styles.hint} hidden={compact}>
          {tx(lang,
            `${CLEAR_KIND_NAME.SINGLE.KR}은 3콤보부터 최소 ${DAMAGE.SINGLE_COMBO_DAMAGE}이 보장돼요.`,
            `${CLEAR_KIND_NAME.SINGLE.EN} deals at least ${DAMAGE.SINGLE_COMBO_DAMAGE} from 3 combo.`)}
        </li>
      </ul>
    </div>
  );
});
