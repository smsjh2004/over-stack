import React from 'react';
import { ArrowLeft, Trash } from 'pixelarticons/react';
import { useGameStore } from '../../store/useGameStore';
import { useStatsStore } from '../../store/useStatsStore';
import type { RunRecord } from '../../store/useStatsStore';
import { tx } from '../../core/i18n';
import { Pix } from '../common/GameIcons';
import start from './Start.module.css';
import styles from './Stats.module.css';

/** 밀리초를 "1시간 23분" 같은 문구로 바꾼다 */
const fmtDuration = (ms: number, lang: 'KR' | 'EN') => {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return lang === 'KR' ? `${h}시간 ${m}분` : `${h}h ${m}m`;
  if (m > 0) return lang === 'KR' ? `${m}분 ${s}초` : `${m}m ${s}s`;
  return lang === 'KR' ? `${s}초` : `${s}s`;
};

/** 기록 시각을 짧게 보여준다 */
const fmtDate = (at: number) => {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear() % 100}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const Stat: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
  <div className={styles.stat}>
    <span className={styles.statLabel}>{label}</span>
    <b className={styles.statValue}>{value}</b>
    {hint && <span className={styles.statHint}>{hint}</span>}
  </div>
);

const RecentRow: React.FC<{ record: RunRecord; lang: 'KR' | 'EN' }> = ({ record, lang }) => (
  <li className={styles.row}>
    <span className={record.won ? styles.win : styles.loss}>
      {record.won ? tx(lang, '승리', 'Win') : tx(lang, '패배', 'Loss')}
    </span>
    <span>{tx(lang, `${record.act}막`, `Act ${record.act}`)}</span>
    <span>{tx(lang, `전투 ${record.battlesWon}`, `${record.battlesWon} fights`)}</span>
    <span>{tx(lang, `공명 ${record.columnsCleared}`, `${record.columnsCleared} clears`)}</span>
    <span>{tx(lang, `강화 ${record.upgradeLevel}`, `Lv ${record.upgradeLevel}`)}</span>
    <span>{fmtDuration(record.durationMs, lang)}</span>
    <span className={styles.rowDate}>{fmtDate(record.at)}</span>
  </li>
);

export const StatsScreen: React.FC = () => {
  const lang = useGameStore(s => s.settings.language);
  const setStatus = useGameStore(s => s.setStatus);
  const totals = useStatsStore(s => s.totals);
  const recent = useStatsStore(s => s.recent);
  const resetStats = useStatsStore(s => s.resetStats);

  const winRate = totals.runs > 0 ? Math.round((totals.wins / totals.runs) * 100) : 0;
  const avgTurns = totals.runs > 0 ? Math.round(totals.turns / totals.runs) : 0;
  const avgPlay = totals.runs > 0 ? totals.playMs / totals.runs : 0;

  return (
    <div className={`${start.screen} ${styles.screen}`}>
      <header className={start.head}>
        <h1 className={start.title}>{tx(lang, '통계', 'Statistics')}</h1>
        <p className={start.sub}>
          {totals.runs === 0
            ? tx(lang, '아직 끝낸 런이 없어요. 한 판 마치면 여기에 기록이 쌓여요.', 'No finished runs yet. Your records appear here after a run ends.')
            : tx(lang, '지금까지 쌓인 기록이에요.', 'Everything you have done so far.')}
        </p>
      </header>

      <section className={styles.grid}>
        <Stat label={tx(lang, '플레이한 런', 'Runs played')} value={String(totals.runs)} />
        <Stat
          label={tx(lang, '승률', 'Win rate')}
          value={`${winRate}%`}
          hint={tx(lang, `${totals.wins}승 ${totals.runs - totals.wins}패`, `${totals.wins}W ${totals.runs - totals.wins}L`)}
        />
        <Stat label={tx(lang, '가장 깊이 간 막', 'Deepest act')} value={totals.bestAct > 0 ? tx(lang, `${totals.bestAct}막`, `Act ${totals.bestAct}`) : '-'} />
        <Stat label={tx(lang, '최고 강화 합계', 'Best upgrade total')} value={String(totals.bestUpgradeLevel)} />
        <Stat label={tx(lang, '이긴 전투', 'Battles won')} value={String(totals.battlesWon)} />
        <Stat label={tx(lang, '공명한 열', 'Columns resonated')} value={String(totals.columnsCleared)} />
        <Stat label={tx(lang, '놓은 블록', 'Blocks placed')} value={String(totals.turns)} hint={tx(lang, `런당 평균 ${avgTurns}개`, `${avgTurns} per run`)} />
        <Stat label={tx(lang, '천장에 닿은 횟수', 'Top-outs')} value={String(totals.topOuts)} />
        <Stat label={tx(lang, '모은 골드', 'Gold held at the end')} value={String(totals.gold)} />
        <Stat
          label={tx(lang, '플레이 시간', 'Time played')}
          value={fmtDuration(totals.playMs, lang)}
          hint={totals.runs > 0 ? tx(lang, `런당 평균 ${fmtDuration(avgPlay, lang)}`, `${fmtDuration(avgPlay, lang)} per run`) : undefined}
        />
      </section>

      {recent.length > 0 && (
        <section className={styles.recent}>
          <h2 className={styles.recentTitle}>{tx(lang, '최근 런', 'Recent runs')}</h2>
          <ul className={styles.rows}>
            {recent.map(record => <RecentRow key={record.at} record={record} lang={lang} />)}
          </ul>
        </section>
      )}

      <footer className={start.foot}>
        <button className="btn btn-ghost" onClick={() => setStatus('MENU')}>
          <Pix icon={ArrowLeft} /> {tx(lang, '메뉴로', 'Back to menu')}
        </button>
        {totals.runs > 0 && (
          <button className="btn btn-ghost" onClick={resetStats}>
            <Pix icon={Trash} /> {tx(lang, '기록 지우기', 'Clear records')}
          </button>
        )}
      </footer>
    </div>
  );
};
