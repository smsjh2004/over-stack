import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { tx } from '../../core/i18n';
import { TRINKETS, TRINKET_GROUPS } from '../../core/items/trinkets';
import type { Trinket } from '../../core/items/trinkets';
import { setOfTrinket } from '../../core/items/sets';
import { ACTION_META, EVENT_ACTIONS, eventsUsing } from '../../core/dungeon/eventActions';
import type { EventActionId } from '../../core/dungeon/eventActions';
import { findEvent } from '../../core/dungeon/events';
import { EventAct } from '../Dungeon/EventAct';
import type { Rarity } from '../../types/dungeon';
import { Pix } from '../common/GameIcons';
import { TrinketGlyph } from '../common/ItemGlyph';
import styles from './Codex.module.css';

/**
 * 도감 (2026-09-25).
 *
 * 펼친 책 한 권이다. 왼쪽 면에는 고른 물건의 그림과 설명이, 오른쪽 면에는 칸에 늘어놓은 목록이 있다.
 * 아직 얻지 않은 장신구도 전부 보여준다. 무엇이 있는지 알고 노리라는 뜻이다.
 */

/** 등급마다 테두리 색을 달리해서 한눈에 구분한다 */
const RARITY_CLASS: Record<Rarity, string> = {
  COMMON: 'rarityCommon',
  RARE: 'rarityRare',
  EPIC: 'rarityEpic',
  LEGENDARY: 'rarityLegendary',
};

const RARITY_NAME: Record<Rarity, [string, string]> = {
  COMMON: ['일반', 'Common'],
  RARE: ['희귀', 'Rare'],
  EPIC: ['에픽', 'Epic'],
  LEGENDARY: ['전설', 'Legendary'],
};

type CodexTab = 'TRINKET' | 'ACTION';

