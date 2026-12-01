import { Component, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** 화면이 멈췄을 때 대신 보여 줄 것. reset을 부르면 화면을 다시 그려 본다. */
  fallback: (error: Error, reset: () => void) => ReactNode;
};

type State = { error: Error | null };

/**
 * 화면 하나가 그리다가 멈춰도 메뉴와 헤더는 남긴다.
 *
 * 이게 없으면 React가 최상위까지 전부 걷어내서, 서버 응답에 필드 하나가 빠져도 사이트 전체가 빈 페이지가 되고
 * 다른 화면으로 옮겨 갈 메뉴조차 사라진다. 오류를 받는 방법이 class 컴포넌트뿐이라 이것만 class로 둔다.
 */
export class ScreenErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    return this.state.error ? this.props.fallback(this.state.error, this.reset) : this.props.children;
  }
}
