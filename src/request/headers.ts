// 헤더 이름을 정규화한 뒤 같은 이름은 나중에 전달한 값으로 덮어씁니다.
export function mergeHeaders(...sources: RequestInit["headers"][]) {
    return Object.fromEntries(sources.flatMap(headers => [...new Headers(headers)]));
}
