import type { TetrominoType } from '../types/tetromino';

/**
 * 테트리스 표준 규칙인 '7-가방 시스템(7-Bag System)'을 관리하는 클래스입니다.
 * 7개의 테트리미노(I, J, L, O, S, T, Z)를 한 묶음(Bag)으로 하여 무작위로 공급합니다.
 */
export class TetrominoGenerator {
  private queue: TetrominoType[] = [];
  /** 가방마다 한 개씩 더 섞어 넣을 블록 (장신구가 정한다) */
  private extra: TetrominoType | null = null;

  constructor() {
    // 초기 시작 시 2개의 가방(14개 블록)을 미리 생성하여 채웁니다.
    this.addBag();
    this.addBag();
  }

  /**
   * 새로운 가방을 생성하여 큐에 추가합니다.
   * 반드시 7가지 종류의 블록이 하나씩 포함되어야 합니다.
   */
  /**
   * 이 블록을 가방마다 한 개씩 더 넣는다. null이면 표준 7-가방으로 돌아간다.
   * 이미 만들어 둔 가방은 건드리지 않는다. 다음 가방부터 바뀐다.
   */
  public setExtra(type: TetrominoType | null): void {
    this.extra = type;
  }

  private addBag(): void {
    const pieces: TetrominoType[] = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
    if (this.extra) pieces.push(this.extra);
    
    // 피셔-예이츠 셔플 (Fisher-Yates Shuffle)
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }

    // 큐의 끝에 섞인 7개의 블록을 추가합니다.
    this.queue.push(...pieces);
    
    // 디버그용 로그 (필요 시 주석 해제)
    // console.log('New Bag Generated:', pieces);
  }

  /**
   * 큐의 맨 앞에서 다음 블록을 하나 꺼내오고, 큐가 일정 수치 이하로 줄어들면 새 가방을 보충합니다.
   */
  public getNextPiece(): TetrominoType {
    const nextPiece = this.queue.shift();
    
    // 넥스트 큐 미리보기 5개를 안정적으로 보여주기 위해 7개 미만일 때 미리 보충합니다.
    if (this.queue.length < 7) {
      this.addBag();
    }

    return nextPiece!;
  }

  /**
   * 넥스트 미리보기 창에 보여줄 블록들의 목록을 반환합니다.
   */
  public getPreview(count: number = 5): TetrominoType[] {
    return this.queue.slice(0, count);
  }
}
