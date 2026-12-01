/** 그림 이름표의 글자 크기(px). */
export const LABEL_SIZE = 13;

/** 한글·한자·가나는 글자 하나가 글자 크기만큼, 로마자·숫자는 그 절반쯤을 차지한다. */
const charWidth = (letter: string) => (/[가-힣぀-ヿ一-鿿]/.test(letter) ? LABEL_SIZE : LABEL_SIZE * 0.55);

export const textWidth = (text: string) => [...text].reduce((sum, letter) => sum + charWidth(letter), 0);

const ELLIPSIS = "…";

/**
 * 자리를 넘지 않게 글자를 자른다. 붙일 말줄임표 몫을 먼저 남겨 둔다. 예전에는 그 몫을 세지 않아 잘린 이름표가 자리보다
 * 조금씩 길었다. 이미 말줄임표로 끝나면 "……"가 되므로 끝의 말줄임표·공백·가운뎃점은 떼고 붙인다.
 */
export const fitLabel = (text: string, maxWidth: number) => {
  if (textWidth(text) <= maxWidth) return text;

  const room = maxWidth - charWidth(ELLIPSIS);
  let width = 0;
  let end = 0;
  while (end < text.length && width + charWidth(text[end]) <= room) {
    width += charWidth(text[end]);
    end += 1;
  }
  return `${text.slice(0, Math.max(1, end)).replace(/[…\s·]+$/, "")}${ELLIPSIS}`;
};

/**
 * 낱말 이름을 자리에 맞춘다. 낱말 중간을 자르면("여인형 · 이진우 · 지…") 오히려 읽기 어려워서, 뒤에서부터
 * 낱말을 통째로 뺀다. 첫 낱말조차 들어가지 않을 때만 글자를 자른다. 낱말이 없으면 fallback(제목)을 자른다.
 */
export const fitTopics = (topics: string[], fallback: string, maxWidth: number) => {
  for (let count = topics.length; count > 0; count--) {
    const text = topics.slice(0, count).join(" · ");
    if (textWidth(text) <= maxWidth) return text;
  }
  return fitLabel(topics[0] ?? fallback, maxWidth);
};

/**
 * 글을 자리에 맞게 여러 줄로 나눈다. 낱말(띄어쓰기) 단위로 나누고, 줄 수를 넘으면 마지막 줄을 말줄임표로 끝낸다.
 * 한 낱말이 한 줄보다 길면 그 줄을 자른다. 원 안에 이슈 제목을 적을 때 쓴다.
 */
export const wrapLabel = (text: string, maxWidth: number, maxLines: number): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let index = 0;
  while (index < words.length && lines.length < maxLines) {
    let line = words[index];
    index += 1;
    while (index < words.length && textWidth(`${line} ${words[index]}`) <= maxWidth) {
      line = `${line} ${words[index]}`;
      index += 1;
    }
    lines.push(line);
  }
  if (index < words.length && lines.length > 0) {
    lines[lines.length - 1] = fitLabel(`${lines[lines.length - 1]} ${words.slice(index).join(" ")}`, maxWidth);
  }
  return lines.map((line) => fitLabel(line, maxWidth));
};
