import type { Localized } from './i18n';
import { DAMAGE, DAMAGE_PER_GARBAGE_LINE, TOP_OUT_DAMAGE_RATIO } from './battle/damage';
import { BASE_CAP_ACT, BASE_MAX_LEVEL, MASTERY_LEVEL, MAX_LEVEL, TIER_STEP } from './battle/upgrades';

/** 메인 화면 아래에 한 줄씩 돌려 보여주는 팁. 수치는 상수에서 가져와 밸런스가 바뀌어도 틀리지 않게 한다. */
export const TIPS: Localized[] = [
  { KR: '저주 미노도 홀드할 수 있어요. 당장 놓을 자리가 없으면 넣어 두고 다음 블록부터 쓰세요.', EN: 'Cursed pieces can be held. Stash one when it does not fit and use the next piece.' },
  { KR: 'NEXT 칸의 물음표가 저주 미노예요. 모양은 내려올 때 정해져요.', EN: 'A question mark in NEXT means a cursed piece. Its shape is decided as it spawns.' },
  { KR: `줄을 지우면 대기 중인 방해줄부터 상쇄돼요. 데미지 ${DAMAGE_PER_GARBAGE_LINE}당 1줄이에요.`, EN: `Clears cancel incoming garbage first: 1 row per ${DAMAGE_PER_GARBAGE_LINE} damage.` },
  { KR: `천장에 닿아도 바로 끝나지 않아요. 최대 체력의 ${TOP_OUT_DAMAGE_RATIO * 100}%를 잃고 판 위쪽 절반이 비워져요.`, EN: `Topping out isn't instant death: you lose ${TOP_OUT_DAMAGE_RATIO * 100}% max HP and the top half clears.` },
  { KR: `콤보 1마다 데미지가 ${DAMAGE.COMBO_RATE * 100}%씩 늘어요. 기본 강화로 더 올릴 수 있어요.`, EN: `Each combo adds ${DAMAGE.COMBO_RATE * 100}% damage. Base upgrades raise it further.` },
  { KR: `강화 없는 싱글은 약하지만, ${DAMAGE.SINGLE_COMBO_MIN}콤보부터는 최소 ${DAMAGE.SINGLE_COMBO_DAMAGE} 데미지가 보장돼요.`, EN: `Singles are weak, but from ${DAMAGE.SINGLE_COMBO_MIN} combo they deal at least ${DAMAGE.SINGLE_COMBO_DAMAGE}.` },
  { KR: `블록 강화는 ${TIER_STEP}레벨마다 전직해서 전투 스킬이 열려요.`, EN: `Every ${TIER_STEP} block levels unlocks a battle skill.` },
  { KR: `가장 먼저 Lv${MAX_LEVEL}에 닿은 계열 하나만 극의(Lv${MASTERY_LEVEL})까지 올릴 수 있어요. 신중하게 고르세요.`, EN: `Only the first family to reach Lv${MAX_LEVEL} can go on to Mastery (Lv${MASTERY_LEVEL}). Choose wisely.` },
  { KR: '스킬 게이지가 차면 그 계열 블록을 놓는 순간 자동으로 발동돼요. 번쩍이는 블록을 확인하세요.', EN: 'A charged skill fires when you lock a piece of that family. Watch for the flashing piece.' },
  { KR: `기본 강화는 ${BASE_CAP_ACT}막부터 Lv${BASE_MAX_LEVEL}까지 열려요.`, EN: `Base upgrades open up to Lv${BASE_MAX_LEVEL} from Act ${BASE_CAP_ACT}.` },
  { KR: '강화는 턴을 쓰지 않아요. 골드가 모이면 보스 전에 미리 올려 두세요.', EN: 'Upgrading never costs a turn. Spend gold before the boss.' },
  { KR: '던전에서 세로 열을 가득 채우면 보상 뽑기를 해요. 한 번에 여러 줄을 지울수록 좋은 카드가 깔려요.', EN: 'Fill a whole column in the dungeon for a reward draw. More lines at once mean better cards.' },
  { KR: '개척 블록은 R 키나 우클릭으로 돌릴 수 있어요.', EN: 'Rotate dungeon blocks with R or right click.' },
  { KR: '엘리트와 보스는 변형 규칙을 들고 나와요. 전투 전 설명을 꼭 읽어 보세요.', EN: 'Elites and bosses bring rule modifiers. Read the briefing before the fight.' },
  { KR: '보스는 시간이 지나면 광폭화해요. 공격 간격이 절반이 되니 그 전에 끝내세요.', EN: 'Bosses enrage over time and attack twice as fast. Finish before that.' },
  { KR: '훈련장에서 전직 스킬의 연출과 효과를 미리 볼 수 있어요.', EN: 'Preview every class skill in Training.' },
  { KR: '녹화나 화면 공유 중에 끊기면 설정에서 이펙트 강도를 낮춰 보세요.', EN: 'Stuttering while recording or streaming? Lower the effect level in Settings.' },
  { KR: '설정에서 DAS, ARR, 소프트 드롭 속도를 손에 맞게 바꿀 수 있어요.', EN: 'Tune DAS, ARR and soft drop speed in Settings.' },
  { KR: '큰 블록은 넓게 밝혀 주지만 좁은 틈에는 들어가지 않아요. 작은 조각 블록은 막다른 틈을 메우는 비상용으로 아껴 두세요.', EN: 'Large blocks light a lot but cannot squeeze into gaps. Keep small blocks as a spare for tight corners.' },
  { KR: '블록을 몰아 놓아 지도 한쪽이 꽉 막히지 않게 하세요. 다음 블록이 들어갈 자리를 남겨 두는 것이 요령이에요.', EN: 'Do not pack one side of the map solid. Always leave room where your next block can go.' },
];