export const CodexScreen: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const setStatus = useGameStore(s => s.setStatus);
  const [tab, setTab] = useState<CodexTab>('TRINKET');
  const [picked, setPicked] = useState<string>(TRINKETS[0].id);
  const [action, setAction] = useState<EventActionId>(EVENT_ACTIONS[0]);
  // 같은 몸짓을 다시 눌렀을 때도 처음부터 다시 돌게 하는 값
  const [replay, setReplay] = useState(0);

  const showAction = (id: EventActionId) => {
    setAction(id);
    setReplay(n => n + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStatus('MENU');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setStatus]);

  const items: Trinket[] = TRINKETS;
  const groups = TRINKET_GROUPS;
  const current = items.find(i => i.id === picked) ?? items[0];
  const cursed = current.cursed;

  return (
    <div className={styles.screen}>
      <div className={styles.book}>
        {/* 왼쪽 면: 고른 것 하나를 크게 */}
        <div className={styles.page}>
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${tab === 'TRINKET' ? styles.tabOn : ''}`}
              onClick={() => setTab('TRINKET')}
            >
              {tx(lang, '장신구', 'Trinkets')}
            </button>
            <button
              className={`${styles.tab} ${tab === 'ACTION' ? styles.tabOn : ''}`}
              onClick={() => setTab('ACTION')}
            >
              {tx(lang, '상호작용', 'Interactions')}
            </button>
          </div>

          {tab === 'TRINKET' && (
          <article className={styles.detail}>
            <div className={styles.detailHead}>
              <TrinketGlyph id={current.id} size={48} />
              <div>
                <h2 className={styles.detailName}>{current.name[lang]}</h2>
                <div className={styles.detailMeta}>
                  <span className={`${styles.rarityTag} ${styles[RARITY_CLASS[current.rarity]]}`}>
                    {lang === 'KR' ? RARITY_NAME[current.rarity][0] : RARITY_NAME[current.rarity][1]}
                  </span>
                  <span className={`${styles.costTag} num`}>{current.cost}G</span>
                </div>
              </div>
            </div>
            <p className={styles.detailDesc}>{current.desc[lang]}</p>
            <ul className={styles.detailNotes}>
              <li>{tx(lang, '한 번 얻으면 런이 끝날 때까지 남는다.', 'Kept for the rest of the run.')}</li>
              {cursed && <li className={styles.cursedNote}>{tx(lang, '대가가 따르는 저주받은 물건이다.', 'A cursed thing. It takes its due.')}</li>}
              {(() => {
                const set = setOfTrinket(current.id);
                if (!set) return null;
                return (
                  <li>
                    {tx(lang, `${set.name.KR} 세트 (${set.members.length}종): `, `${set.name.EN} set (${set.members.length}): `)}
                    {set.tiers.map(t => tx(lang, `${t.count}개 모으면 ${t.desc.KR}`, `${t.count} owned: ${t.desc.EN}`)).join(' / ')}
                  </li>
                );
              })()}
            </ul>
          </article>
          )}

          {tab === 'ACTION' && (
          <article className={styles.detail}>
            <div className={styles.actView}>
              <EventAct action={action} playKey={replay} />
            </div>
            <h2 className={styles.detailName}>{ACTION_META[action].name[lang]}</h2>
            <p className={styles.detailDesc}>{ACTION_META[action].desc[lang]}</p>
            <ul className={styles.detailNotes}>
              <li>
                {tx(lang, '이 몸짓이 나오는 곳', 'Where you see it')}
                {': '}
                {eventsUsing(action).map(id => findEvent(id).title[lang]).join(', ')}
              </li>
            </ul>
            <button className="btn btn-ghost" onClick={() => showAction(action)}>
              {tx(lang, '다시 보기', 'Play again')}
            </button>
          </article>
          )}

          <p className={styles.notice}>
            {tab === 'TRINKET'
              ? tx(lang,
                '장신구는 상점과 전투 보상, 라인 클리어 뽑기에서 얻어요. 손에 넣는 순간 바로 효과가 걸리고, 지니고 있는 것은 던전 화면 위쪽에 보여요.',
                'Trinkets come from shops, fights and line clear draws. They take effect the moment you get them, and your belt is shown at the top of the dungeon.')
              : tx(lang,
                '이벤트 방에서 선택지를 고르면 그 몸짓이 먼저 펼쳐지고, 그다음에 결과가 나와요. 여기에서 미리 전부 볼 수 있어요.',
                'Pick a choice in an event room and its motion plays before the outcome. You can watch them all here.')}
          </p>
        </div>

        {/* 오른쪽 면: 칸에 늘어놓은 목록 */}
        <div className={`${styles.page} ${styles.pageRight}`}>
          <header className={styles.gridHead}>
            <h1 className={styles.bookTitle}>{tx(lang, '도감', 'Codex')}</h1>
            <span className={styles.bookCount}>
              {tab === 'TRINKET'
                ? tx(lang, `${items.length}종`, `${items.length} entries`)
                : tx(lang, `${EVENT_ACTIONS.length}가지`, `${EVENT_ACTIONS.length} motions`)}
            </span>
          </header>

          {tab === 'ACTION' && (
            <div className={styles.actGrid}>
              {EVENT_ACTIONS.map(id => (
                <button
                  key={id}
                  className={`${styles.actCard} ${id === action ? styles.actCardOn : ''}`}
                  onClick={() => showAction(id)}
                >
                  <EventAct action={id} playKey={id === action ? replay : 0} />
                  <span className={styles.actName}>{ACTION_META[id].name[lang]}</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'TRINKET' && (
          <div className={styles.groups}>
            {groups.map(group => {
              const rows = items.filter(i => i.group === group.id);
              if (rows.length === 0) return null;
              return (
                <section key={group.id} className={styles.group}>
                  <h3 className={styles.groupName}>{group.name[lang]}</h3>
                  <div className={styles.slots}>
                    {rows.map(item => (
                      <button
                        key={item.id}
                        className={`${styles.slot} ${item.id === picked ? styles.slotOn : ''} ${styles[RARITY_CLASS[item.rarity]]}`}
                        onClick={() => setPicked(item.id)}
                        title={item.name[lang]}
                      >
                        <TrinketGlyph id={item.id} />
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
          )}
        </div>
      </div>

      <footer className={styles.foot}>
        <button className="btn btn-ghost" onClick={() => setStatus('MENU')}>
          <Pix icon={ArrowLeft} /> {tx(lang, '메뉴로', 'Back to menu')} <kbd>Esc</kbd>
        </button>
      </footer>
    </div>
  );
};
