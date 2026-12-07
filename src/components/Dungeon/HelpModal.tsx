import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Backpack, Close, Coins, Gift, Infinity as InfinityIcon, Notes, Shield, Skull, Sword, Zap } from 'pixelarticons/react';
import type { Language } from '../../types/game';
import { tx } from '../../core/i18n';
import type { Marker } from '../../types/dungeon';
import { MARKER_META } from '../common/roomMeta';
import { ARCHETYPES } from '../../core/battle/encounters';
import type { Archetype, ModifierId } from '../../core/battle/encounters';
import { MAX_ASCENSION, describeAscension } from '../../core/battle/ascension';
import { TRINKETS, TRINKET_GROUPS } from '../../core/items/trinkets';
import { MarkerIcon, Pix } from '../common/GameIcons';
import {
  HelpCombos,
  HelpBelt, HelpChips, HelpDraw, HelpEnemy, HelpModes, HelpHand, HelpList, HelpMap, HelpRow, HelpSkillBox, HelpSkills, HelpStack, HelpStranded, HelpTag,
} from './HelpArt';
import styles from './Dungeon.module.css';

/** 도움말에서 보여 주는 변형 규칙 차례. 일찍 나오는 것부터 적는다. */
const HELP_MODIFIERS: ModifierId[] = ['PREVIEW_LOCK', 'HOLD_LOCK', 'HASTE', 'MIRROR', 'ARMOR', 'STICKY', 'T_ARMOR', 'HEX'];

/** 변형 규칙이 처음 나오는 막 (encounters.ts의 MODIFIER_FROM_ACT와 같다) */
const MODIFIER_FROM: Record<ModifierId, number> = {
  PREVIEW_LOCK: 1, HOLD_LOCK: 1, HASTE: 1, MIRROR: 1, ARMOR: 1, STICKY: 3, T_ARMOR: 4, HEX: 4,
};

const ARCHETYPE_ORDER: Archetype[] = ['TANK', 'SWIFT', 'STRIKER', 'REGEN', 'FRENZY', 'IRONCLAD', 'BOMBER'];

/** 장신구 줄 그림: 갈래마다 하나씩, 끝에 저주 장신구 하나 */
const HELP_TRINKETS = [
  ...TRINKET_GROUPS.map(g => TRINKETS.find(t => t.group === g.id && !t.cursed)?.id),
  TRINKETS.find(t => t.cursed)?.id,
].filter((id): id is string => !!id);

type Page = {
  title: [string, string];
  art: React.ReactNode;
  caption: [string, string];
  points: [string, string][];
};

const MARKER_ORDER: Marker[] = ['MONSTER', 'ELITE', 'SHOP', 'CAMP', 'EVENT'];

