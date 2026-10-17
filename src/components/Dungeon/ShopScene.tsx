import React, { useMemo, useState } from 'react';
import { ArrowLeft, Coins, Lock } from 'pixelarticons/react';
import type { FacilityModal, ShopItemId } from '../../types/dungeon';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import { pick } from '../../core/random';
import { playSound } from '../../core/audio';
import { sellPrice, shopFullPrice, shopPrice, useRunStore } from '../../store/useRunStore';
import { TRINKET_BY_ID } from '../../core/items/trinkets';
import { canPlaceAnywhere } from '../../core/dungeon/rules';
import { Pix } from '../common/GameIcons';
import { TrinketGlyph } from '../common/ItemGlyph';
import { TileShape } from './TileCardView';
import styles from './Dungeon.module.css';

/**
 * 떠돌이 상점 (2026-09-24 개편).
 *
 * 등불 하나에 기대어 선 상인이 궤짝을 풀어 놓은 자리다.
 * 선반은 블록, 장신구, 포션 세 줄로 나뉘고, 옆에는 손에 든 블록을 되파는 매입대가 있다.
 * 장신구와 포션 일부는 아직 만들지 않아서 잠긴 칸으로 둔다.
 */

/**
 * 매대 한 칸.
 * 블록 칸은 이름과 설명이 고정이고, 장신구 칸은 그 상점이 뽑은 물건에서 가져온다.
 */
type Stall = {
  id: ShopItemId;
  name?: [string, string];
  desc?: [string, string];
};

const SHELVES: { title: [string, string]; note: [string, string]; stalls: Stall[] }[] = [
  {
    title: ['블록 궤짝', 'Block Crate'],
    note: ['던전을 개척할 조각들', 'Pieces to carve the dungeon'],
    stalls: [
      { id: 'BLOCK_MINO', name: ['미노 블록', 'Tetromino'], desc: ['네 칸짜리 기본 블록', 'A four-cell staple'] },
      { id: 'BLOCK_SMALL', name: ['작은 블록', 'Small block'], desc: ['1~3칸. 빈틈을 메운다', '1-3 cells. Fills the gaps'] },
      { id: 'BLOCK_BIG', name: ['대형 블록', 'Large block'], desc: ['다섯 칸. 한 번에 넓게', 'Five cells. Covers ground'] },
    ],
  },
  {
    title: ['장신구 진열대', 'Trinket Case'],
    note: ['런이 끝날 때까지 효과가 남는다', 'Lasts the whole run'],
    stalls: [{ id: 'TRINKET_A' }, { id: 'TRINKET_B' }],
  },
];

/** 산 직후 번쩍임이 남아 있는 시간 */
const BOUGHT_FX_MS = 900;

/** 상인이 건네는 말. 들어올 때마다 하나가 무작위로 나온다. */
const MERCHANT_LINES: [string, string][] = [
  ['살 게 있으면 보고 가. 흥정은 없어.', 'Look if you must. No haggling.'],
  ['깊은 데까지 이걸 지고 왔다. 값은 그만큼 한다.', 'I hauled these down here. They cost accordingly.'],
  ['짐이 무거우면 팔고 가. 값은 쳐준다.', 'Too heavy? Sell it to me. I pay fair.'],
  ['아래에서 뭘 만날지는 나도 몰라. 준비는 네 몫이다.', 'I do not know what waits below. That is your problem.'],
];

/** 가격표. 할인 중이면 원래 값에 줄을 긋고 깎인 값을 크게 보여준다. */
const PriceTag: React.FC<{
  id: ShopItemId; discount: boolean; bought: boolean; lang: Language;
  trinketIds: string[]; trinkets: string[]; markup: number;
}> = ({ id, discount, bought, lang, trinketIds, trinkets, markup }) => {
  if (bought) return <div className={styles.priceTag}>{tx(lang, '구매함', 'Bought')}</div>;
  const full = shopFullPrice(id, trinketIds);
  const price = shopPrice(id, discount, trinketIds, trinkets, markup);
  // 정가보다 쌀 때만 할인표를 붙인다. 파산한 상인을 골랐으면 할인 중에도 더 비쌀 수 있다.
  if (price >= full) return <div className={`${styles.priceTag} num`}>{price}G</div>;
  return (
    <div className={`${styles.priceTag} ${styles.priceTagSale} num`}>
      <s>{full}G</s>
      <b>{price}G!!</b>
    </div>
  );
};

