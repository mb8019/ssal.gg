/**
 * 지금 앱을 떠나 다른 주소를 새로 연다(브라우저가 서버에 그 주소를 다시 묻는다).
 *
 * 유저 앱과 관리자 앱은 같은 코드지만 따로 켜진다(config/audience.ts). 둘 사이는 앱 안의 화면 전환이 아니라 이렇게
 * 넘어가야 한다. 서버가 /admin 주소에서 로그인을 물을 수 있는 것도 브라우저가 그 주소를 다시 묻기 때문이다.
 */
export const leaveTo = (url: string) => {
  window.location.assign(url);
};