const pagesFor = (lang: Language): Page[] => {
  const L = (kr: string, en: string) => (lang === 'KR' ? kr : en);
  const asc10 = describeAscension(MAX_ASCENSION);
  return [
    // 1. 블록 놓기와 밝혀지는 칸
    {
      title: ['블록을 놓아 길을 낸다', 'Lay blocks to carve a path'],
      art: (
        <HelpStack>
          <HelpRow>
            <HelpTag>{L('놓기 전', 'Before')}</HelpTag>
            {/* 처음 판: 왼쪽 두 열만 밝혀져 있다 */}
            <HelpMap cell={24} headers gateRows={[2, 3]} rows={[
              '  ..........',
              '  ..........',
              '  ..........',
              '  ..........',
              '  ..........',
              '  ..........',
            ]} />
            <HelpTag tone="good">{L('놓은 뒤', 'After')}</HelpTag>
            {/* 왼쪽 아래에 O 블록을 놓자 주변이 밝혀지며 몬스터와 이벤트 표식이 드러난 모습 */}
            <HelpMap cell={24} headers gateRows={[2, 3]} rows={[
              '  ..........',
              '  ..........',
              'M  V........',
              '    ........',
              '##  ........',
              '## M........',
            ]} />
          </HelpRow>
          <HelpHand lang={lang} shapes={['O', 'T', 'Z', 'L']} selected={0} />
        </HelpStack>
      ),
      caption: [
        '화면 아래 손패에서 블록을 고르고, 밝혀진 바닥에 놓아요. 놓은 자리 주변이 밝혀져요.',
        'Pick a block from your hand at the bottom and drop it on a lit floor tile. The area around it lights up.',
      ],
      points: [
        ['처음에는 왼쪽 두 열만 밝혀져 있어요. 블록을 놓을 때마다 어둠이 걷히며 오른쪽 끝 보스 관문으로 길이 이어져요.', 'Only the two leftmost columns start lit. Each block pushes the dark back toward the boss gate on the right.'],
        ['숫자 키(1~9)나 클릭으로 블록을 고르고, R 키나 마우스 오른쪽 버튼으로 돌려요. 놓을 수 있는 자리는 흰 테두리로, 놓을 수 없는 자리는 붉게 보여요.', 'Choose a block with the number keys (1-9) or a click, and rotate it with R or a right click. Valid spots get a white outline; invalid ones turn red.'],
        ['블록은 밝혀진 빈칸에만 놓을 수 있어요. 어두운 칸이나 이미 블록을 놓은 칸에는 블록을 놓을 수 없어요.', 'Blocks only go on lit, empty cells. You cannot place a block on a dark cell or on a cell that already holds a block.'],
        ['블록 하나를 놓는 것이 한 턴이에요. 놓은 블록은 손에서 사라져요.', 'Placing one block is one turn, and the block leaves your hand for good.'],
      ],
    },

    // 2. 표식
    {
      title: ['표식을 덮으면 일이 벌어진다', 'Cover a marker to trigger it'],
      art: (
        <HelpRow>
          {/* 처음 판에서 T 블록으로 몬스터 표식을 덮는 순간 */}
          <HelpMap cell={24} headers gateRows={[3, 4]} rows={[
            '  ..........',
            '+ ..........',
            '+m..........',
            '+ ..........',
            '  ..........',
            '  ..........',
          ]} />
          <HelpList items={MARKER_ORDER.map(m => ({
            icon: <MarkerIcon marker={m} />,
            name: MARKER_META[m].name[lang],
            desc: MARKER_META[m].desc[lang],
          }))} />
        </HelpRow>
      ),
      caption: [
        '바닥에 놓인 표식을 블록으로 덮으면 전투가 시작돼요. 덮지 않은 표식은 아무 일도 하지 않아요.',
        'Cover a marker on the floor with a block and the fight begins. Markers you leave uncovered do nothing.',
      ],
      points: [
        ['몬스터: 블록 결투가 시작돼요. 이기면 골드를 받고, 높은 확률로 블록도 얻어요.', 'Monster: a block duel begins. Win for gold and, most of the time, a new block.'],
        ['엘리트: 변형 규칙이 붙은 강한 적이에요. 대신 블록, 무료 강화권, 장신구, 대형 블록을 한꺼번에 줘요.', 'Elite: a tougher foe with a battle rule attached. Pays out a block, a free ticket, a trinket and a large block.'],
        ['상점: 블록과 장신구를 사고, 남는 블록을 팔 수 있어요. 캠프파이어: 체력을 30 회복하고, 무료 강화를 한 번 할 수 있어요.', 'Shop: buy blocks and trinkets, or sell blocks you do not need. Campfire: heal 30 HP and take one free upgrade.'],
        ['이벤트: 선택지를 고르는 짧은 이야기예요. 무엇이든 대가가 따르고, 막이 깊어질수록 걸린 것도 커져요. 결과가 가려진 선택도 있고, 잘못 고르면 적이 튀어나와 전투가 벌어지기도 해요.', 'Event: a short story with choices. Everything has a price, and the stakes grow with each act. Some outcomes are hidden, and a bad pick can spring a fight on you.'],
        ['상점과 캠프파이어는 덮을 때 한 번만 이용할 수 있어요. 나중에 다시 들를 수는 없어요.', 'Shops and campfires can be used once, when you cover them. You cannot come back later.'],
      ],
    },

    // 3. 합쳐지는 방
    {
      title: ['한 번에 덮으면 방이 합쳐진다', 'Cover several at once to merge rooms'],
      art: (
        <HelpStack>
          <HelpMap cell={30} rows={[
            '   ......',
            ' mmm     ',
            ' +    S  ',
            '     C  M',
            '   ......',
          ]} />
          <HelpEnemy
            lang={lang}
            kind="NORMAL"
            title={{ KR: '몬스터 무리 x3', EN: 'Monster Pack x3' }}
            name={{ KR: '오크 전사', EN: 'Orc Warrior' }}
            icon="orc"
            hp={150}
            max={150}
            lines="4~6"
            seconds={8.2}
            gauge={0.35}
            archetype="STRIKER"
            act={2}
          />
        </HelpStack>
      ),
      caption: [
        '블록 하나로 표식 여러 개를 함께 덮으면 하나의 방으로 합쳐져요. 위험이 커지는 만큼 보상도 커져요.',
        'Cover several markers with a single block and they merge into one room. More danger, more loot.',
      ],
      points: [
        ['몬스터 셋을 함께 덮으면 "몬스터 무리 x3" 한 판으로 싸워요. 적이 한 마리 늘 때마다 체력과 공격력이 올라가요.', 'Three monsters become one "Monster Pack x3" fight. Each extra foe raises their HP and attack.'],
        ['대신 클리어 보상이 막대하게 증가해요.', 'In return, the clear reward grows enormously.'],
      ],
    },

    // 4. 합쳐지는 방 모음
    {
      title: ['합쳐지는 방 모음', 'Every merged room'],
      art: (
        <HelpCombos groups={[
          {
            title: L('적끼리 합쳐지면: 한 판으로 싸운다', 'Foes together: one bigger fight'),
            tone: 'fight',
            items: [
              { markers: [{ marker: 'MONSTER', times: '×2~3' }], name: L('몬스터 무리', 'Monster Pack'), desc: L('마리 수만큼 체력·공격이 오르고, 골드와 블록도 마리 수만큼', 'Stronger per foe, with gold and blocks per foe too') },
              { markers: [{ marker: 'ELITE' }, { marker: 'MONSTER' }], name: L('엘리트와 부하들', 'Elite and Minions'), desc: L('엘리트 전투에 부하가 붙어 더 세진다', 'An elite fight with minions in tow') },
              { markers: [{ marker: 'ELITE', times: '×2' }], name: L('엘리트 연합', 'Elite Alliance'), desc: L('엘리트 둘이 한꺼번에. 가장 위험하고 보상도 가장 크다', 'Two elites at once. The riskiest, richest fight') },
            ],
          },
          {
            title: L('적 + 시설·이벤트: 이기면 이어서 열린다', 'Foes + a facility: win, then it opens'),
            tone: 'after',
            items: [
              { markers: [{ marker: 'MONSTER' }, { marker: 'SHOP' }], name: L('상인 구출', 'Merchant Rescue'), desc: L('이기면 상점이 30% 할인', 'Win and the shop is 30% off') },
              { markers: [{ marker: 'MONSTER' }, { marker: 'CAMP' }], name: L('야습', 'Night Raid'), desc: L('이기면 캠프파이어 회복 2배', 'Win and the campfire heals double') },
              { markers: [{ marker: 'MONSTER' }, { marker: 'EVENT' }], name: L('시련의 방', 'Trial Room'), desc: L('70초 과제를 풀면 랜덤 보상, 못 풀면 대가', 'Beat a 70s task for random loot, or pay a price') },
            ],
          },
          {
            title: L('적 없이 합쳐지면: 차례로 열린다', 'No foes: they open one after another'),
            tone: 'calm',
            items: [
              { markers: [{ marker: 'SHOP' }, { marker: 'CAMP' }], name: L('여관', 'Inn'), desc: L('상점을 들른 뒤 캠프파이어 회복 2배', 'Shop first, then a campfire that heals double') },
              { markers: [{ marker: 'CAMP' }, { marker: 'EVENT' }], name: L('떠돌이 야영지', 'Wanderer Camp'), desc: L('상점이나 캠프를 들른 뒤 이벤트', 'A shop or camp, then an event') },
              { markers: [{ marker: 'EVENT', times: '×2' }], name: L('기묘한 교차로', 'Strange Crossroads'), desc: L('이벤트 하나와, 더 덮은 이벤트 하나당 골드 10', 'One event, plus 10 gold per extra event') },
            ],
          },
        ]} />
      ),
      caption: [
        '블록 하나로 덮은 표식들은 한 방으로 합쳐져요. 무엇을 함께 덮었는지에 따라 열리는 방이 달라져요.',
        'Markers covered by one block merge into one room. What you cover together decides the room.',
      ],
      points: [
        ['적이 섞인 방은 먼저 전투를 이겨야 나머지가 열려요. 상점과 캠프파이어를 함께 덮으면 둘 다 열려요.', 'If foes are in the mix, win the fight first. Cover both a shop and a campfire and you get both.'],
        ['적과 이벤트를 함께 덮으면 이벤트 대신 시련의 방이 열려요. 70초 안에 발굴(꽉 찬 판에서 보물 캐기), 질주(정해진 줄 지우기), 각인(T-스핀·쿼드) 중 하나를 풀어야 해요. 클리어 시 랜덤으로 보상을 주고, 실패하면 미리 알려 준 대가를 치러요.', 'Foes plus an event opens a trial room instead: within 70s, clear an Excavation (dig treasure out of a packed board), a Sprint (clear N rows) or a Sigil (T-spins and Quads). Clear it for random rewards, or pay the stated price if you fail.'],
        ['엘리트가 섞인 방은 적이 한 마리 늘 때 체력이 덜 오르는 대신, 기본 공격이 더 세요.', 'Rooms with an elite gain less HP per extra foe, but hit harder to begin with.'],
      ],
    },

    // 5. 고립
    {
      title: ['블록이 떨어지면 끝이다', 'Run out of blocks and you are done'],
      art: (
        <HelpStack>
          {/* 놓은 블록 사이에 한 칸짜리 틈과 한 줄 길만 남아, 손의 대형 블록이 어디에도 들어가지 않는 판 */}
          <HelpMap cell={24} headers gateRows={[2, 3]} rows={[
            '## ### .....',
            '###### .....',
            '#### # .....',
            '###### .....',
            '# #### .....',
            '###### .....',
          ]} />
          <HelpRow>
            <HelpHand lang={lang} shapes={['PENTA_X']} rarities={['EPIC']} selected={0} />
            <HelpStranded lang={lang} />
          </HelpRow>
        </HelpStack>
      ),
      caption: [
        '손에 블록이 하나도 없거나, 남은 블록을 지도 어디에도 놓을 수 없으면 고립되어 런이 끝나요.',
        'If your hand is empty, or none of your blocks fits anywhere on the map, you are stranded and the run ends.',
      ],
      points: [
        ['체력이 남아 있어도 블록이 없으면 더 나아갈 수 없어요. 이 게임에서 블록은 체력만큼 중요한 자원이에요.', 'Even with HP to spare, no blocks means no way forward. Blocks matter as much as your health.'],
      ],
    },

    // 6. 블록 수급처
    {
      title: ['블록을 얻는 곳', 'Where blocks come from'],
      art: (
        <HelpStack>
        <HelpHand lang={lang} shapes={['T', 'TRI_L', 'PENTA_P']} rarities={['COMMON', 'RARE', 'EPIC']} counts={[3, 1, 1]} />
        <HelpList items={[
          { icon: <Pix icon={Backpack} color="var(--accent)" />, name: L('시작', 'Start'), desc: L('서로 다른 테트로미노 4개를 들고 시작해요. 2막부터는 새 막에 들어갈 때마다 3개를 더 받아요.', 'You start with 4 different tetrominoes, and from act 2 every new act brings 3 more.') },
          { icon: <MarkerIcon marker="MONSTER" />, name: L('일반 전투', 'Monster fight'), desc: L('이기면 95% 확률로 1개, 그중 25%는 1개 더.', 'Win for a 95% chance of one block, and a 25% chance of another.') },
          { icon: <MarkerIcon marker="ELITE" />, name: L('엘리트·보스', 'Elite and boss'), desc: L('1개 확정(10%로 2개), 대형 블록 1개 추가.', 'One guaranteed (10% for two), plus a large block.') },
          { icon: <Pix icon={Gift} color="var(--gold)" />, name: L('라인 클리어', 'Line clear'), desc: L('보상 상자를 열 때마다 블록 1개가 함께 들어 있어요.', 'Every reward box comes with one block.') },
          { icon: <MarkerIcon marker="SHOP" />, name: L('상점', 'Shop'), desc: L('미노 30G, 작은 블록 45G, 대형 블록 60G에 팔아요.', 'Tetromino 30G, small block 45G, large block 60G.') },
          { icon: <MarkerIcon marker="EVENT" />, name: L('이벤트·장신구', 'Events and trinkets'), desc: L('선택에 따라 블록을 주는 이벤트, 블록을 더 주는 장신구가 있어요.', 'Some event choices and trinkets hand out extra blocks.') },
        ]} />
        </HelpStack>
      ),
      caption: [
        '블록은 한 번 쓰면 사라지니, 쓰는 속도보다 모으는 속도가 빨라야 해요.',
        'Blocks are used up, so you need to gather them faster than you spend them.',
      ],
      points: [
        ['손에는 블록을 12개까지 들 수 있어요. 가득 차면 전투에서 블록이 거의 나오지 않으니, 넘치기 전에 쓰세요.', 'You can hold up to 12 blocks. With a full hand, fights almost stop dropping blocks, so spend them before you overflow.'],
      ],
    },

    // 7. 던전 라인 클리어
    {
      title: ['세로 줄을 채우면 보상', 'Fill a column for a reward'],
      art: (
        <HelpStack>
          {/* I 블록을 가로로 놓아 1~4열이 한꺼번에 차는 순간. 지운 열의 번호가 밝아진다. */}
          <HelpMap cell={24} headers gateRows={[2, 3]} purified={[0, 1, 2, 3]} rows={[
            '####  ......',
            '####  ......',
            '++++  M.....',
            '####  ......',
            '####  ......',
            '####  ......',
          ]} />
          <HelpDraw lang={lang} />
        </HelpStack>
      ),
      caption: [
        '던전에서 라인 클리어 시 지운 라인만큼 보상이 주어져요.',
        'Clearing lines in the dungeon gives one reward per line cleared.',
      ],
      points: [
        ['상자 세 개 중 하나를 골라 열어요.', 'Pick one of three boxes to open.'],
        ['한 번에 여러 줄을 지울수록 좋은 상자가 나와요.', 'The more lines you clear at once, the better the boxes.'],
        ['지도 전체를 블록으로 채우면 추가 보상이 주어져요.', 'Fill the entire map for an extra reward.'],
      ],
    },

    // 8. 일반 전투
    {
      title: ['일반 전투', 'Monster fights'],
      art: (
        <HelpStack>
          <HelpEnemy
            lang={lang}
            kind="NORMAL"
            name={{ KR: '슬라임', EN: 'Slime' }}
            icon="slime"
            hp={22}
            max={34}
            lines="1"
            seconds={6.4}
            gauge={0.45}
            archetype="TANK"
            act={1}
          />
          <HelpChips
            lang={lang}
            archetypes={ARCHETYPE_ORDER}
            note={a => L(`${ARCHETYPES[a as Archetype].fromAct}막부터`, `act ${ARCHETYPES[a as Archetype].fromAct}+`)}
          />
        </HelpStack>
      ),
      caption: [
        '블록을 쌓아 줄을 지우면 적 체력이 깎여요. 적의 공격 게이지가 차면 내 판에 방해줄이 올라와요.',
        'Clearing lines damages the foe. When its attack gauge fills, garbage rises on your board.',
      ],
      points: [
        ['새 블록이 나올 자리가 막히면 천장 충돌이에요. 최대 체력의 25%를 잃고 판 위쪽 절반이 비워져요. 체력이 0이 되면 런이 끝나요.', 'If a new piece cannot spawn, you top out: lose 25% of max HP and the top half of the board clears. At 0 HP the run ends.'],
        ['몬스터마다 유형이 있어요. 적 막대 아래 갈색 칩이 유형이고, 막이 오를수록 새로운 유형이 나와요.', 'Every monster has a type, shown as the brown chip under its bar. New types appear in later acts.'],
      ],
    },

    // 9. 엘리트 전투
    {
      title: ['엘리트 전투', 'Elite fights'],
      art: (
        <HelpEnemy
          lang={lang}
          kind="ELITE"
          name={{ KR: '흑철 수호자', EN: 'Black Iron Warden' }}
          icon="warden"
          hp={140}
          max={140}
          lines="2~4"
          seconds={7.1}
          gauge={0.2}
          mods={['MIRROR']}
          act={2}
        />
      ),
      caption: [
        '엘리트 몬스터는 공격력과 체력이 더 세져요. 대신 보상이 더 많아져요.',
        'Elite monsters hit harder and have more HP, but they pay out more.',
      ],
      points: [],
    },

    // 10. 변형 규칙
    {
      title: ['변형 규칙', 'Battle rules'],
      art: (
        <HelpChips
          lang={lang}
          mods={HELP_MODIFIERS}
          act={3}
          note={m => {
            const from = MODIFIER_FROM[m as ModifierId];
            const bossOnly = m === 'T_ARMOR' || m === 'HEX';
            return L(`${from}막부터${bossOnly ? ', 보스 전용' : ''}`, `act ${from}+${bossOnly ? ', boss only' : ''}`);
          }}
        />
      ),
      caption: [
        '변형 규칙은 엘리트와 보스가 거는 특수 규칙이에요.',
        'Battle rules are special rules elites and bosses impose.',
      ],
      points: [
        ['예지 봉인은 NEXT를 가리고, 홀드 봉인은 홀드를 막아요. 쌓는 계획을 짧게 잡아야 해요.', 'Blind Sight hides NEXT and Hold Seal disables hold, so plan only a piece or two ahead.'],
        ['가속은 블록이 훨씬 빨리 떨어지고, 접착제는 바닥에 닿는 즉시 고정돼요. 미끄러뜨리기가 안 돼요.', 'Haste makes pieces fall far faster, and Glue locks them the moment they touch down. No sliding.'],
        ['거울은 일정 시간마다 판을 좌우로 뒤집어요. 비워 둔 구멍 자리가 반대편으로 옮겨가요.', 'Mirror flips the board left to right on a timer, moving the well you were saving.'],
        ['갑옷은 싱글·더블 데미지를, T갑옷은 T-스핀이 아닌 줄 데미지를 막아요. 스킬 데미지는 막지 못해요.', 'Armor blocks single and double damage; T-Armor blocks every line clear that is not a T-spin. Skill damage always gets through.'],
        ['주술사는 일정 개수마다 다섯 칸짜리 저주 미노를 섞어요. NEXT에 보라색 물음표로 보이고, 저주 칸은 스킬 게이지를 채우지 않아요.', 'Hex slips in a five-cell cursed piece every few pieces. It shows as a purple question mark in NEXT, and cursed cells never charge skills.'],
        ['T갑옷과 주술사는 원래 보스만 써요. 다만 난이도 모드 8단계부터는 엘리트도 주술사를 써요.', 'T-Armor and Hex are normally boss-only, but from Ascension 8 elites use Hex too.'],
      ],
    },

    // 11. 보스 전투
    {
      title: ['보스 전투', 'Boss fights'],
      art: (
        <HelpStack>
          <HelpMap cell={26} gateRows={[1, 2]} gateHit={[2]} rows={[
            '..####   ',
            '. ##### #',
            '  ######+',
            '.. ###   ',
            '....  ...',
          ]} />
          <HelpEnemy
            lang={lang}
            kind="BOSS"
            name={{ KR: '공허 기사단장', EN: 'Void Commander' }}
            icon="commander"
            hp={160}
            max={200}
            lines="2~3"
            seconds={4.8}
            gauge={0.6}
            mods={['ARMOR', 'HASTE']}
            act={1}
            enrage={{ KR: '광폭화까지 132초', EN: 'Enrage in 132s' }}
          />
        </HelpStack>
      ),
      caption: [
        '오른쪽 끝 보스 관문에 블록이 닿으면 보스전이 시작돼요. 보스를 쓰러뜨리면 다음 막으로 내려가요.',
        'Touch the boss gate on the far right with a block to start the boss fight. Beat it to descend to the next act.',
      ],
      points: [
        ['보스는 변형 규칙을 2~3개 달고 있어요.', 'Bosses carry two or three battle rules.'],
        ['보스전이 길어지면 보스가 광폭화해요. 공격 간격과 공격력이 대폭 상승해요.', 'If a boss fight drags on, the boss enrages: it attacks far faster and far harder.'],
        ['보스를 이기면 엘리트 보상에 더해 최대 체력의 30%를 회복하고, 새 막에서 블록 3개를 받아요.', 'Beating a boss gives elite rewards, heals 30% of max HP, and the new act brings 3 blocks.'],
      ],
    },

    // 12. 강화와 스킬
    {
      title: ['강화와 스킬', 'Upgrades and skills'],
      art: (
        <HelpRow>
          <HelpSkillBox lang={lang} />
          <div className={styles.helpSkillSide}><HelpSkills lang={lang} /></div>
        </HelpRow>
      ),
      caption: [
        '골드나 무료 강화권으로 강화해 데미지를 올려요. 계열 강화를 5레벨마다 올리면 전직해서 스킬이 열려요.',
        'Spend gold or free tickets on upgrades to raise your damage. Every 5 family levels you promote and unlock a skill.',
      ],
      points: [
        ['계열 강화는 미노 모양별로 다섯 갈래예요. 드릴(I)은 쿼드(4줄 동시 제거), 시공(T)은 T-스핀, 수호(O)는 더블, 광전사(S·Z)는 싱글, 연금술(L·J)은 트리플 데미지를 올려요.', 'Family upgrades follow piece shapes: Drill (I) boosts Quads (four lines at once), Chrono (T) T-spins, Guard (O) doubles, Berserker (S, Z) singles, Alchemy (L, J) triples.'],
        ['Lv5, 10, 15에서 전직하며 스킬이 강해져요. 계열마다 Lv15까지 오르고, 가장 먼저 Lv15에 닿은 한 계열만 Lv20(극의)까지 열려요.', 'You promote at Lv5, 10 and 15 and the skill grows. Each family caps at Lv15, and only the first to reach it opens up to Lv20 (Mastery).'],
        ['스킬은 그 계열이 맡은 공격을 정해진 횟수만큼 성공하면 게이지가 차요(연금술은 L·J 블록을 놓은 횟수). 차 있는 상태로 그 계열 블록을 놓으면 저절로 터져요.', 'A skill charges when you land its family\'s clear a set number of times (Alchemy counts L and J pieces placed). Once full, it fires when you lock a piece of that family.'],
        ['기본 강화는 싱글, 다중 줄(더블·트리플·쿼드), T-스핀, 콤보 네 가지예요. 3막까지는 Lv5, 4막부터 Lv10까지 올릴 수 있어요.', 'Base upgrades cover singles, multi-line clears, T-spins and combos. They cap at Lv5 until act 3 and Lv10 from act 4.'],
        ['강화는 턴을 쓰지 않아요. 던전에서 U 키나 강화 버튼으로 언제든 열 수 있고, 공격별 데미지는 [내 정보]에서 볼 수 있어요.', 'Upgrading never costs a turn. Open it any time with U or the Upgrade button, and check each attack\'s damage in [My info].'],
      ],
    },

    // 13. 장신구
    {
      title: ['장신구', 'Trinkets'],
      art: (
        <HelpStack>
          <HelpBelt lang={lang} ids={HELP_TRINKETS} />
          <HelpList items={TRINKET_GROUPS.map(g => ({
            icon: <Pix icon={g.id === 'ATTACK' ? Sword : g.id === 'FORTUNE' ? Coins : g.id === 'DELVE' ? Backpack : g.id === 'SKILL' ? Zap : Shield} size={24} color="var(--text-3)" />,
            name: g.name[lang],
            desc: L(
              ({ DELVE: '블록, 밝히는 범위, 라인 클리어 보상처럼 던전 개척을 돕는다', ATTACK: '싱글·쿼드·T-스핀 같은 줄 제거 데미지를 올린다', DEFENSE: '체력, 보호막, 천장 충돌 피해처럼 버티는 힘을 준다', SKILL: '스킬 게이지와 스킬 효과를 강하게 한다', FORTUNE: '골드와 상점 가격, 이자처럼 돈을 불린다' } as Record<string, string>)[g.id] ?? '',
              ({ DELVE: 'Help you delve: blocks, light radius, line clear rewards', ATTACK: 'Raise line clear damage for singles, Quads, T-spins and more', DEFENSE: 'Keep you alive: HP, shields, top-out damage', SKILL: 'Charge skills faster and make them stronger', FORTUNE: 'Grow your gold: shop prices, interest and more' } as Record<string, string>)[g.id] ?? '',
            ),
          }))} />
        </HelpStack>
      ),
      caption: [
        '장신구는 한 번 얻으면 런이 끝날 때까지 효과가 남아요.',
        'Once gained, a trinket works for the rest of the run.',
      ],
      points: [
        ['엘리트와 보스를 이기면 후보 셋 중 하나를 골라 받아요. 막이 깊을수록, 보스일수록 높은 등급이 잘 나와요. 상점, 이벤트, 라인 클리어 상자, 일부 시작 특전에서도 얻어요.', 'Beat an elite or boss and pick one of three. Deeper acts and bosses offer rarer ones. Shops, events, line clear boxes and some starting boons give them too.'],
        ['등급은 일반, 희귀, 에픽, 전설 넷이고 색으로 구분돼요. 장신구 칸을 가리키면 이름과 효과가 떠요.', 'Rarities are common, rare, epic and legendary, each with its own color. Hover a slot to see its name and effect.'],
        ['테두리가 붉은 것은 저주 장신구예요. 효과가 강한 대신 체력이 줄거나 모든 전투가 엘리트가 되는 식의 대가가 따라요.', 'Red-bordered slots are cursed trinkets: strong, but with a price such as lower HP or every fight becoming an elite.'],
        ['장신구가 올려 준 데미지는 [내 정보]의 공격별 데미지에 함께 들어가요. 전체 목록은 메인 화면의 도감에서 볼 수 있어요.', 'Trinket damage is included in [My info]. The full list is in the Codex on the main menu.'],
      ],
    },

    // 14. 무한 모드, 난이도 모드
    {
      title: ['무한 모드와 난이도 모드', 'Endless and Ascension'],
      art: (
        <HelpStack>
        <HelpModes lang={lang} />
        <HelpList items={[
          { icon: <Pix icon={Sword} color="var(--accent)" />, name: L('일반 모드', 'Normal'), desc: L('5막의 공허의 화신을 쓰러뜨리면 승리.', 'Beat the Void Incarnate in act 5 to win.') },
          { icon: <Pix icon={InfinityIcon} color="var(--accent)" />, name: L('무한 모드', 'Endless'), desc: L('5막 뒤로 심연 1층, 2층… 끝없이 이어져요.', 'After act 5 comes Abyss 1, Abyss 2 and on without end.') },
          { icon: <Pix icon={Skull} color="var(--danger)" />, name: L(`난이도 모드 1~${MAX_ASCENSION}단계`, `Ascension 1-${MAX_ASCENSION}`), desc: L(`10단계: ${asc10.map(r => r.text.KR).join(', ')}`, `Step 10: ${asc10.map(r => r.text.EN).join(', ')}`), bad: true },
        ]} />
        </HelpStack>
      ),
      caption: [
        '일반 모드에 익숙해지면 끝을 보는 무한 모드, 또는 더 가혹한 규칙으로 도전하는 난이도 모드를 골라 보세요.',
        'Once Normal feels comfortable, try Endless to see how far you can go, or Ascension for harsher rules.',
      ],
      points: [
        ['무한 모드: 5막을 넘으면 한 층마다 적 체력이 35% 오르고 공격이 빨라지며, 두 층마다 방해줄이 1줄 늘어요. 보스는 층마다 규칙을 하나씩 더 받아요.', 'Endless: past act 5, each floor adds 35% foe HP and faster attacks, plus a garbage line every two floors. Bosses gain one rule per floor.'],
        ['무한 모드에서는 보상도 같이 커지고, 계열 강화는 전부 Lv20, 기본 강화는 Lv30까지 열려요.', 'Endless rewards grow too, and every family opens to Lv20 and base upgrades to Lv30.'],
        ['난이도 모드: 단계마다 적 체력이 12% 오르고, 공격이 3% 잦아지며, 천장 충돌 피해가 5% 커져요. 3단계마다 방해줄이 1줄 늘어요.', 'Ascension: each step adds 12% foe HP, 3% faster attacks and 5% more top-out damage, plus a garbage line every three steps.'],
        ['5단계부터 엘리트가 변형 규칙(저주)을 하나 더 받고, 8단계부터는 저주 미노까지 던져요. 보스는 6단계부터 규칙을 더 받아요.', 'From step 5 elites carry an extra rule, and from step 8 they also throw cursed pieces. Bosses gain extra rules from step 6.'],
        ['난이도 모드는 1단계부터 시작하고, 한 단계를 이기면 다음 단계가 열려요. 앞 단계의 규칙은 그대로 남아요.', 'Ascension starts at step 1; win a step to unlock the next. Earlier rules stay in effect.'],
      ],
    },
  ];
};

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
        {page.points.length > 0 && (
          <ul className={styles.helpPoints}>
            {page.points.map(point => <li key={point[1]}>{point[lang === 'KR' ? 0 : 1]}</li>)}
          </ul>
        )}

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
