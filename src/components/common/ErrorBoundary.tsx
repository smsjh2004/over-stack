import React from 'react';
import { useGameStore } from '../../store/useGameStore';
import { clearSavedRun } from '../../store/useRunStore';
import styles from './Guards.module.css';

/**
 * 오류 화면 (2026-12-07).
 *
 * 화면을 그리다 오류가 나면 React는 화면 전체를 지워 흰 화면만 남긴다.
 * 그 대신 무슨 일이 났는지 알리고, 메뉴로 돌아가거나 저장된 런을 지우고 다시 시작할 길을 준다.
 * 오래된 저장이 새 버전과 맞지 않아 이어하기에서 계속 터지는 경우도 여기서 빠져나올 수 있다.
 */
type State = { error: Error | null };

const kr = () => useGameStore.getState().settings.language !== 'EN';

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Overstack crashed', error, info.componentStack);
  }

  /** 메뉴로 돌아가 다시 그린다. 저장은 그대로 둔다. */
  private toMenu = () => {
    useGameStore.getState().setStatus('MENU');
    this.setState({ error: null });
  };

  /** 저장된 런을 지우고 처음부터 다시 연다 */
  private reset = () => {
    clearSavedRun();
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const isKr = kr();
    return (
      <div className={styles.overlay} role="alertdialog" aria-labelledby="crash-title">
        <div className={styles.panel}>
          <h2 id="crash-title" className={styles.title}>{isKr ? '문제가 생겼어요' : 'Something went wrong'}</h2>
          <p className={styles.body}>
            {isKr
              ? '화면을 그리다 오류가 났어요. 메뉴로 돌아가 보고, 계속 같은 문제가 나면 저장된 런을 지우고 다시 시작해 주세요. 설정과 기록은 지워지지 않아요.'
              : 'The game hit an error. Try going back to the menu. If it keeps happening, clear the saved run and start again. Settings and records are kept.'}
          </p>
          <pre className={styles.detail}>{error.message}</pre>
          <div className={styles.actions}>
            <button className="btn btn-primary" onClick={this.toMenu}>{isKr ? '메뉴로' : 'Back to menu'}</button>
            <button className="btn" onClick={this.reset}>{isKr ? '저장된 런 지우고 다시 시작' : 'Clear saved run and restart'}</button>
          </div>
        </div>
      </div>
    );
  }
}
