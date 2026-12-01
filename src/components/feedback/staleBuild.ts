/**
 * 배포하면 예전 화면 파일이 지워진다. 그 전에 열어 둔 탭은 새로 연 화면의 코드를 받지 못하고, React는 실패한
 * 불러오기를 기억해서 다시 시도해도 똑같이 실패한다. 그때는 페이지를 새로 받아야 풀린다.
 */
export const isStaleBuildError = (error: Error) => (
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(error.message)
);
