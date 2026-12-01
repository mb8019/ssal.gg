/**
 * 한국어 조사를 앞말에 맞춘다. 문구에 이슈 제목이나 서버 값을 끼워 넣으면 받침이 있을지 없을지 미리 알 수 없어서,
 * "후속 보도와"는 맞아도 "지휘부 중형와"처럼 틀리거나, "(으)로"처럼 괄호로 얼버무리게 된다.
 */

/** 앞말 끝의 받침. 없으면 0, ㄹ이면 8, 알 수 없으면 null. */
const finalConsonant = (word: string): number | null => {
  // 따옴표·괄호·말줄임표 같은 끝의 부호는 읽지 않으므로 떼고 본다.
  const trimmed = word.replace(/[\s"'“”‘’「」『』()[\]{}<>…·.,!?~-]+$/u, "");
  const last = trimmed.at(-1);
  if (!last) return null;

  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28;

  // 숫자는 읽는 소리로 본다. 영(ㅇ) 일(ㄹ) 이 삼(ㅁ) 사 오 육(ㄱ) 칠(ㄹ) 팔(ㄹ) 구
  const digit = "0123456789".indexOf(last);
  if (digit >= 0) return [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][digit];

  // 로마자는 -l, -m, -n, -ng로 끝날 때만 받침으로 읽는다(file 파일, team 팀, plan 플랜, ranking 랭킹).
  // 나머지는 "데이터", "코드"처럼 모음으로 끝나게 읽는다.
  if (/[a-z]/i.test(last)) {
    if (/ng$/i.test(trimmed)) return 21;
    if (/l$/i.test(trimmed)) return 8;
    return /[mn]$/i.test(trimmed) ? 4 : 0;
  }
  return null;
};

type Pair = "이/가" | "을/를" | "은/는" | "와/과" | "이고/고" | "이에요/예요" | "으로/로";

/** 받침이 있을 때와 없을 때의 조사. */
const FORMS: Record<Pair, [withFinal: string, withoutFinal: string]> = {
  "이/가": ["이", "가"],
  "을/를": ["을", "를"],
  "은/는": ["은", "는"],
  "와/과": ["과", "와"],
  "이고/고": ["이고", "고"],
  "이에요/예요": ["이에요", "예요"],
  "으로/로": ["으로", "로"],
};

/**
 * 앞말에 맞는 조사를 붙인다. "으로/로"는 받침이 ㄹ일 때도 "로"다(서울로, 인물로).
 * 끝 글자가 한자처럼 읽는 소리를 알 수 없으면 두 꼴을 함께 적는다(軍와(과)). 틀린 조사를 붙이는 것보다 낫다.
 */
export const withParticle = (word: string, pair: Pair) => {
  const [withFinal, withoutFinal] = FORMS[pair];
  const final = finalConsonant(word);
  if (final === null) return `${word}${withoutFinal}(${withFinal})`;

  const needsWithFinal = pair === "으로/로" ? final !== 0 && final !== 8 : final !== 0;
  return `${word}${needsWithFinal ? withFinal : withoutFinal}`;
};
