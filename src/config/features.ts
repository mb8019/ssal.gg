/**
 * 켜고 끌 수 있는 화면 요소.
 *
 * authMenu: 헤더의 로그인·회원가입. 서버에 인증이 없어 닉네임만 이 브라우저에 남기는 자리표시자라, 진짜 로그인을 넣을지
 * 정해질 때까지 숨긴다(docs/backend-requests.md 6번). 코드와 테스트는 그대로 두었으므로 true로 바꾸면 다시 보인다.
 */
export const features: { authMenu: boolean } = {
  authMenu: false,
};
