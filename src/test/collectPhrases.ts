/**
 * 문구 묶음(글자·함수·배열·객체)에서 화면에 나올 수 있는 문장을 모두 모은다. 언어별 문구 검사에서 쓴다.
 *
 * 함수 문구는 sample을 넣어 부른다. 넣는 값은 숫자·글자·배열 자리 어디에 들어가도 sample로 읽힌다.
 * (어떤 속성을 꺼내거나 불러도 자기 자신이 나오고, 글자나 숫자로 쓰이는 순간 sample이 되기 때문이다.
 * types.join("、") 같은 배열 문구도 그래서 sample로 읽힌다.)
 * 그 값으로 만들 수 없는 문구면 sample을 글자로 넣어 한 번 더 부른다.
 */
export const collectPhrases = (copy: unknown, sample: number): string[] => {
  const anything: unknown = new Proxy(() => anything, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => sample : anything),
  });

  const call = (phrase: (...args: unknown[]) => unknown) => {
    for (const argument of [anything, String(sample)]) {
      try {
        const result = phrase(argument, argument);
        if (result !== anything && result !== undefined) return result;
      } catch {
        // 이 인자로는 만들 수 없는 문구다. 다음 인자로 다시 해 본다.
      }
    }
    return undefined;
  };

  const found: string[] = [];
  const collect = (value: unknown) => {
    if (value === anything) return;
    if (typeof value === "string") found.push(value);
    else if (typeof value === "function") collect(call(value as (...args: unknown[]) => unknown));
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };

  collect(copy);
  return found;
};