export const ShopScene: React.FC<{ modal: Extract<FacilityModal, { type: 'SHOP' }>; lang: Language }> = ({ modal, lang }) => {
  const gold = useRunStore(s => s.gold);
  const hand = useRunStore(s => s.hand);
  const buyShopItem = useRunStore(s => s.buyShopItem);
  // 방금 산 칸. 잠깐 번쩍이고 값이 화면 위로 떠오른다.
  const [justBought, setJustBought] = useState<{ id: ShopItemId; price: number } | null>(null);
  const buy = (id: ShopItemId, price: number) => {
    const before = useRunStore.getState().gold;
    playSound('coin');
    buyShopItem(modal.id, id);
    // 실제로 샀을 때만 표시한다 (골드가 모자라면 스토어가 그냥 돌아온다)
    if (useRunStore.getState().gold === before) return;
    setJustBought({ id, price });
    window.setTimeout(() => setJustBought(cur => (cur?.id === id ? null : cur)), BOUGHT_FX_MS);
  };
  const sellBlock = useRunStore(s => s.sellBlock);
  const map = useRunStore(s => s.map);
  const gateRows = useRunStore(s => s.gateRows);
  const leaveFacility = useRunStore(s => s.leaveFacility);
  const trinkets = useRunStore(s => s.trinkets);
  const markup = useRunStore(s => s.shopMarkup);
  const line = useMemo(() => pick(MERCHANT_LINES), []);

  /**
   * 이 블록을 팔면 길이 막히는가.
   * 남은 블록이 없거나, 남은 블록을 지도 어디에도 놓을 수 없으면 그대로 고립이다.
   * 팔지 못하게 막지는 않는다. 대신 미리 알려 준다.
   */
  const strandsIfSold = (cardId: string) => {
    const rest = hand.filter(c => c.id !== cardId);
    return rest.length === 0 || !rest.some(c => canPlaceAnywhere(map, gateRows, c));
  };

  /** 그 칸에 놓인 블록 (블록 줄에서만 쓴다) */
  const cardOf = (id: ShopItemId) =>
    id === 'BLOCK_MINO' ? modal.minoCard : id === 'BLOCK_SMALL' ? modal.card : id === 'BLOCK_BIG' ? modal.bigCard : null;

  /** 장신구 칸에 놓인 실제 물건 */
  const wareOf = (id: ShopItemId) => {
    if (id === 'TRINKET_A') return TRINKET_BY_ID[modal.trinketIds[0]] ?? null;
    if (id === 'TRINKET_B') return TRINKET_BY_ID[modal.trinketIds[1]] ?? null;
    return null;
  };

  return (
    <div className={styles.shop}>
      {/* 등불 빛과 떠다니는 먼지 */}
      <div className={styles.shopLamp} aria-hidden="true" />
      <div className={styles.shopDust} aria-hidden="true" />

      <header className={styles.shopHead}>
        {/* 등불 뒤에 선 상인. 짐을 잔뜩 진 실루엣이다. */}
        <div className={styles.merchant} aria-hidden="true">
          <span className={styles.merchantPack} />
          <span className={styles.merchantShade} />
          <span className={styles.merchantEyes}><i /><i /></span>
        </div>
        <div className={styles.shopSpeech}>
          <span className={styles.shopWho}>{tx(lang, '떠돌이 상인', 'Wandering Merchant')}</span>
          <p className={styles.shopLine}>{lang === 'KR' ? line[0] : line[1]}</p>
        </div>
        <div className={styles.shopPurse}>
          <span className={styles.shopPurseGold}>
            <Pix icon={Coins} size={24} color="var(--gold)" /><span className="num">{gold}</span>
          </span>
          {modal.discount && <span className={styles.shopSale}>{tx(lang, '라인 클리어 할인 30%', 'Line clear sale 30%')}</span>}
        </div>
      </header>

      {SHELVES.map(shelf => (
        <section key={shelf.title[0]} className={styles.shelfRow}>
          <div className={styles.shelfLabel}>
            <b>{lang === 'KR' ? shelf.title[0] : shelf.title[1]}</b>
            <span>{lang === 'KR' ? shelf.note[0] : shelf.note[1]}</span>
          </div>
          <div className={styles.shelfItems}>
            {shelf.stalls.map(stall => {
              const price = shopPrice(stall.id, modal.discount, modal.trinketIds, trinkets, markup);
              const bought = modal.bought.includes(stall.id);
              const card = cardOf(stall.id);
              const ware = wareOf(stall.id);
              const empty = !stall.name && !ware;
              const name = stall.name ? (lang === 'KR' ? stall.name[0] : stall.name[1]) : ware?.name[lang] ?? tx(lang, '빈 받침대', 'Empty stand');
              const desc = stall.desc ? (lang === 'KR' ? stall.desc[0] : stall.desc[1]) : ware?.desc[lang] ?? tx(lang, '오늘은 내놓은 게 없다', 'Nothing on offer today');
              return (
                <button
                  key={stall.id}
                  className={`${styles.stall} ${empty ? styles.stallLocked : ''} ${bought ? styles.stallBought : ''} ${justBought?.id === stall.id ? styles.stallFlash : ''}`}
                  disabled={empty || bought || gold < price}
                  onClick={() => buy(stall.id, price)}
                >
                  {bought && (
                    <span className={styles.stallStamp} aria-hidden="true">{tx(lang, '구매 완료', 'SOLD')}</span>
                  )}
                  {justBought?.id === stall.id && (
                    <span className={`${styles.stallSpend} num`} aria-hidden="true">-{justBought.price}G</span>
                  )}
                  <div className={styles.stallArt}>
                    {card && <TileShape card={card} cell={stall.id === 'BLOCK_BIG' ? 15 : 20} />}
                    {ware && (stall.id.startsWith('TRINKET')
                      ? <TrinketGlyph id={ware.id} size={36} />
                      : null)}
                    {empty && <Pix icon={Lock} size={36} color="var(--text-3)" />}
                  </div>
                  <b className={styles.stallName}>{name}</b>
                  <span className={styles.stallDesc}>{desc}</span>
                  {empty
                    ? <div className={styles.priceTag}>{tx(lang, '없음', 'None')}</div>
                    : <PriceTag id={stall.id} discount={modal.discount} bought={bought} lang={lang} trinketIds={modal.trinketIds} trinkets={trinkets} markup={markup} />}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {/* 매입대: 손에 든 블록을 팔아 골드를 메운다 */}
      <section className={styles.counter}>
        <div className={styles.shelfLabel}>
          <b>{tx(lang, '매입대', 'Buyback Counter')}</b>
          <span>{tx(lang, '손에 든 블록을 판다. 길이 막히는 블록은 빨갛게 표시된다.', 'Sell blocks from your hand. Ones that strand you are marked red.')}</span>
        </div>
        <div className={styles.counterItems}>
          {hand.map(card => {
            const strands = strandsIfSold(card.id);
            return (
              <button
                key={card.id}
                className={`${styles.sellSlot} ${strands ? styles.sellSlotWarn : ''}`}
                onClick={() => sellBlock(modal.id, card.id)}
                title={strands
                  ? tx(lang, '이건 팔면 길이 막혀요', 'Sell this and you are stranded')
                  : tx(lang, '판다', 'Sell')}
              >
                <TileShape card={card} cell={12} />
                <span className={`${styles.sellPrice} num`}>+{sellPrice(card.rarity, trinkets)}G</span>
              </button>
            );
          })}
          {hand.length === 0 && <span className={styles.counterEmpty}>{tx(lang, '팔 블록이 없다', 'Nothing to sell')}</span>}
        </div>
      </section>

      <footer className={styles.sceneFoot}>
        <button className="btn btn-primary btn-lg" onClick={() => leaveFacility(modal.id)}>
          <Pix icon={ArrowLeft} /> {modal.endsTurn ? tx(lang, '나가기 (턴 종료)', 'Leave (ends turn)') : tx(lang, '던전으로 돌아가기', 'Back to the dungeon')}
        </button>
      </footer>
    </div>
  );
};
